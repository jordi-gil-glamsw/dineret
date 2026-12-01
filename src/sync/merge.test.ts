// Run with: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Contact, Group, GroupExpense, Movement, RecurringRule } from '../domain/types.ts';
import {
  adoptUser,
  applyRemote,
  clearPushed,
  collectPush,
  contactToRow,
  dropMissingReceipts,
  emptyRecords,
  emptySyncMeta,
  expenseToRow,
  groupToRow,
  hasLocalChanges,
  normalizeSyncMeta,
  otherAccountData,
  rowToContact,
  rowToExpense,
  rowToGroup,
  markChanged,
  markDeleted,
  movementToRow,
  recurringToRow,
  rowToMovement,
  rowToRecurring,
  TABLES,
  type ContactRow,
  type LocalData,
  type MovementRow,
} from './merge.ts';

const laia: Contact = { id: 'c1', name: 'Laia', createdAt: '2026-11-01T10:00:00.000Z' };
const debt: Movement = {
  id: 'm1',
  contactId: 'c1',
  kind: 'debt',
  direction: 'owed',
  amountCents: 3240,
  concept: 'Sopar',
  date: '2026-11-20',
  dueDate: '2026-11-30',
  createdAt: '2026-11-20T20:00:00.000Z',
};
const payment: Movement = {
  id: 'm2',
  contactId: 'c1',
  kind: 'payment',
  direction: 'in',
  method: 'bizum',
  amountCents: 1000,
  concept: '',
  date: '2026-11-21',
  createdAt: '2026-11-21T09:00:00.000Z',
};

function data(partial: Partial<LocalData> = {}): LocalData {
  return { ...emptyRecords, sync: emptySyncMeta, ...partial };
}

const remoteContact = (over: Partial<ContactRow> = {}): ContactRow => ({
  id: 'c2',
  name: 'Pau',
  created_at: '2026-11-02T10:00:00.000Z',
  updated_at: '2026-11-22T10:00:00.000Z',
  deleted_at: null,
  ...over,
});

describe('row mapping', () => {
  it('round-trips debts and payments', () => {
    for (const m of [debt, payment]) {
      const row: MovementRow = { ...movementToRow(m), updated_at: 'x', deleted_at: null };
      assert.deepEqual(rowToMovement(row), m);
    }
  });

  it('round-trips the family wallet and stores personal as null', () => {
    const family: Movement = { ...debt, wallet: 'familia' };
    const row: MovementRow = { ...movementToRow(family), updated_at: 'x', deleted_at: null };
    assert.equal(row.wallet, 'familia');
    assert.deepEqual(rowToMovement(row), family);
    assert.equal(movementToRow(debt).wallet, null);
    assert.equal(movementToRow({ ...debt, wallet: 'personal' }).wallet, null);
    // Rows from before migration 0006 have no wallet column: personal.
    const { wallet: _w, ...old } = row;
    assert.equal(rowToMovement(old as MovementRow).wallet, undefined);
  });

  it('round-trips contacts with and without phone', () => {
    const withPhone: Contact = { ...laia, phone: '34612345678' };
    const row: ContactRow = { ...contactToRow(withPhone), updated_at: 'x', deleted_at: null };
    assert.equal(row.phone, '34612345678');
    assert.deepEqual(rowToContact(row), withPhone);
    // No phone is sent as null (so removing it reaches the account) and read back as missing.
    const plain: ContactRow = { ...contactToRow(laia), updated_at: 'x', deleted_at: null };
    assert.equal(plain.phone, null);
    assert.deepEqual(rowToContact(plain), laia);
    // Rows from before migration 0008 have no phone column.
    assert.deepEqual(rowToContact(remoteContact()), { id: 'c2', name: 'Pau', createdAt: '2026-11-02T10:00:00.000Z' });
  });

  it('respects the database shape rules', () => {
    assert.equal(movementToRow(debt).method, null);
    assert.equal(movementToRow(payment).due_date, null);
  });
});

