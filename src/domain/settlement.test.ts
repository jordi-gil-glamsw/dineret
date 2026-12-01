// Run with: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { signedEffect } from './balances.ts';
import { groupBalances, ME } from './groups.ts';
import {
  canCrossSettle,
  isDirect,
  settlementPlan,
  settlementShareMessage,
  transferConcept,
  transferLine,
  transferPayments,
  type Transfer,
} from './settlement.ts';
import type { GroupExpense, Movement } from './types.ts';
import { setLocale } from '../i18n/core.ts';

setLocale('ca');

const balances = (o: Record<string, number>) => new Map(Object.entries(o));
const rows = (plan: Transfer[]) => plan.map((tr) => [tr.from, tr.to, tr.amountCents]);

/** What each person (and me) ends with after applying the plan; everyone should be 0. */
function applyPlan(start: Map<string, number>, plan: Transfer[]): Map<string, number> {
  const left = new Map(start);
  left.set(ME, 0 - [...start.values()].reduce((a, b) => a + b, 0)); // my side mirrors the group net
  for (const tr of plan) {
    // A debtor's positive balance falls when they pay; a creditor's negative one rises when paid.
    left.set(tr.from, (left.get(tr.from) ?? 0) - tr.amountCents);
    left.set(tr.to, (left.get(tr.to) ?? 0) + tr.amountCents);
  }
  return left;
}

function assertSettles(start: Map<string, number>, plan: Transfer[]) {
  for (const [id, v] of applyPlan(start, plan)) assert.equal(v, 0, `${id} is left with ${v}`);
  for (const tr of plan) {
    assert.ok(Number.isInteger(tr.amountCents) && tr.amountCents > 0, 'positive integer cents');
    assert.notEqual(tr.from, tr.to);
  }
  const people = [...start.values()].filter((v) => v !== 0).length;
  if (people > 0) assert.ok(plan.length <= people, `${plan.length} transfers for ${people + 1} people`);
}

describe('settlementPlan', () => {
  it('returns nothing when everything is settled', () => {
    assert.deepEqual(settlementPlan(balances({})), []);
    assert.deepEqual(settlementPlan(balances({ anna: 0, pau: 0 })), []);
  });

  it('only owed: each debtor pays me, largest first', () => {
    const start = balances({ anna: 1000, pau: 2500, laia: 1000 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      ['pau', ME, 2500],
      ['anna', ME, 1000],
      ['laia', ME, 1000],
    ]);
    assertSettles(start, plan);
  });

  it('only owing: I pay each creditor, largest first', () => {
    const start = balances({ anna: -300, pau: -1200 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      [ME, 'pau', 1200],
      [ME, 'anna', 300],
    ]);
    assertSettles(start, plan);
  });

  it('the example: Laia pays Pau directly and me the rest', () => {
    const start = balances({ laia: 3000, pau: -2000 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      ['laia', 'pau', 2000],
      ['laia', ME, 1000],
    ]);
    assertSettles(start, plan);
  });

  it('when I owe more than I am owed, I pay the remainder', () => {
    const start = balances({ laia: 1000, pau: -2500 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      ['laia', 'pau', 1000],
      [ME, 'pau', 1500],
    ]);
    assertSettles(start, plan);
  });

  it('mixed: greedy pairs the largest debtor with the largest creditor', () => {
    const start = balances({ anna: 5000, bernat: 2000, carla: -4000, dani: -1500, eva: 500 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      ['anna', 'carla', 4000],
      ['bernat', 'dani', 1500],
      ['anna', ME, 1000],
      ['bernat', ME, 500],
      ['eva', ME, 500],
    ]);
    assertSettles(start, plan);
  });

  it('when owed equals owed-by-me, nothing goes through me', () => {
    const start = balances({ anna: 1500, bernat: 500, carla: -2000 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      ['anna', 'carla', 1500],
      ['bernat', 'carla', 500],
    ]);
    assert.ok(plan.every(isDirect));
    assertSettles(start, plan);
  });

  it('works with odd cents', () => {
    const start = balances({ anna: 3334, pau: -3333, laia: 1, joan: -2 });
    const plan = settlementPlan(start);
    assert.deepEqual(rows(plan), [
      ['anna', 'pau', 3333],
      ['anna', 'joan', 1],
      ['laia', 'joan', 1],
    ]);
    assertSettles(start, plan);
  });

  it('is deterministic: ties broken by id, whatever the input order', () => {
    const a = settlementPlan([['b', 1000], ['a', 1000], ['y', -1000], ['x', -1000]]);
    const b = settlementPlan([['x', -1000], ['a', 1000], ['y', -1000], ['b', 1000]]);
    assert.deepEqual(a, b);
    assert.deepEqual(rows(a), [
      ['a', 'x', 1000],
      ['b', 'y', 1000],
    ]);
  });

  it('conserves totals and uses at most n − 1 transfers on many random groups', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    for (let round = 0; round < 300; round++) {
      const size = 1 + Math.floor(rand() * 8);
      const start = new Map<string, number>();
      for (let i = 0; i < size; i++) start.set(`p${i}`, Math.round((rand() - 0.5) * 20000));
      const plan = settlementPlan(start);
      assertSettles(start, plan);
      // Per person, the plan moves exactly what they had pending.
      for (const [id, v] of start) {
        const paid = plan.filter((tr) => tr.from === id).reduce((s, tr) => s + tr.amountCents, 0);
        const received = plan.filter((tr) => tr.to === id).reduce((s, tr) => s + tr.amountCents, 0);
        assert.equal(paid - received, v);
        // Nobody both pays and receives.
        assert.ok(paid === 0 || received === 0);
      }
    }
  });

  it('ignores a stray ME entry', () => {
    assert.deepEqual(rows(settlementPlan(balances({ [ME]: 500, anna: 100 }))), [['anna', ME, 100]]);
  });
});

