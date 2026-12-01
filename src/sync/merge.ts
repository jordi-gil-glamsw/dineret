/**
 * Pure sync logic (no React, no network) so it can be unit tested.
 *
 * Model: local-first. Every local change marks the record id as pending; deletions are
 * remembered as tombstones until pushed. A sync = push pending + tombstones, then pull
 * every remote row changed since the last cursor (server `updated_at`) and merge it.
 * Conflicts resolve as last-writer-wins, except that a local change not yet pushed
 * always wins over a pulled row.
 */
import type { Contact, Frequency, Group, GroupExpense, Id, Movement, RecurringRule, Wallet } from '../domain/types';

/** Synced tables, in push order (a row is pushed after the rows it references). */
export const TABLES = ['contacts', 'recurring', 'groups', 'movements', 'expenses'] as const;
export type Table = (typeof TABLES)[number];

type PerTable<T> = Record<Table, T>;

export type SyncMeta = {
  /** Account the local data belongs to (null = never synced). */
  userId: string | null;
  pending: PerTable<Id[]>;
  deleted: PerTable<Id[]>;
  /** Highest server `updated_at` already pulled, per table. */
  cursor: PerTable<string | null>;
  lastSyncedAt: string | null;
  /** Receipt photos to upload to / remove from the account's storage (file names). */
  receipts: { upload: string[]; remove: string[] };
  /** Encryption key (public.user_keys.key_id) this data was last synced with; null = none yet. */
  keyId: string | null;
  /** The synced settings (see sync/settings.ts) changed here and aren't in the account yet. */
  settingsPending: boolean;
};

/** The synced part of the app state. */
export type Records = {
  contacts: Contact[];
  groups: Group[];
  movements: Movement[];
  expenses: GroupExpense[];
  /** Recurring debt rules; their occurrences are derived, never stored (domain/recurring.ts). */
  recurring: RecurringRule[];
};

export type LocalData = Records & { sync: SyncMeta };

const perTable = <T>(make: () => T): PerTable<T> =>
  Object.fromEntries(TABLES.map((t) => [t, make()])) as PerTable<T>;

export const emptyRecords: Records = { contacts: [], groups: [], movements: [], expenses: [], recurring: [] };

export const emptySyncMeta: SyncMeta = {
  userId: null,
  pending: perTable(() => []),
  deleted: perTable(() => []),
  cursor: perTable(() => null),
  lastSyncedAt: null,
  receipts: { upload: [], remove: [] },
  keyId: null,
  settingsPending: false,
};

/** Fills in what a SyncMeta saved by an older app version lacks (e.g. tables added later). */
export function normalizeSyncMeta(saved: Partial<SyncMeta> | undefined): SyncMeta {
  if (!saved) return emptySyncMeta;
  return {
    ...emptySyncMeta,
    ...saved,
    pending: { ...emptySyncMeta.pending, ...saved.pending },
    deleted: { ...emptySyncMeta.deleted, ...saved.deleted },
    cursor: { ...emptySyncMeta.cursor, ...saved.cursor },
    receipts: { ...emptySyncMeta.receipts, ...saved.receipts },
  };
}

// ─── Remote rows (snake_case, as in supabase/migrations) ──────────────────────

type RowMeta = { updated_at: string; deleted_at: string | null };

export type ContactRow = {
  id: Id;
  name: string;
  /** Digits with country code (see domain/phone.ts); null = none. Added in migration 0008. */
  phone?: string | null;
  created_at: string;
} & RowMeta;

export type MovementRow = {
  id: Id;
  contact_id: Id;
  kind: 'debt' | 'payment';
  direction: string;
  amount_cents: number;
  concept: string;
  date: string;
  due_date: string | null;
  method: string | null;
  note: string | null;
  receipt: string | null;
  group_id: Id | null;
  /** null = personal (see migration 0006). */
  wallet: string | null;
  created_at: string;
} & RowMeta;

export type GroupRow = {
  id: Id;
  name: string;
  member_ids: Id[];
  created_at: string;
} & RowMeta;

export type ExpenseRow = {
  id: Id;
  group_id: Id;
  concept: string;
  amount_cents: number;
  date: string;
  paid_by: Id | null;
  participant_ids: Id[];
  includes_me: boolean;
  split: 'equal' | 'exact';
  shares: Record<string, number> | null;
  note: string | null;
  /** null = personal (see migration 0006). */
  wallet: string | null;
  created_at: string;
} & RowMeta;