describe('adoptUser', () => {
  it('uploads everything on the first sync', () => {
    const d = adoptUser(data({ contacts: [laia], movements: [debt] }), 'u1');
    assert.equal(d.sync.userId, 'u1');
    assert.deepEqual(d.sync.pending, { contacts: ['c1'], recurring: [], groups: [], movements: ['m1'], expenses: [] });
  });

  it('drops data that belongs to another account', () => {
    const d = adoptUser(data({ contacts: [laia], sync: { ...emptySyncMeta, userId: 'u1' } }), 'u2');
    assert.equal(d.contacts.length, 0);
    assert.equal(d.sync.userId, 'u2');
  });
});

describe('dropMissingReceipts', () => {
  it('unlinks lost photos and queues the movements again', () => {
    const d = dropMissingReceipts(data({ movements: [{ ...debt, receipt: 'r.jpg' }, payment] }), ['r.jpg']);
    assert.equal(d.movements[0].receipt, undefined);
    assert.equal('receipt' in d.movements[0], false);
    assert.equal(d.movements[1], payment);
    assert.deepEqual(d.sync.pending.movements, ['m1']);
  });

  it('leaves the data alone when nothing references them', () => {
    const before = data({ movements: [debt] });
    assert.equal(dropMissingReceipts(before, ['x.jpg']), before);
  });
});

describe('clearPushed after a reload from storage', () => {
  it('treats an equal copy as unchanged and a different one as edited', () => {
    const d = adoptUser(data({ contacts: [laia], movements: [debt] }), 'u1');
    const batch = collectPush(d);
    const reloaded = JSON.parse(JSON.stringify(d)) as LocalData;
    reloaded.movements[0] = { ...reloaded.movements[0], concept: 'Dinar' };
    const after = clearPushed(reloaded, batch);
    assert.deepEqual(after.sync.pending.contacts, []);
    assert.deepEqual(after.sync.pending.movements, ['m1']);
  });
});

describe('otherAccountData', () => {
  it('is null for a fresh device or the same account', () => {
    assert.equal(otherAccountData(data({ contacts: [laia] }), 'u1'), null);
    assert.equal(otherAccountData(data({ contacts: [laia], sync: { ...emptySyncMeta, userId: 'u1' } }), 'u1'), null);
  });

  it('is null when the other account left nothing behind', () => {
    assert.equal(otherAccountData(data({ sync: { ...emptySyncMeta, userId: 'u1' } }), 'u2'), null);
  });

  it('counts the changes that never reached the other account', () => {
    const synced = data({ contacts: [laia], movements: [debt], sync: { ...emptySyncMeta, userId: 'u1' } });
    assert.deepEqual(otherAccountData(synced, 'u2'), { unsynced: 0 });
    const edited = { ...synced, sync: markDeleted(markChanged(synced.sync, 'contacts', ['c1']), 'movements', ['m1']) };
    assert.deepEqual(otherAccountData(edited, 'u2'), { unsynced: 2 });
  });
});

describe('push bookkeeping', () => {
  it('clears pushed records but keeps the ones edited during the push', () => {
    let d = data({ contacts: [laia], movements: [debt, payment] });
    d = { ...d, sync: markChanged(markChanged(d.sync, 'contacts', ['c1']), 'movements', ['m1', 'm2']) };
    const batch = collectPush(d);
    // m2 is replaced while the push is in flight
    d = { ...d, movements: [debt, { ...payment, amountCents: 1500 }] };
    d = clearPushed(d, batch);
    assert.deepEqual(d.sync.pending, { contacts: [], recurring: [], groups: [], movements: ['m2'], expenses: [] });
  });

  it('turns deletions into tombstones and clears them once pushed', () => {
    let d = data({ sync: markChanged(emptySyncMeta, 'movements', ['m1']) });
    d = { ...d, sync: markDeleted(d.sync, 'movements', ['m1']) };
    assert.deepEqual(d.sync.pending.movements, []);
    assert.deepEqual(d.sync.deleted.movements, ['m1']);
    d = clearPushed(d, collectPush(d));
    assert.deepEqual(d.sync.deleted.movements, []);
  });
});