describe('canCrossSettle', () => {
  it('needs at least one debtor and one creditor', () => {
    assert.equal(canCrossSettle(balances({})), false);
    assert.equal(canCrossSettle(balances({ anna: 100, pau: 0 })), false);
    assert.equal(canCrossSettle(balances({ anna: -100 })), false);
    assert.equal(canCrossSettle(balances({ anna: 100, pau: -1 })), true);
  });
});

describe('transferPayments', () => {
  const opts = { groupId: 'g1', method: 'bizum' as const, date: '2026-12-01', concept: 'Liquidació · Viatge (Laia → Pau)' };

  it('a direct transfer becomes a payment in from the debtor and out to the creditor', () => {
    const ps = transferPayments({ from: 'laia', to: 'pau', amountCents: 2000 }, opts);
    assert.deepEqual(
      ps.map((p) => [p.contactId, p.direction, p.amountCents, p.groupId, p.concept, p.method, p.date]),
      [
        ['laia', 'in', 2000, 'g1', opts.concept, 'bizum', '2026-12-01'],
        ['pau', 'out', 2000, 'g1', opts.concept, 'bizum', '2026-12-01'],
      ],
    );
    assert.ok(ps.every((p) => p.kind === 'payment' && !('wallet' in p)));
  });

  it('a transfer with me is a single payment', () => {
    assert.deepEqual(
      transferPayments({ from: 'laia', to: ME, amountCents: 1000 }, opts).map((p) => [p.contactId, p.direction]),
      [['laia', 'in']],
    );
    assert.deepEqual(
      transferPayments({ from: ME, to: 'pau', amountCents: 1000 }, opts).map((p) => [p.contactId, p.direction]),
      [['pau', 'out']],
    );
  });

  it('keeps the wallet like the payment sheet (nothing stored for personal)', () => {
    const tr = { from: 'laia', to: 'pau', amountCents: 500 };
    assert.ok(transferPayments(tr, { ...opts, wallet: 'familia' }).every((p) => p.wallet === 'familia'));
    assert.ok(transferPayments(tr, { ...opts, wallet: 'personal' }).every((p) => !('wallet' in p)));
  });

  it('a direct transfer leaves my overall net unchanged', () => {
    const ps = transferPayments({ from: 'laia', to: 'pau', amountCents: 2000 }, opts);
    const net = ps.reduce((s, p) => s + signedEffect({ ...p, id: 'x', createdAt: '' } as Movement), 0);
    assert.equal(net, 0);
  });

  it('recording the whole plan settles the group', () => {
    const expenses: GroupExpense[] = [
      // I paid 60 for me, Laia and Anna → each owes me 20.
      {
        id: 'e1',
        groupId: 'g1',
        concept: 'Sopar',
        amountCents: 6000,
        date: '2026-11-20',
        paidBy: null,
        participantIds: ['laia', 'anna'],
        includesMe: true,
        createdAt: '2026-11-20T20:00:00.000Z',
      },
      // Pau paid 50 for me and him → I owe him 25.
      {
        id: 'e2',
        groupId: 'g1',
        concept: 'Taxi',
        amountCents: 5000,
        date: '2026-11-21',
        paidBy: 'pau',
        participantIds: ['pau'],
        includesMe: true,
        createdAt: '2026-11-21T20:00:00.000Z',
      },
    ];
    const exists = () => true;
    const before = groupBalances(expenses, [], exists);
    assert.deepEqual(Object.fromEntries(before), { laia: 2000, anna: 2000, pau: -2500 });
    const netBefore = [...before.values()].reduce((a, b) => a + b, 0);

    const plan = settlementPlan(before);
    assert.deepEqual(rows(plan), [
      ['anna', 'pau', 2000],
      ['laia', 'pau', 500],
      ['laia', ME, 1500],
    ]);

    // Direct transfers alone keep my net with the group.
    let n = 0;
    const record = (trs: Transfer[]): Movement[] =>
      trs.flatMap((tr) => transferPayments(tr, opts)).map((p) => ({ ...p, id: `p${n++}`, createdAt: '' }));
    const direct = record(plan.filter(isDirect));
    const mid = groupBalances(expenses, direct, exists);
    assert.equal([...mid.values()].reduce((a, b) => a + b, 0), netBefore);
    assert.deepEqual(Object.fromEntries(mid), { laia: 1500, anna: 0, pau: 0 });

    const after = groupBalances(expenses, [...direct, ...record(plan.filter((tr) => !isDirect(tr)))], exists);
    assert.ok([...after.values()].every((v) => v === 0));
  });
});

