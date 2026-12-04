/**
 * JSON backup (pure): build a versioned file with every record, validate a file strictly before
 * restoring it, and merge it into the current data by id (existing id → replaced, new id →
 * added, nothing is ever deleted). Restoring the same file twice changes nothing the second time.
 *
 * File shape (version 1):
 *   { format: 'dineret-backup', version: 1, exportedAt, contacts, recurring, groups, movements, expenses }
 * (`recurring` was added later in version 1: a file without it is read as having no rules.)
 * Files exported under the app's former names say 'ovia-backup' or 'pagaret-backup' (LEGACY_BACKUP_FORMATS) and are still read.
 * Records are stored exactly as in the app state (with their ids). No sync metadata, no settings.
 *
 * Forward compatibility: unknown top-level keys (e.g. a collection written by a newer
 * app) and unknown fields inside records are ignored, not rejected. Only the fields listed in the
 * SPECS below are copied into the app.
 *
 * Adding a record field (as `phone` on Contact was): the specs are typed against the domain types,
 * so `npm run typecheck` fails until the new field gets a check below.
 * Adding a collection (as `recurring` was): add its name to COLLECTIONS, a spec to SPECS,
 * its reference checks to checkReferences, and its table to the store's importRecords. Keep it
 * optional in validateBackup (files from older versions don't have it) — see the note there.
 */
import { isISODate } from './dates.ts';
import type { Contact, Group, GroupExpense, Id, Movement, RecurringRule } from './types.ts';

export const BACKUP_FORMAT = 'dineret-backup';
/** Written by the app under its former names (Ovia, Pagaret): same shape, still accepted on restore. */
const LEGACY_BACKUP_FORMATS: readonly unknown[] = ['ovia-backup', 'pagaret-backup'];
export const BACKUP_VERSION = 1;

export type BackupRecords = {
  contacts: Contact[];
  recurring: RecurringRule[];
  groups: Group[];
  movements: Movement[];
  expenses: GroupExpense[];
};

export type Backup = BackupRecords & {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
};

/** Collections a file may lack (added after version 1 shipped): read as empty. */
const OPTIONAL_COLLECTIONS: readonly Collection[] = ['recurring'];

/** Record collections, in the order they're validated and merged (referenced ones first). */
export const COLLECTIONS = ['contacts', 'recurring', 'groups', 'movements', 'expenses'] as const satisfies readonly (keyof BackupRecords)[];
export type Collection = (typeof COLLECTIONS)[number];

/**
 * Builds the backup. Movements and recurring rules of a person that no longer exists and expenses of a deleted group
 * (left behind for a moment when another device deletes them) are invisible in the app and would
 * make the file fail validation, so they're left out.
 */
export function buildBackup(records: BackupRecords, now: Date = new Date()): Backup {
  const contactIds = new Set(records.contacts.map((c) => c.id));
  const groupIds = new Set(records.groups.map((g) => g.id));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    contacts: records.contacts,
    recurring: records.recurring.filter((r) => contactIds.has(r.contactId)),
    groups: records.groups,
    movements: records.movements.filter((m) => contactIds.has(m.contactId)),
    expenses: records.expenses.filter((e) => groupIds.has(e.groupId)),
  };
}

export function backupToJson(backup: Backup): string {
  return JSON.stringify(backup, null, 2);
}

// ─── Validation ───────────────────────────────────────────────────────────────

export type BackupErrorCode =
  /** Not JSON, or JSON that isn't a Dineret backup. */
  | 'notBackup'
  /** Made by a newer app version. */
  | 'version'
  /** A required value is missing. */
  | 'missing'
  /** A value has the wrong type or format. */
  | 'invalid'
  /** Two records of the same kind share an id. */
  | 'duplicate'
  /** Points to a person or group that is neither in the file nor in the app. */
  | 'reference';

/** `path` locates the problem, e.g. "movements[3].amountCents". */
export type BackupError = { path: string; code: BackupErrorCode };

