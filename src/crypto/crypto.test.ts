// Run with: npm test
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { describe, it } from 'node:test';

import {
  adoptKey,
  applyRemote,
  contactToRow,
  emptyRecords,
  emptySyncMeta,
  markPlainRows,
  movementToRow,
  recurringToRow,
  rowToContact,
  rowToMovement,
  rowToRecurring,
  type LocalData,
} from '../sync/merge.ts';
import type { Contact, Movement, RecurringRule } from '../domain/types.ts';

import { base32Decode, base32Encode, base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from './encoding.ts';
import {
  DEK_BYTES,
  DecryptError,
  UnsupportedFormatError,
  formatRecoveryCode,
  newRecoveryCode,
  openJson,
  parseRecoveryCode,
  sealJson,
  unwrapDek,
  wrapDek,
  type CryptoProvider,
} from './envelope.ts';
import { clearedColumns, openRow, sealRow } from './rows.ts';
import { rowToSettings, settingsToRow } from '../sync/settings.ts';

/** Same layout as expo-crypto's combined format: iv (12) ‖ ciphertext ‖ tag (16). */
const provider: CryptoProvider = {
  randomBytes: (n) => webcrypto.getRandomValues(new Uint8Array(n)),
  sha256: async (data) => new Uint8Array(await webcrypto.subtle.digest('SHA-256', data)),
  async codec(raw) {
    const key = await webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    return {
      async seal(plaintext, aad) {
        const iv = webcrypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, plaintext));
        const out = new Uint8Array(12 + ct.length);
        out.set(iv);
        out.set(ct, 12);
        return out;
      },
      async open(sealed, aad) {
        const iv = sealed.slice(0, 12);
        return new Uint8Array(
          await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, sealed.slice(12)),
        );
      },
    };
  },
};

const USER = '11111111-1111-4111-8111-111111111111';
const KEY_ID = '22222222-2222-4222-8222-222222222222';

describe('encoding', () => {
  it('UTF-8 round-trips accents, emoji and the Catalan middle dot', () => {
    const text = 'Sopar a cal Pep · 12,50 € 🍕 l·l ñ';
    assert.equal(utf8Decode(utf8Encode(text)), text);
    assert.deepEqual([...utf8Encode('€')], [0xe2, 0x82, 0xac]);
    assert.equal(Buffer.from(utf8Encode(text)).toString('utf8'), text);
  });

  it('base64 matches Node for every padding length', () => {
    for (let n = 0; n < 40; n++) {
      const bytes = provider.randomBytes(n);
      const b64 = bytesToBase64(bytes);
      assert.equal(b64, Buffer.from(bytes).toString('base64'));
      assert.deepEqual(base64ToBytes(b64), bytes);
    }
  });

  it('base32 round-trips', () => {
    const bytes = provider.randomBytes(15);
    const text = base32Encode(bytes);
    assert.equal(text.length, 24);
    assert.deepEqual(base32Decode(text), bytes);
    assert.equal(base32Decode('U'.repeat(24)), null);
  });
});

describe('recovery code', () => {
  it('has 6 groups of 4 characters and parses back', () => {
    const code = newRecoveryCode(provider);
    assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/);
    assert.equal(parseRecoveryCode(code)?.length, 15);
  });

  it('forgives case, spaces and look-alike letters', () => {
    const code = '0123-4567-89AB-CDEF-GHJK-MNPQ';
    assert.equal(formatRecoveryCode(' o123 4567 89ab-cdef ghjk mnpq '), code);
    assert.equal(formatRecoveryCode('I123-4567-89AB-CDEF-GHJK-MNPQ'), '1123-4567-89AB-CDEF-GHJK-MNPQ');
    assert.equal(formatRecoveryCode('0123-4567'), null);
    assert.equal(formatRecoveryCode('U123-4567-89AB-CDEF-GHJK-MNPQ'), null);
  });
});