describe('texts', () => {
  const names = new Map([
    ['laia', 'Laia Puig'],
    ['pau', 'Pau Serra'],
  ]);
  const nameOf = (id: string) => names.get(id);

  it('concept ties both halves of a direct transfer', () => {
    assert.equal(transferConcept('Viatge', { from: 'laia', to: 'pau', amountCents: 1 }, nameOf), 'Liquidació · Viatge (Laia → Pau)');
    assert.equal(transferConcept('Viatge', { from: 'laia', to: ME, amountCents: 1 }, nameOf), 'Liquidació · Viatge');
  });

  it('lines from my side', () => {
    assert.equal(transferLine({ from: 'laia', to: 'pau', amountCents: 2000 }, nameOf), 'Laia paga 20,00 € a Pau');
    assert.equal(transferLine({ from: 'laia', to: ME, amountCents: 1000 }, nameOf), 'Laia em paga 10,00 €');
    assert.equal(transferLine({ from: ME, to: 'pau', amountCents: 550 }, nameOf), 'Jo pago 5,50 € a Pau');
  });

  it('share message lists the plan', () => {
    const plan = settlementPlan(balances({ laia: 3000, pau: -2000 }));
    const text = settlementShareMessage('Viatge', plan, nameOf);
    assert.match(text, /^Viatge · com liquidem\n• Laia paga 20,00 € a Pau\n• Laia em paga 10,00 €\n\n/);
    assert.match(settlementShareMessage('Viatge', [], nameOf), /ningú deu res/);
  });
});