export type BackupValidation = { ok: true; backup: Backup } | { ok: false; errors: BackupError[] };

type Obj = Record<string, unknown>;
/** Returns the error for a field value (undefined when the field is absent), or null when valid. */
type Check = (value: unknown, record: Obj) => 'missing' | 'invalid' | null;

/** Every key of every member of a union (Movement = DebtMovement | PaymentMovement). */
type AllKeys<T> = T extends unknown ? keyof T : never;
/** One check per field: adding a field to the type without a check is a type error. */
type Spec<T> = { [K in AllKeys<T> & string]-?: Check };

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const isId = (v: unknown) => typeof v === 'string' && UUID.test(v);
const isTimestamp = (v: unknown) => typeof v === 'string' && ISO_TIMESTAMP.test(v) && !Number.isNaN(Date.parse(v));
const isPositiveInt = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

const required =
  (valid: (v: unknown, record: Obj) => boolean): Check =>
  (v, record) =>
    v === undefined ? 'missing' : valid(v, record) ? null : 'invalid';
const optional =
  (valid: (v: unknown, record: Obj) => boolean): Check =>
  (v, record) =>
    v === undefined || valid(v, record) ? null : 'invalid';
/** The field must not be there (e.g. a payment's due date). */
const absent: Check = (v) => (v === undefined ? null : 'invalid');

const id = required(isId);
const timestamp = required(isTimestamp);
const isoDate = required((v) => typeof v === 'string' && isISODate(v));
const text = required((v) => typeof v === 'string');
const name = required((v) => typeof v === 'string' && v.trim() !== '');
const amount = required(isPositiveInt);
const idList = required((v) => Array.isArray(v) && v.every(isId));
const optionalText = optional((v) => typeof v === 'string');
const wallet = optional((v) => v === 'personal' || v === 'familia');

const DIRECTIONS = { debt: ['owed', 'owe'], payment: ['in', 'out'] } as const;
const METHODS = ['bizum', 'efectiu', 'transferencia', 'altres'];

/** Stored phone format (see domain/phone.ts and migration 0008): E.164 digits without the "+". */
const phone = optional((v) => typeof v === 'string' && /^[1-9][0-9]{7,14}$/.test(v));

const contactSpec: Spec<Contact> = {
  id,
  name,
  phone,
  createdAt: timestamp,
};

const groupSpec: Spec<Group> = {
  id,
  name,
  memberIds: idList,
  createdAt: timestamp,
};

const movementSpec: Spec<Movement> = {
  id,
  contactId: id,
  kind: required((v) => v === 'debt' || v === 'payment'),
  direction: required((v, r) => (DIRECTIONS[r.kind as 'debt' | 'payment'] as readonly unknown[] | undefined)?.includes(v) ?? false),
  amountCents: amount,
  concept: text,
  date: isoDate,
  note: optionalText,
  receipt: optionalText,
  createdAt: timestamp,
  // Debts derived from group expenses and recurring rules are computed, never stored (nor backed up).
  expenseId: absent,
  ruleId: absent,
  groupId: optional(isId),
  wallet,
  dueDate: (v, r) => (v === undefined ? null : r.kind === 'debt' && typeof v === 'string' && isISODate(v) ? null : 'invalid'),
  method: (v, r) => (r.kind === 'payment' ? required((m) => METHODS.includes(m as string))(v, r) : absent(v, r)),
};

const expenseSpec: Spec<GroupExpense> = {
  id,
  groupId: id,
  concept: text,
  amountCents: amount,
  date: isoDate,
  paidBy: (v) => (v === undefined ? 'missing' : v === null || isId(v) ? null : 'invalid'),
  participantIds: idList,
  includesMe: required((v) => typeof v === 'boolean'),
  split: optional((v) => v === 'equal' || v === 'exact'),
  shares: optional(
    (v) =>
      isObj(v) &&
      Object.entries(v).every(([k, cents]) => (k === 'me' || UUID.test(k)) && typeof cents === 'number' && Number.isSafeInteger(cents) && cents >= 0),
  ),
  note: optionalText,
  wallet,
  createdAt: timestamp,
};