describe('applyRemote', () => {
  it('adds, updates and deletes from pulled rows and advances the cursor', () => {
    let d = data({ contacts: [laia] });
    d = applyRemote(
      d,
      { contacts: [remoteContact(), remoteContact({ id: 'c1', name: 'Laia Font', updated_at: '2026-11-23T08:00:00.000Z' })] },
    );
    assert.deepEqual(
      d.contacts.map((c) => c.name),
      ['Laia Font', 'Pau'],
    );
    assert.equal(d.sync.cursor.contacts, '2026-11-23T08:00:00.000Z');

    d = applyRemote(d, { contacts: [remoteContact({ deleted_at: '2026-11-23T09:00:00.000Z', updated_at: '2026-11-23T09:00:00.000Z' })] });
    assert.deepEqual(
      d.contacts.map((c) => c.id),
      ['c1'],
    );
  });

  it('never overwrites unpushed local changes or tombstones', () => {
    let d = data({ contacts: [laia] });
    d = { ...d, sync: markDeleted(markChanged(d.sync, 'contacts', ['c1']), 'contacts', ['c9']) };
    d = applyRemote(d, { contacts: [remoteContact({ id: 'c1', name: 'Una altra' }), remoteContact({ id: 'c9' })] });
    assert.deepEqual(
      d.contacts.map((c) => c.name),
      ['Laia'],
    );
  });
});

describe('applyRemote: movements of a deleted person', () => {
  const gone = { deleted_at: '2026-11-23T09:00:00.000Z', updated_at: '2026-11-23T09:00:00.000Z' };
  const movementRow = (m: Movement): MovementRow => ({ ...movementToRow(m), updated_at: '2026-11-23T10:00:00.000Z', deleted_at: null });

  it('drops an unpushed movement when its person was deleted on another device, and pushes the deletion', () => {
    // Offline, this device added a debt for Laia; meanwhile another device deleted her.
    let d = data({ contacts: [laia], movements: [debt] });
    d = { ...d, sync: markChanged(d.sync, 'movements', ['m1']) };
    d = applyRemote(d, { contacts: [remoteContact({ id: 'c1', ...gone })] });
    assert.deepEqual(d.contacts, []);
    assert.deepEqual(d.movements, []);
    assert.deepEqual(d.sync.pending.movements, []);
    assert.deepEqual(d.sync.deleted.movements, ['m1']);
  });

  it('drops a pulled movement whose person this device deleted and has not pushed yet', () => {
    let d = data();
    d = { ...d, sync: markDeleted(d.sync, 'contacts', ['c1']) };
    d = applyRemote(d, { movements: [movementRow(debt)] });
    assert.deepEqual(d.movements, []);
    assert.deepEqual(d.sync.deleted.movements, ['m1']);
  });

  it('removes the photo of a dropped movement from the account', () => {
    let d = data({ contacts: [laia], movements: [{ ...debt, receipt: 'a.jpg' }] });
    d = applyRemote(d, { contacts: [remoteContact({ id: 'c1', ...gone })] });
    assert.deepEqual(d.sync.receipts.remove, ['a.jpg']);
  });

  it('keeps movements of a person whose deletion lost to a local edit', () => {
    let d = data({ contacts: [laia], movements: [debt] });
    d = { ...d, sync: markChanged(d.sync, 'contacts', ['c1']) };
    d = applyRemote(d, { contacts: [remoteContact({ id: 'c1', ...gone })] });
    assert.deepEqual(d.movements, [debt]);
    assert.deepEqual(d.sync.deleted.movements, []);
  });

  it('keeps a pulled movement whose person just has not arrived yet', () => {
    const d = applyRemote(data(), { movements: [movementRow(payment)] });
    assert.deepEqual(d.movements, [payment]);
    assert.deepEqual(d.sync.deleted.movements, []);
  });
});

