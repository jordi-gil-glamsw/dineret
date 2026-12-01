// Run with: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { balanceOf } from './balances.ts';
import { movementsToCsv } from './export.ts';
import { isRuleActive, nextOccurrenceDates, occurrenceDates, ruleOccurrences } from './recurring.ts';
import type { RecurringRule } from './types.ts';
import { setLocale } from '../i18n/core.ts';

setLocale('ca');

const rule = (over: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r1',
  contactId: 'c1',
  direction: 'owed',
  amountCents: 40000,
  concept: 'Lloguer',
  frequency: 'monthly',
  startDate: '2026-01-01',
  skipped: [],
  createdAt: '2026-01-01T10:00:00.000Z',
  ...over,
});

describe('occurrence dates', () => {
  it('weekly: same weekday every 7 days, across months and years', () => {
    const r = rule({ frequency: 'weekly', startDate: '2026-12-17' });
    assert.deepEqual(occurrenceDates(r, '2027-01-07'), ['2026-12-17', '2026-12-24', '2026-12-31', '2027-01-07']);
  });

  it('weekly: crossing a daylight-saving change keeps the weekday', () => {
    const r = rule({ frequency: 'weekly', startDate: '2026-03-23' });
    assert.deepEqual(occurrenceDates(r, '2026-04-06'), ['2026-03-23', '2026-03-30', '2026-04-06']);
  });

  it('monthly: same day of the month, today inclusive', () => {
    const r = rule({ startDate: '2026-10-05' });
    assert.deepEqual(occurrenceDates(r, '2026-12-05'), ['2026-10-05', '2026-11-05', '2026-12-05']);
    assert.deepEqual(occurrenceDates(r, '2026-12-04'), ['2026-10-05', '2026-11-05']);
  });

  it('monthly: day 31 falls on the last day of shorter months and comes back afterwards', () => {
    const r = rule({ startDate: '2026-01-31' });
    assert.deepEqual(occurrenceDates(r, '2026-05-31'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
  });

  it('monthly: day 30 and 29 in February, leap year or not', () => {
    assert.deepEqual(occurrenceDates(rule({ startDate: '2027-01-30' }), '2027-03-30'), ['2027-01-30', '2027-02-28', '2027-03-30']);
    assert.deepEqual(occurrenceDates(rule({ startDate: '2028-01-29' }), '2028-03-01'), ['2028-01-29', '2028-02-29']);
    assert.deepEqual(occurrenceDates(rule({ startDate: '2027-01-29' }), '2027-03-01'), ['2027-01-29', '2027-02-28']);
  });

  it('monthly: crosses the end of the year', () => {
    const r = rule({ startDate: '2026-11-15' });
    assert.deepEqual(occurrenceDates(r, '2027-02-15'), ['2026-11-15', '2026-12-15', '2027-01-15', '2027-02-15']);
  });

  it('yearly: same day every year; Feb 29 falls on Feb 28 in non-leap years', () => {
    assert.deepEqual(occurrenceDates(rule({ frequency: 'yearly', startDate: '2024-06-10' }), '2026-12-01'), [
      '2024-06-10',
      '2025-06-10',
      '2026-06-10',
    ]);
    assert.deepEqual(occurrenceDates(rule({ frequency: 'yearly', startDate: '2024-02-29' }), '2028-03-01'), [
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  it('stops at the end date (inclusive)', () => {
    const r = rule({ startDate: '2026-01-01', endDate: '2026-03-01' });
    assert.deepEqual(occurrenceDates(r, '2026-12-01'), ['2026-01-01', '2026-02-01', '2026-03-01']);
    assert.deepEqual(occurrenceDates({ ...r, endDate: '2026-02-28' }, '2026-12-01'), ['2026-01-01', '2026-02-01']);
  });

  it('leaves out the skipped occurrences', () => {
    const r = rule({ startDate: '2026-01-01', skipped: ['2026-02-01'] });
    assert.deepEqual(occurrenceDates(r, '2026-03-01'), ['2026-01-01', '2026-03-01']);
  });

  it('a rule starting in the future has none yet', () => {
    assert.deepEqual(occurrenceDates(rule({ startDate: '2026-12-02' }), '2026-12-01'), []);
  });

  it('a damaged start date creates nothing', () => {
    assert.deepEqual(occurrenceDates(rule({ startDate: 'oops' }), '2026-12-01'), []);
  });
});

describe('ruleOccurrences', () => {
  it('creates derived debts with deterministic ids that count for the balance', () => {
    const r = rule({ startDate: '2026-10-01', note: 'Pis', wallet: 'familia' });
    const ms = ruleOccurrences(r, '2026-12-01');
    assert.deepEqual(
      ms.map((m) => m.id),
      ['r1:2026-10-01', 'r1:2026-11-01', 'r1:2026-12-01'],
    );
    assert.deepEqual(ms[0], {
      id: 'r1:2026-10-01',
      contactId: 'c1',
      kind: 'debt',
      direction: 'owed',
      amountCents: 40000,
      concept: 'Lloguer',
      date: '2026-10-01',
      createdAt: r.createdAt,
      ruleId: 'r1',
      note: 'Pis',
      wallet: 'familia',
    });
    assert.equal(balanceOf(ms, 'c1'), 120000);
    assert.equal(balanceOf(ruleOccurrences({ ...r, direction: 'owe' }, '2026-12-01'), 'c1'), -120000);
  });

  it('is the same on every call (two devices agree)', () => {
    const r = rule();
    assert.deepEqual(ruleOccurrences(r, '2026-12-01'), ruleOccurrences({ ...r }, '2026-12-01'));
  });

  it('leaves personal out of the occurrence, like stored movements', () => {
    const [m] = ruleOccurrences(rule({ wallet: 'personal' }), '2026-01-01');
    assert.ok(!('wallet' in m));
  });
});

describe('upcoming occurrences', () => {
  it('lists the next dates after a day, without skipped ones and up to the end', () => {
    const r = rule({ startDate: '2026-01-15', skipped: ['2026-12-15'], endDate: '2027-02-15' });
    assert.deepEqual(nextOccurrenceDates(r, '2026-12-01', 5), ['2027-01-15', '2027-02-15']);
  });

  it('a rule is active while it will create more debts', () => {
    assert.equal(isRuleActive(rule(), '2026-12-01'), true);
    assert.equal(isRuleActive(rule({ endDate: '2026-12-01' }), '2026-12-01'), false);
    assert.equal(isRuleActive(rule({ startDate: '2027-01-01', endDate: '2027-01-01' }), '2026-12-01'), true);
  });
});

describe('CSV export', () => {
  it('lists each occurrence like any other debt', () => {
    const csv = movementsToCsv([{ id: 'c1', name: 'Laia', createdAt: 'x' }], ruleOccurrences(rule({ startDate: '2026-11-01' }), '2026-12-01'));
    assert.deepEqual(csv.split('\n').slice(1), [
      '2026-11-01;Laia;Em deu;Lloguer;;400,00;400,00',
      '2026-12-01;Laia;Em deu;Lloguer;;400,00;400,00',
    ]);
  });
});