const ruleSpec: Spec<RecurringRule> = {
  id,
  contactId: id,
  direction: required((v) => v === 'owed' || v === 'owe'),
  amountCents: amount,
  concept: text,
  note: optionalText,
  wallet,
  frequency: required((v) => v === 'weekly' || v === 'monthly' || v === 'yearly'),
  startDate: isoDate,
  endDate: optional((v, r) => typeof v === 'string' && isISODate(v) && v >= (r.startDate as string)),
  skipped: required((v) => Array.isArray(v) && v.every((d) => typeof d === 'string' && isISODate(d))),
  createdAt: timestamp,
};

const SPECS: { [C in Collection]: Spec<BackupRecords[C][number]> } = {
  contacts: contactSpec,
  recurring: ruleSpec,
  groups: groupSpec,
  movements: movementSpec,
  expenses: expenseSpec,
};

/** Checks a record against its spec and copies only the known fields (unknown ones are dropped). */
function readRecord(value: unknown, spec: Record<string, Check>, path: string, errors: BackupError[]): Obj | null {
  if (!isObj(value)) {
    errors.push({ path, code: 'invalid' });
    return null;
  }
  const out: Obj = {};
  let ok = true;
  for (const [key, check] of Object.entries(spec)) {
    const code = check(value[key], value);
    if (code) {
      errors.push({ path: `${path}.${key}`, code });
      ok = false;
    } else if (value[key] !== undefined) {
      out[key] = value[key];
    }
  }
  return ok ? out : null;
}

/** Most problems to report: one broken file can have thousands. */
const MAX_ERRORS = 50;

/**
 * Validates a parsed backup file. `existing` are the records already in the app: a movement may
 * point to a person (and an expense to a group) that is either in the file or in the app.
 * Group members, expense participants and payment groups aren't checked: the app keeps them
 * when a person or group is deleted (their old parts just stop counting).
 */
export function validateBackup(
  data: unknown,
  existing: Pick<BackupRecords, 'contacts' | 'groups'> = { contacts: [], groups: [] },
): BackupValidation {
  if (!isObj(data) || (data.format !== BACKUP_FORMAT && !LEGACY_BACKUP_FORMATS.includes(data.format))) return { ok: false, errors: [{ path: '', code: 'notBackup' }] };
  if (typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) {
    return { ok: false, errors: [{ path: 'version', code: 'invalid' }] };
  }
  if (data.version > BACKUP_VERSION) return { ok: false, errors: [{ path: 'version', code: 'version' }] };

  const errors: BackupError[] = [];
  if (!isTimestamp(data.exportedAt)) errors.push({ path: 'exportedAt', code: data.exportedAt === undefined ? 'missing' : 'invalid' });

  const records = {} as BackupRecords;
  for (const collection of COLLECTIONS) {
    // A collection added after version 1 shipped is optional: older backups stay valid.
    const list = data[collection] === undefined && OPTIONAL_COLLECTIONS.includes(collection) ? [] : data[collection];
    if (!Array.isArray(list)) {
      errors.push({ path: collection, code: list === undefined ? 'missing' : 'invalid' });
      continue;
    }
    const seen = new Set<string>();
    const out: Obj[] = [];
    list.forEach((item, i) => {
      const path = `${collection}[${i}]`;
      const record = readRecord(item, SPECS[collection], path, errors);
      // Checked on the raw id, so a repeated id is reported even if the other record is broken.
      const rawId = isObj(item) && isId(item.id) ? (item.id as string) : null;
      if (rawId !== null) {
        if (seen.has(rawId)) errors.push({ path: `${path}.id`, code: 'duplicate' });
        seen.add(rawId);
      }
      if (record) out.push(record);
    });
    (records as Record<Collection, Obj[]>)[collection] = out;
  }

  if (errors.length === 0) checkReferences(records, existing, errors);
  if (errors.length > 0) return { ok: false, errors: errors.slice(0, MAX_ERRORS) };
  return {
    ok: true,
    backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: data.exportedAt as string, ...records },
  };
}