export type RecurringRow = {
  id: Id;
  contact_id: Id;
  direction: 'owed' | 'owe';
  amount_cents: number;
  concept: string;
  note: string | null;
  /** null = personal. */
  wallet: string | null;
  frequency: Frequency;
  start_date: string;
  end_date: string | null;
  /** Dates of the occurrences removed one by one. */
  skipped: string[] | null;
  created_at: string;
} & RowMeta;

export type RemoteRows = {
  contacts: ContactRow[];
  groups: GroupRow[];
  movements: MovementRow[];
  expenses: ExpenseRow[];
  recurring: RecurringRow[];
};

export type ContactUpsert = Omit<ContactRow, keyof RowMeta>;
export type MovementUpsert = Omit<MovementRow, keyof RowMeta | 'receipt'> & { receipt?: string | null };
export type GroupUpsert = Omit<GroupRow, keyof RowMeta>;
export type ExpenseUpsert = Omit<ExpenseRow, keyof RowMeta>;
export type RecurringUpsert = Omit<RecurringRow, keyof RowMeta>;

/** Personal is stored as null, so rows written by older app versions read as personal. */
const walletToRow = (w: Wallet | undefined): string | null => (w && w !== 'personal' ? w : null);
const walletFromRow = (w: string | null | undefined): { wallet?: Wallet } => (w === 'familia' ? { wallet: 'familia' } : {});

export function contactToRow(c: Contact): ContactUpsert {
  return { id: c.id, name: c.name, phone: c.phone ?? null, created_at: c.createdAt };
}

/**
 * withReceipt: send the photo column. Off while receipt photos are disabled, so the sync also
 * works on a database without migration 0003.
 */
export function movementToRow(m: Movement, { withReceipt = true }: { withReceipt?: boolean } = {}): MovementUpsert {
  return {
    id: m.id,
    contact_id: m.contactId,
    kind: m.kind,
    direction: m.direction,
    amount_cents: m.amountCents,
    concept: m.concept,
    date: m.date,
    due_date: m.kind === 'debt' ? (m.dueDate ?? null) : null,
    method: m.kind === 'payment' ? m.method : null,
    note: m.note ?? null,
    group_id: m.groupId ?? null,
    wallet: walletToRow(m.wallet),
    ...(withReceipt ? { receipt: m.receipt ?? null } : {}),
    created_at: m.createdAt,
  };
}

export function groupToRow(g: Group): GroupUpsert {
  return { id: g.id, name: g.name, member_ids: g.memberIds, created_at: g.createdAt };
}

export function expenseToRow(e: GroupExpense): ExpenseUpsert {
  return {
    id: e.id,
    group_id: e.groupId,
    concept: e.concept,
    amount_cents: e.amountCents,
    date: e.date,
    paid_by: e.paidBy,
    participant_ids: e.participantIds,
    includes_me: e.includesMe,
    split: e.split ?? 'equal',
    shares: e.split === 'exact' ? (e.shares ?? {}) : null,
    note: e.note ?? null,
    wallet: walletToRow(e.wallet),
    created_at: e.createdAt,
  };
}

export function recurringToRow(r: RecurringRule): RecurringUpsert {
  return {
    id: r.id,
    contact_id: r.contactId,
    direction: r.direction,
    amount_cents: r.amountCents,
    concept: r.concept,
    note: r.note ?? null,
    wallet: walletToRow(r.wallet),
    frequency: r.frequency,
    start_date: r.startDate,
    end_date: r.endDate ?? null,
    skipped: r.skipped,
    created_at: r.createdAt,
  };
}

export function rowToContact(r: ContactRow): Contact {
  return { id: r.id, name: r.name, ...(r.phone ? { phone: r.phone } : {}), createdAt: r.created_at };
}

export function rowToMovement(r: MovementRow): Movement {
  const base = {
    id: r.id,
    contactId: r.contact_id,
    amountCents: Number(r.amount_cents),
    concept: r.concept,
    date: r.date,
    createdAt: r.created_at,
    ...(r.note ? { note: r.note } : {}),
    ...(r.receipt ? { receipt: r.receipt } : {}),
    ...(r.group_id ? { groupId: r.group_id } : {}),
    ...walletFromRow(r.wallet),
  };
  if (r.kind === 'debt') {
    return {
      ...base,
      kind: 'debt',
      direction: r.direction as 'owed' | 'owe',
      ...(r.due_date ? { dueDate: r.due_date } : {}),
    };
  }
  return {
    ...base,
    kind: 'payment',
    direction: r.direction as 'in' | 'out',
    method: (r.method ?? 'altres') as 'bizum' | 'efectiu' | 'transferencia' | 'altres',
  };
}