describe('data key wrapping', () => {
  it('unwraps with the right code only', async () => {
    const dek = provider.randomBytes(DEK_BYTES);
    const code = newRecoveryCode(provider);
    const wrapped = await wrapDek(provider, dek, code, USER, KEY_ID);
    assert.match(wrapped, /^v1\./);
    assert.deepEqual(await unwrapDek(provider, wrapped, code.toLowerCase().replace(/-/g, ' '), USER, KEY_ID), dek);
    assert.equal(await unwrapDek(provider, wrapped, newRecoveryCode(provider), USER, KEY_ID), null);
    assert.equal(await unwrapDek(provider, wrapped, 'not a code', USER, KEY_ID), null);
  });

  it('is bound to its account and key id', async () => {
    const dek = provider.randomBytes(DEK_BYTES);
    const code = newRecoveryCode(provider);
    const wrapped = await wrapDek(provider, dek, code, USER, KEY_ID);
    assert.equal(await unwrapDek(provider, wrapped, code, '33333333-3333-4333-8333-333333333333', KEY_ID), null);
    assert.equal(await unwrapDek(provider, wrapped, code, USER, '44444444-4444-4444-8444-444444444444'), null);
  });
});

describe('payloads', () => {
  it('reject a wrong AAD, a tampered blob and unknown versions', async () => {
    const codec = await provider.codec(provider.randomBytes(DEK_BYTES));
    const aad = utf8Encode('a');
    const sealed = await sealJson(codec, { x: 1 }, aad);
    assert.deepEqual(await openJson(codec, sealed, aad, 't'), { x: 1 });
    await assert.rejects(openJson(codec, sealed, utf8Encode('b'), 't'), DecryptError);
    const bytes = base64ToBytes(sealed.slice(3));
    bytes[20] ^= 1;
    await assert.rejects(openJson(codec, `v1.${bytesToBase64(bytes)}`, aad, 't'), DecryptError);
    await assert.rejects(openJson(codec, `v2.${sealed.slice(3)}`, aad, 't'), UnsupportedFormatError);
  });
});

const debt: Movement = {
  id: 'm1',
  contactId: 'c1',
  kind: 'debt',
  direction: 'owed',
  amountCents: 3240,
  concept: 'Sopar',
  date: '2026-11-20',
  dueDate: '2026-11-30',
  note: 'Pagarà dilluns',
  wallet: 'familia',
  createdAt: '2026-11-20T20:00:00.000Z',
};

describe('rows', () => {
  it('seal leaves only ids and sync fields readable, and open restores the row', async () => {
    const codec = await provider.codec(provider.randomBytes(DEK_BYTES));
    const row = movementToRow(debt, { withReceipt: false }) as unknown as { id: string } & Record<string, unknown>;
    const sealed = await sealRow(codec, 'movements', row, USER);
    assert.equal(sealed.contact_id, 'c1');
    assert.equal(sealed.created_at, debt.createdAt);
    for (const column of ['kind', 'direction', 'amount_cents', 'concept', 'date', 'due_date', 'note', 'wallet', 'group_id']) {
      assert.equal(sealed[column], null, column);
    }
    assert.ok(!('receipt' in sealed), 'receipt column is not sent while photos are off');
    assert.ok(!JSON.stringify(sealed).includes('Sopar'));

    const pulled = { ...sealed, updated_at: '2026-11-21T00:00:00Z', deleted_at: null };
    const opened = await openRow(codec, 'movements', pulled, USER);
    assert.equal(opened.plain, false);
    assert.deepEqual(rowToMovement(opened.row as never), debt);
  });

  it('the contact phone is encrypted with the name', async () => {
    const codec = await provider.codec(provider.randomBytes(DEK_BYTES));
    const contact: Contact = { ...laia, phone: '34612345678' };
    const row = contactToRow(contact) as unknown as { id: string } & Record<string, unknown>;
    const sealed = await sealRow(codec, 'contacts', row, USER);
    assert.equal(sealed.name, null);
    assert.equal(sealed.phone, null);
    assert.ok(!JSON.stringify(sealed).includes('612345678'));

    const opened = await openRow(codec, 'contacts', { ...sealed, updated_at: 'x', deleted_at: null }, USER);
    assert.deepEqual(rowToContact(opened.row as never), contact);
    assert.ok('phone' in clearedColumns('contacts', { withReceipt: false }));
  });

  it('a payload moved to another row is rejected', async () => {
    const codec = await provider.codec(provider.randomBytes(DEK_BYTES));
    const sealed = await sealRow(codec, 'contacts', { id: 'c1', name: 'Laia', created_at: 'x' }, USER);
    await assert.rejects(openRow(codec, 'contacts', { ...sealed, id: 'c2', deleted_at: null }, USER), DecryptError);
  });

  it('rows in clear and deleted rows pass through', async () => {
    const plain = { id: 'c1', name: 'Laia', deleted_at: null };
    assert.deepEqual(await openRow(null, 'contacts', plain, USER), { row: plain, plain: true });
    const gone = { id: 'c2', name: null, payload: 'v1.garbage', deleted_at: '2026-11-01T00:00:00Z' };
    assert.deepEqual(await openRow(null, 'contacts', gone, USER), { row: gone, plain: false });
    await assert.rejects(openRow(null, 'contacts', { id: 'c3', payload: 'v1.AAAA', deleted_at: null }, USER));
  });

  it('seals recurring rules: only the id and the person stay readable', async () => {
    const codec = await provider.codec(provider.randomBytes(DEK_BYTES));
    const rule: RecurringRule = {
      id: 'r1',
      contactId: 'c1',
      direction: 'owe',
      amountCents: 40000,
      concept: 'Lloguer',
      note: 'Pis',
      wallet: 'familia',
      frequency: 'monthly',
      startDate: '2026-01-31',
      endDate: '2027-01-31',
      skipped: ['2026-02-28'],
      createdAt: '2026-01-01T10:00:00.000Z',
    };
    const row = recurringToRow(rule) as unknown as { id: string } & Record<string, unknown>;
    const sealed = await sealRow(codec, 'recurring', row, USER);
    assert.equal(sealed.contact_id, 'c1');
    const secret = ['direction', 'amount_cents', 'concept', 'note', 'wallet', 'frequency', 'start_date', 'end_date', 'skipped'];
    for (const column of secret) assert.equal(sealed[column], null, column);
    assert.ok(!JSON.stringify(sealed).includes('Lloguer'));
    assert.deepEqual(Object.keys(clearedColumns('recurring', { withReceipt: true })).sort(), [...secret].sort());

    const opened = await openRow(codec, 'recurring', { ...sealed, updated_at: 'x', deleted_at: null }, USER);
    assert.deepEqual(rowToRecurring(opened.row as never), rule);
  });

  it('clearedColumns skips the receipt while photos are off', () => {
    assert.ok(!('receipt' in clearedColumns('movements', { withReceipt: false })));
    assert.ok('receipt' in clearedColumns('movements', { withReceipt: true }));
  });
});

