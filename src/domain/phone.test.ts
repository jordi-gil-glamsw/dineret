// Run with: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { callingCodeForRegion, formatPhone, normalizePhone, pickPhone } from './phone.ts';

describe('normalizePhone', () => {
  it('keeps international numbers as digits with the country code', () => {
    assert.equal(normalizePhone('+34 612 34 56 78'), '34612345678');
    assert.equal(normalizePhone('0034-612-345-678'), '34612345678');
    assert.equal(normalizePhone('+44 7700 900123'), '447700900123');
    assert.equal(normalizePhone('+1 (415) 555-0100', '34'), '14155550100');
  });

  it('adds the default country code to national numbers', () => {
    assert.equal(normalizePhone('612 345 678'), '34612345678');
    assert.equal(normalizePhone('612.345.678', '34'), '34612345678');
    assert.equal(normalizePhone('06 12 34 56 78', '33'), '33612345678');
    assert.equal(normalizePhone('07700 900123', '44'), '447700900123');
    // Italy keeps the leading zero of landlines.
    assert.equal(normalizePhone('06 1234 5678', '39'), '390612345678');
    assert.equal(normalizePhone('1 415 555 0100', '1'), '14155550100');
    assert.equal(normalizePhone('415 555 0100', '1'), '14155550100');
  });

  it('rejects what is not a phone number', () => {
    for (const bad of ['', '   ', 'abc', '612 345 678 ext 2', '12345', '+0612345678', '+1234567890123456']) {
      assert.equal(normalizePhone(bad), null, bad);
    }
  });
});

describe('callingCodeForRegion', () => {
  it('maps the device region and falls back to Spain', () => {
    assert.equal(callingCodeForRegion('GB'), '44');
    assert.equal(callingCodeForRegion('ad'), '376');
    assert.equal(callingCodeForRegion(null), '34');
    assert.equal(callingCodeForRegion('ZZ'), '34');
  });
});

describe('pickPhone', () => {
  it('prefers the primary number, then a mobile, then the first usable one', () => {
    const home = { label: 'home', number: '93 123 45 67' };
    const mobile = { label: 'mobile', number: '612 345 678' };
    assert.equal(pickPhone([home, { ...mobile, isPrimary: true }], '34'), '34612345678');
    assert.equal(pickPhone([home, mobile], '34'), '34612345678');
    assert.equal(pickPhone([{ label: 'work', number: 'n/a' }, home], '34'), '34931234567');
    assert.equal(pickPhone([], '34'), undefined);
    assert.equal(pickPhone(undefined, '34'), undefined);
  });
});

describe('formatPhone', () => {
  it('shows the stored number with a plus', () => {
    assert.equal(formatPhone('34612345678'), '+34612345678');
  });
});