export function rowToGroup(r: GroupRow): Group {
  return { id: r.id, name: r.name, memberIds: r.member_ids ?? [], createdAt: r.created_at };
}

export function rowToExpense(r: ExpenseRow): GroupExpense {
  return {
    id: r.id,
    groupId: r.group_id,
    concept: r.concept,
    amountCents: Number(r.amount_cents),
    date: r.date,
    paidBy: r.paid_by,
    participantIds: r.participant_ids ?? [],
    includesMe: r.includes_me,
    ...(r.split === 'exact' ? { split: 'exact' as const, shares: r.shares ?? {} } : {}),
    ...(r.note ? { note: r.note } : {}),
    ...walletFromRow(r.wallet),
    createdAt: r.created_at,
  };
}

export function rowToRecurring(r: RecurringRow): RecurringRule {
  return {
    id: r.id,
    contactId: r.contact_id,
    direction: r.direction === 'owe' ? 'owe' : 'owed',
    amountCents: Number(r.amount_cents),
    concept: r.concept,
    ...(r.note ? { note: r.note } : {}),
    ...walletFromRow(r.wallet),
    frequency: r.frequency,
    startDate: r.start_date,
    ...(r.end_date ? { endDate: r.end_date } : {}),
    skipped: r.skipped ?? [],
    createdAt: r.created_at,
  };
}

// ─── Local bookkeeping ────────────────────────────────────────────────────────

const union = (a: Id[], b: Id[]) => (b.length === 0 ? a : [...new Set([...a, ...b])]);
const without = (a: Id[], b: Iterable<Id>) => {
  const drop = new Set(b);
  return drop.size === 0 ? a : a.filter((id) => !drop.has(id));
};
const mapTables = <T, U>(source: PerTable<T>, fn: (value: T, table: Table) => U): PerTable<U> =>
  Object.fromEntries(TABLES.map((t) => [t, fn(source[t], t)])) as PerTable<U>;

/** Records created or changed locally. */
export function markChanged(meta: SyncMeta, table: Table, ids: Id[]): SyncMeta {
  return { ...meta, pending: { ...meta.pending, [table]: union(meta.pending[table], ids) } };
}

/** Records removed locally: forget pending changes, remember the tombstone. */
export function markDeleted(meta: SyncMeta, table: Table, ids: Id[]): SyncMeta {
  return {
    ...meta,
    pending: { ...meta.pending, [table]: without(meta.pending[table], ids) },
    deleted: { ...meta.deleted, [table]: union(meta.deleted[table], ids) },
  };
}

export function hasLocalChanges(meta: SyncMeta): boolean {
  return (
    TABLES.some((t) => meta.pending[t].length + meta.deleted[t].length > 0) ||
    meta.receipts.upload.length + meta.receipts.remove.length > 0 ||
    meta.settingsPending
  );
}

/** A receipt photo was added (upload it) or dropped (remove it from storage). */
export function queueReceipts(meta: SyncMeta, added: (string | undefined)[], removed: (string | undefined)[]): SyncMeta {
  const add = added.filter((n): n is string => Boolean(n));
  const rem = removed.filter((n): n is string => Boolean(n));
  if (add.length === 0 && rem.length === 0) return meta;
  return {
    ...meta,
    receipts: {
      // A photo removed before it was ever uploaded never needs to reach storage.
      upload: without(union(meta.receipts.upload, add), rem),
      remove: without(
        union(
          meta.receipts.remove,
          rem.filter((n) => !meta.receipts.upload.includes(n)),
        ),
        add,
      ),
    },
  };
}

/**
 * Binds the local data to an account before syncing.
 * - First sync ever: everything on the device is uploaded to that account.
 * - Data from a different account: dropped (it already lives in that other account).
 */