function checkReferences(records: BackupRecords, existing: Pick<BackupRecords, 'contacts' | 'groups'>, errors: BackupError[]) {
  const contactIds = new Set([...existing.contacts, ...records.contacts].map((c) => c.id));
  const groupIds = new Set([...existing.groups, ...records.groups].map((g) => g.id));
  records.movements.forEach((m, i) => {
    if (!contactIds.has(m.contactId)) errors.push({ path: `movements[${i}].contactId`, code: 'reference' });
  });
  records.recurring.forEach((r, i) => {
    if (!contactIds.has(r.contactId)) errors.push({ path: `recurring[${i}].contactId`, code: 'reference' });
  });
  records.expenses.forEach((e, i) => {
    if (!groupIds.has(e.groupId)) errors.push({ path: `expenses[${i}].groupId`, code: 'reference' });
  });
}

/** Parses the text of a backup file (a UTF-8 byte order mark is fine) and validates it. */
export function readBackup(text: string, existing?: Pick<BackupRecords, 'contacts' | 'groups'>): BackupValidation {
  let data: unknown;
  try {
    data = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return { ok: false, errors: [{ path: '', code: 'notBackup' }] };
  }
  return validateBackup(data, existing);
}

// ─── Merge ────────────────────────────────────────────────────────────────────

/** JSON with sorted keys, to compare records regardless of key order. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    isObj(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v,
  );
}

export type MergeResult<T> = { list: T[]; added: Id[]; updated: Id[] };

/**
 * Merges `incoming` into `current` by id: a new id is appended, an existing one replaced in place
 * (only when it differs; equal records keep their object). Nothing is removed.
 * Returns `current` itself when nothing changes.
 */
export function mergeById<T extends { id: Id }>(current: T[], incoming: readonly T[]): MergeResult<T> {
  const index = new Map(current.map((r, i) => [r.id, i]));
  let list = current;
  const added: Id[] = [];
  const updated: Id[] = [];
  for (const record of incoming) {
    const i = index.get(record.id);
    if (i === undefined) {
      if (list === current) list = [...current];
      index.set(record.id, list.length);
      list.push(record);
      added.push(record.id);
    } else if (canonical(list[i]) !== canonical(record)) {
      if (list === current) list = [...current];
      list[i] = record;
      updated.push(record.id);
    }
  }
  return { list, added, updated };
}

export type RestoreSummary = Record<Collection, { added: number; updated: number }>;

/** Merges every collection; `changed` lists the ids added or replaced per collection. */
export function mergeRecords(
  current: BackupRecords,
  incoming: Partial<BackupRecords>,
): { records: BackupRecords; changed: Record<Collection, Id[]>; summary: RestoreSummary } {
  const records = { ...current };
  const changed = {} as Record<Collection, Id[]>;
  const summary = {} as RestoreSummary;
  for (const c of COLLECTIONS) {
    const result = mergeById<{ id: Id }>(current[c], incoming[c] ?? []);
    (records as Record<Collection, { id: Id }[]>)[c] = result.list;
    changed[c] = [...result.added, ...result.updated];
    summary[c] = { added: result.added.length, updated: result.updated.length };
  }
  return { records, changed, summary };
}

export function totalChanges(summary: RestoreSummary): { added: number; updated: number } {
  return COLLECTIONS.reduce(
    (acc, c) => ({ added: acc.added + summary[c].added, updated: acc.updated + summary[c].updated }),
    { added: 0, updated: 0 },
  );
}