describe('receipt photos', () => {
  it('leaves the photo column out while photos are disabled', async () => {
    const { movementToRow } = await import('./merge.ts');
    assert.equal('receipt' in movementToRow(debt, { withReceipt: false }), false);
    assert.equal(movementToRow(debt).receipt, null);
  });

  it('round-trips the receipt file name', async () => {
    const { movementToRow, rowToMovement } = await import('./merge.ts');
    const m = { ...debt, receipt: 'abc.jpg' };
    assert.deepEqual(rowToMovement({ ...movementToRow(m), updated_at: 'x', deleted_at: null }), m);
  });

  it('queues uploads and removals, cancelling a photo that never reached storage', async () => {
    const { queueReceipts } = await import('./merge.ts');
    let meta = queueReceipts(emptySyncMeta, ['a.jpg'], []);
    meta = queueReceipts(meta, ['b.jpg'], ['a.jpg']); // replaced before syncing
    assert.deepEqual(meta.receipts, { upload: ['b.jpg'], remove: [] });
    meta = queueReceipts({ ...meta, receipts: { upload: [], remove: [] } }, [], ['b.jpg']); // after upload
    assert.deepEqual(meta.receipts, { upload: [], remove: ['b.jpg'] });
  });

  it('uploads existing photos on the first sync and clears them once pushed', () => {
    let d = adoptUser(data({ movements: [{ ...debt, receipt: 'r.jpg' }] }), 'u1');
    assert.deepEqual(d.sync.receipts.upload, ['r.jpg']);
    d = clearPushed(d, collectPush(d));
    assert.deepEqual(d.sync.receipts.upload, []);
  });
});

describe('groups and expenses', () => {
  const group: Group = { id: 'g1', name: 'Colla', memberIds: ['c1', 'c2'], createdAt: '2026-11-20T10:00:00.000Z' };
  const expense: GroupExpense = {
    id: 'e1',
    groupId: 'g1',
    concept: 'Dinar',
    amountCents: 9000,
    date: '2026-11-20',
    paidBy: null,
    participantIds: ['c1', 'c2'],
    includesMe: true,
    note: 'Can Ramon',
    createdAt: '2026-11-20T15:00:00.000Z',
  };
  const meta = { updated_at: '2026-11-23T10:00:00.000Z', deleted_at: null };

  it('round-trips groups and expenses', () => {
    assert.deepEqual(rowToGroup({ ...groupToRow(group), ...meta }), group);
    assert.deepEqual(rowToExpense({ ...expenseToRow(expense), ...meta }), expense);
    const paidByFriend = { ...expense, paidBy: 'c2', includesMe: false, note: undefined };
    delete paidByFriend.note;
    assert.deepEqual(rowToExpense({ ...expenseToRow(paidByFriend), ...meta }), paidByFriend);
  });

  it('uploads groups and expenses on the first sync and pulls them', () => {
    let d = adoptUser(data({ groups: [group], expenses: [expense] }), 'u1');
    assert.deepEqual(d.sync.pending.groups, ['g1']);
    assert.deepEqual(d.sync.pending.expenses, ['e1']);
    assert.equal(hasLocalChanges(d.sync), true);
    d = clearPushed(d, collectPush(d));
    assert.equal(hasLocalChanges(d.sync), false);

    d = applyRemote(d, { expenses: [{ ...expenseToRow({ ...expense, amountCents: 12000 }), ...meta }] });
    assert.equal(d.expenses[0].amountCents, 12000);
    assert.equal(d.sync.cursor.expenses, meta.updated_at);
    assert.equal(d.sync.cursor.contacts, null);
  });

  it('round-trips exact splits and group payments', () => {
    const exact: GroupExpense = { ...expense, split: 'exact', shares: { me: 1000, c1: 5000, c2: 3000 } };
    assert.deepEqual(rowToExpense({ ...expenseToRow(exact), ...meta }), exact);
    assert.equal(expenseToRow(expense).split, 'equal');
    assert.equal(expenseToRow(expense).shares, null);
    const settle: Movement = { ...payment, groupId: 'g1' };
    assert.deepEqual(rowToMovement({ ...movementToRow(settle), updated_at: 'x', deleted_at: null }), settle);
    assert.equal(movementToRow(payment).group_id, null);
  });

  it('upgrades sync state saved before groups existed', () => {
    const old = { userId: 'u1', pending: { contacts: ['c1'], movements: [] }, cursor: { contacts: 'x', movements: 'y' } };
    const meta = normalizeSyncMeta(old as never);
    assert.deepEqual(meta.pending, { contacts: ['c1'], recurring: [], groups: [], movements: [], expenses: [] });
    assert.deepEqual(meta.deleted.groups, []);
    assert.equal(meta.cursor.expenses, null);
    assert.equal(meta.cursor.contacts, 'x');
    assert.equal(hasLocalChanges(meta), true);
  });
});