export function adoptUser(data: LocalData, userId: string): LocalData {
  if (data.sync.userId === userId) return data;
  if (data.sync.userId === null) {
    return {
      ...data,
      sync: {
        ...data.sync,
        userId,
        pending: mapTables(data.sync.pending, (ids, t) => union(ids, data[t].map((r) => r.id))),
        receipts: {
          ...data.sync.receipts,
          upload: union(
            data.sync.receipts.upload,
            data.movements.flatMap((m) => (m.receipt ? [m.receipt] : [])),
          ),
        },
        cursor: perTable(() => null),
      },
    };
  }
  return { ...emptyRecords, sync: { ...emptySyncMeta, userId } };
}

/**
 * The device holds data bound to a different account, which adoptUser would drop.
 * Null when there is nothing to lose; otherwise how many changes never reached that account.
 */
export function otherAccountData(data: LocalData, userId: string): { unsynced: number } | null {
  if (data.sync.userId === null || data.sync.userId === userId) return null;
  const { pending, deleted, receipts } = data.sync;
  const unsynced =
    TABLES.reduce((n, t) => n + pending[t].length + deleted[t].length, 0) +
    receipts.upload.length +
    receipts.remove.length;
  const hasRecords = TABLES.some((t) => data[t].length > 0);
  return hasRecords || unsynced > 0 ? { unsynced } : null;
}

/** What a push sends. Records are kept by reference to detect edits made during the push. */
export type PushBatch = Records & {
  deleted: PerTable<Id[]>;
  receipts: { upload: string[]; remove: string[] };
};

function pendingOf<T extends { id: Id }>(records: T[], ids: Id[]): T[] {
  const set = new Set(ids);
  return records.filter((r) => set.has(r.id));
}

export function collectPush(data: LocalData): PushBatch {
  const { pending, deleted, receipts } = data.sync;
  return {
    contacts: pendingOf(data.contacts, pending.contacts),
    groups: pendingOf(data.groups, pending.groups),
    movements: pendingOf(data.movements, pending.movements),
    expenses: pendingOf(data.expenses, pending.expenses),
    recurring: pendingOf(data.recurring, pending.recurring),
    deleted: mapTables(deleted, (ids) => [...ids]),
    receipts: { upload: [...receipts.upload], remove: [...receipts.remove] },
  };
}

/**
 * Ids from the batch whose record wasn't edited meanwhile. Compared by content, not only by
 * reference: on web the state may have been re-read from storage (another tab wrote).
 */
function unchanged<T extends { id: Id }>(now: T[], sent: T[]): Id[] {
  const byId = new Map(now.map((r) => [r.id, r]));
  return sent
    .filter((r) => {
      const current = byId.get(r.id);
      return current === r || (current !== undefined && JSON.stringify(current) === JSON.stringify(r));
    })
    .map((r) => r.id);
}

/**
 * Photos that can't be uploaded because the device lost them: the movements stop pointing
 * to them (and get pushed again), so no device shows a photo that will never exist.
 */
export function dropMissingReceipts(data: LocalData, names: string[]): LocalData {
  if (names.length === 0) return data;
  const gone = new Set(names);
  const ids: Id[] = [];
  const movements = data.movements.map((m) => {
    if (!m.receipt || !gone.has(m.receipt)) return m;
    ids.push(m.id);
    const next = { ...m };
    delete next.receipt;
    return next;
  });
  if (ids.length === 0) return data;
  return { ...data, movements, sync: markChanged(data.sync, 'movements', ids) };
}

/** After a successful push: clear what was sent, unless it changed again meanwhile. */
export function clearPushed(data: LocalData, batch: PushBatch): LocalData {
  return {
    ...data,
    sync: {
      ...data.sync,
      pending: mapTables(data.sync.pending, (ids, t) =>
        without(ids, unchanged<{ id: Id }>(data[t], batch[t])),
      ),
      deleted: mapTables(data.sync.deleted, (ids, t) => without(ids, batch.deleted[t])),
      receipts: {
        upload: without(data.sync.receipts.upload, batch.receipts.upload),
        remove: without(data.sync.receipts.remove, batch.receipts.remove),
      },
    },
  };
}

function maxCursor(current: string | null, rows: { updated_at: string }[]): string | null {
  let max = current;
  for (const r of rows) if (max === null || Date.parse(r.updated_at) > Date.parse(max)) max = r.updated_at;
  return max;
}