const laia: Contact = { id: 'c1', name: 'Laia', createdAt: '2026-11-01T10:00:00.000Z' };
const base = (): LocalData => ({
  ...emptyRecords,
  contacts: [laia],
  movements: [debt],
  sync: { ...emptySyncMeta, userId: USER, cursor: { contacts: 'c', recurring: 'r', groups: 'g', movements: 'm', expenses: 'e' } },
});

describe('sync with a key', () => {
  it('first key: pulls everything again, pushes nothing yet', () => {
    const d = adoptKey(base(), KEY_ID);
    assert.equal(d.sync.keyId, KEY_ID);
    assert.deepEqual(d.sync.cursor, { contacts: null, recurring: null, groups: null, movements: null, expenses: null });
    assert.deepEqual(d.sync.pending.contacts, []);
    assert.equal(adoptKey(d, KEY_ID), d);
  });

  it('a different key (account reset): pushes everything the device has', () => {
    const d = adoptKey({ ...base(), sync: { ...base().sync, keyId: 'old' } }, KEY_ID);
    assert.deepEqual(d.sync.pending.contacts, ['c1']);
    assert.deepEqual(d.sync.pending.movements, ['m1']);
  });

  it('rows pulled in clear are marked to be re-pushed encrypted', () => {
    const merged = applyRemote(base(), {});
    const d = markPlainRows(merged, { contacts: ['c1', 'unknown'], movements: [] });
    assert.deepEqual(d.sync.pending.contacts, ['c1']);
    assert.equal(markPlainRows(d, {}), d);
  });
});

describe('synced settings encryption', () => {
  it('seal the settings into payload and open them back, only for the same account', async () => {
    const codec = await provider.codec(provider.randomBytes(DEK_BYTES));
    const row = await settingsToRow(codec, { wallets: true }, USER);
    assert.equal(row.wallets, null);
    assert.match(row.payload ?? '', /^v[0-9]+\./);
    assert.deepEqual(await rowToSettings(codec, row, USER), { settings: { wallets: true }, plain: false });
    await assert.rejects(rowToSettings(codec, row, '22222222-2222-4222-8222-222222222222'));
  });
});