describe('recurring rules', () => {
  const rule: RecurringRule = {
    id: 'r1',
    contactId: 'c1',
    direction: 'owed',
    amountCents: 650,
    concept: 'Sèries',
    frequency: 'monthly',
    startDate: '2026-10-31',
    skipped: [],
    createdAt: '2026-10-31T10:00:00.000Z',
  };
  const meta = { updated_at: '2026-11-23T10:00:00.000Z', deleted_at: null };

  it('are pushed right after contacts (they reference them) and deleted before them', () => {
    assert.ok(TABLES.indexOf('recurring') > TABLES.indexOf('contacts'));
  });

  it('round-trip, with optional fields left out when empty', () => {
    assert.deepEqual(rowToRecurring({ ...recurringToRow(rule), ...meta }), rule);
    const full: RecurringRule = {
      ...rule,
      direction: 'owe',
      note: 'Compte compartit',
      wallet: 'familia',
      frequency: 'yearly',
      endDate: '2028-10-31',
      skipped: ['2027-10-31'],
    };
    const row = recurringToRow(full);
    assert.equal(row.wallet, 'familia');
    assert.deepEqual(row.skipped, ['2027-10-31']);
    assert.deepEqual(rowToRecurring({ ...row, ...meta }), full);
    assert.equal(recurringToRow(rule).wallet, null);
    assert.equal(recurringToRow(rule).end_date, null);
    assert.deepEqual(rowToRecurring({ ...recurringToRow(rule), skipped: null, ...meta }).skipped, []);
  });

  it('upload on the first sync, then merge pulled changes', () => {
    let d = adoptUser(data({ contacts: [laia], recurring: [rule] }), 'u1');
    assert.deepEqual(d.sync.pending.recurring, ['r1']);
    assert.deepEqual(collectPush(d).recurring, [rule]);
    d = clearPushed(d, collectPush(d));
    assert.equal(hasLocalChanges(d.sync), false);

    const skipped = { ...rule, skipped: ['2026-11-30'] };
    d = applyRemote(d, { recurring: [{ ...recurringToRow(skipped), ...meta }] });
    assert.deepEqual(d.recurring, [skipped]);
    assert.equal(d.sync.cursor.recurring, meta.updated_at);

    d = applyRemote(d, { recurring: [{ ...recurringToRow(skipped), ...meta, deleted_at: meta.updated_at }] });
    assert.deepEqual(d.recurring, []);
  });

  it('a local edit not pushed yet wins over a pulled row', () => {
    const local = { ...rule, endDate: '2026-12-01' };
    const d = applyRemote(data({ contacts: [laia], recurring: [local], sync: markChanged(emptySyncMeta, 'recurring', ['r1']) }), {
      recurring: [{ ...recurringToRow(rule), ...meta }],
    });
    assert.deepEqual(d.recurring, [local]);
  });

  it('drop the rules of a person deleted on another device, and push their deletion', () => {
    const d = applyRemote(data({ contacts: [laia], recurring: [rule] }), {
      contacts: [{ ...remoteContact({ id: 'c1' }), deleted_at: '2026-11-22T10:00:00.000Z' }],
    });
    assert.deepEqual(d.recurring, []);
    assert.deepEqual(d.sync.deleted.recurring, ['r1']);
  });

  it('upgrade sync state saved before the table existed', () => {
    const old = {
      userId: 'u1',
      pending: { contacts: [], groups: [], movements: ['m1'], expenses: [] },
      deleted: { contacts: ['c9'], groups: [], movements: [], expenses: [] },
      cursor: { contacts: 'a', groups: 'b', movements: 'c', expenses: 'd' },
    };
    const meta = normalizeSyncMeta(old as never);
    assert.deepEqual(meta.pending.recurring, []);
    assert.deepEqual(meta.deleted.recurring, []);
    assert.equal(meta.cursor.recurring, null);
    assert.equal(meta.cursor.movements, 'c');
    assert.deepEqual(meta.deleted.contacts, ['c9']);
    // Marking works on the upgraded state (the table key exists).
    assert.deepEqual(markDeleted(meta, 'recurring', ['r1']).deleted.recurring, ['r1']);
  });
});