function mergeTable<T extends { id: Id }, R extends { id: Id; deleted_at: string | null }>(
  local: T[],
  rows: R[],
  skip: Set<Id>,
  convert: (r: R) => T,
): T[] {
  if (rows.length === 0) return local;
  const byId = new Map(local.map((x) => [x.id, x]));
  for (const r of rows) {
    if (skip.has(r.id)) continue; // unpushed local change wins
    if (r.deleted_at) byId.delete(r.id);
    else byId.set(r.id, convert(r));
  }
  return [...byId.values()];
}

/**
 * Binds the local data to the account's encryption key before syncing with it.
 * - First time with a key: pull everything again, so rows still stored in clear are found
 *   and re-pushed encrypted (see markPlainRows).
 * - A different key: the account was reset (lost recovery code) and its rows deleted. Push
 *   everything this device has, so nothing it still holds is lost.
 */
export function adoptKey(data: LocalData, keyId: string): LocalData {
  const previous = data.sync.keyId;
  if (previous === keyId) return data;
  const sync = { ...data.sync, keyId, cursor: perTable(() => null) };
  return previous === null ? { ...data, sync } : pushEverything({ ...data, sync });
}

/** Marks every local record to be pushed and pulls everything again. */
export function pushEverything(data: LocalData): LocalData {
  return {
    ...data,
    sync: {
      ...data.sync,
      pending: mapTables(data.sync.pending, (ids, t) => union(ids, data[t].map((r) => r.id))),
      cursor: perTable(() => null),
    },
  };
}

/** Rows pulled in clear while encryption is on: mark the local copies so they're re-pushed encrypted. */
export function markPlainRows(data: LocalData, plain: Partial<PerTable<Id[]>>): LocalData {
  let sync = data.sync;
  for (const t of TABLES) {
    const known = new Set(data[t].map((r) => r.id));
    const ids = (plain[t] ?? []).filter((id) => known.has(id) && !sync.deleted[t].includes(id));
    if (ids.length > 0) sync = markChanged(sync, t, ids);
  }
  return sync === data.sync ? data : { ...data, sync };
}

/**
 * Merges pulled rows into local data and advances the cursors.
 *
 * Movements and recurring rules of a person known to be deleted (the deletion was pulled now,
 * or is still waiting to be pushed from here) are dropped and their deletion is pushed too.
 * This happens when one device deletes a person while another, offline, adds a movement for
 * them: without it, that movement would keep counting in the totals although nobody shows it.
 */
export function applyRemote(data: LocalData, rows: Partial<RemoteRows>): LocalData {
  const { pending, deleted } = data.sync;
  const skip = (t: Table) => new Set([...pending[t], ...deleted[t]]);
  const r: RemoteRows = { contacts: [], groups: [], movements: [], expenses: [], recurring: [], ...rows };
  const skipContacts = skip('contacts');
  const goneContacts = new Set([
    ...deleted.contacts,
    ...r.contacts.filter((c) => c.deleted_at && !skipContacts.has(c.id)).map((c) => c.id),
  ]);
  const merged = mergeTable(data.movements, r.movements, skip('movements'), rowToMovement);
  const orphans = goneContacts.size === 0 ? [] : merged.filter((m) => goneContacts.has(m.contactId));
  const mergedRules = mergeTable(data.recurring, r.recurring, skip('recurring'), rowToRecurring);
  const orphanRules = goneContacts.size === 0 ? [] : mergedRules.filter((x) => goneContacts.has(x.contactId));
  let sync: SyncMeta = {
    ...data.sync,
    cursor: mapTables(data.sync.cursor, (cursor, t) => maxCursor(cursor, r[t])),
  };
  if (orphans.length > 0) {
    sync = markDeleted(sync, 'movements', orphans.map((m) => m.id));
    sync = queueReceipts(sync, [], orphans.map((m) => m.receipt));
  }
  if (orphanRules.length > 0) sync = markDeleted(sync, 'recurring', orphanRules.map((x) => x.id));
  return {
    contacts: mergeTable(data.contacts, r.contacts, skipContacts, rowToContact),
    groups: mergeTable(data.groups, r.groups, skip('groups'), rowToGroup),
    movements: orphans.length === 0 ? merged : merged.filter((m) => !goneContacts.has(m.contactId)),
    expenses: mergeTable(data.expenses, r.expenses, skip('expenses'), rowToExpense),
    recurring: orphanRules.length === 0 ? mergedRules : mergedRules.filter((x) => !goneContacts.has(x.contactId)),
    sync,
  };
}
