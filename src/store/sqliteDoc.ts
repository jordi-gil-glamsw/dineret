/**
 * The app state stored as SQLite rows (native): one row per record and one per other field,
 * so a change only writes what changed instead of the whole document.
 *
 * No expo-sqlite import here, only the small `Db` interface: the tests run it on node:sqlite.
 *
 * Which records changed is found by reference: the store never mutates a record, and keeps the
 * same object when a record doesn't change (see store.ts), so `prev !== next` means "edited".
 */

/** State fields kept as one row per record (arrays of `{ id }`). */
export const RECORD_FIELDS = ['contacts', 'groups', 'movements', 'expenses', 'recurring'] as const;
type RecordField = (typeof RECORD_FIELDS)[number];

export type Doc = Record<string, unknown>;
type Rec = { id: string };

export type Db = {
  exec(sql: string): void;
  run(sql: string, params: (string | number | null)[]): void;
  all<T>(sql: string): T[];
  /** Runs `task` in a transaction: commits when it returns, rolls back when it throws. */
  transaction(task: () => void): void;
};

export const SCHEMA = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS records (
    field TEXT NOT NULL,
    id    TEXT NOT NULL,
    data  TEXT NOT NULL,
    UNIQUE (field, id)
  );
  CREATE TABLE IF NOT EXISTS fields (
    name  TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`;

const isRecordField = (name: string): name is RecordField => (RECORD_FIELDS as readonly string[]).includes(name);

/** Records to write and ids to delete to go from `prev` to `next`. */
export function diffRecords<T extends Rec>(prev: readonly T[], next: readonly T[]): { upsert: T[]; remove: string[] } {
  if (prev === next) return { upsert: [], remove: [] };
  const before = new Map(prev.map((r) => [r.id, r]));
  const upsert = next.filter((r) => before.get(r.id) !== r);
  const kept = new Set(next.map((r) => r.id));
  const remove = prev.filter((r) => !kept.has(r.id)).map((r) => r.id);
  return { upsert, remove };
}

/** A damaged row is left out instead of stopping the app from starting. */
function parseOrSkip(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** The stored document, or null when nothing has been stored yet. Records come back in insertion order. */
export function readDoc(db: Db): Doc | null {
  const fields = db.all<{ name: string; value: string }>('SELECT name, value FROM fields');
  const records = db.all<{ field: string; data: string }>('SELECT field, data FROM records ORDER BY rowid');
  if (fields.length === 0 && records.length === 0) return null;
  const doc: Doc = {};
  for (const f of fields) {
    const value = parseOrSkip(f.value);
    if (value !== undefined) doc[f.name] = value;
  }
  for (const name of RECORD_FIELDS) doc[name] = [];
  for (const r of records) {
    const value = parseOrSkip(r.data);
    if (value !== undefined && isRecordField(r.field)) (doc[r.field] as unknown[]).push(value);
  }
  return doc;
}

/**
 * Writes what differs between `prev` (what the database holds; null = nothing or unknown,
 * which rewrites everything) and `next`, in one transaction. Throws when it couldn't, and then
 * the database still holds `prev`.
 */
export function writeDoc(db: Db, prev: Doc | null, next: Doc): void {
  db.transaction(() => {
    if (prev === null) {
      db.run('DELETE FROM records', []);
      db.run('DELETE FROM fields', []);
    }
    for (const name of Object.keys(next)) {
      const before = prev?.[name];
      const after = next[name];
      if (prev !== null && before === after) continue;
      if (isRecordField(name)) {
        const { upsert, remove } = diffRecords((before ?? []) as Rec[], (after ?? []) as Rec[]);
        for (const id of remove) db.run('DELETE FROM records WHERE field = ? AND id = ?', [name, id]);
        for (const r of upsert) {
          db.run(
            'INSERT INTO records (field, id, data) VALUES (?, ?, ?) ON CONFLICT (field, id) DO UPDATE SET data = excluded.data',
            [name, r.id, JSON.stringify(r)],
          );
        }
      } else if (after === undefined) {
        db.run('DELETE FROM fields WHERE name = ?', [name]);
      } else {
        db.run(
          'INSERT INTO fields (name, value) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value',
          [name, JSON.stringify(after)],
        );
      }
    }
    // Fields `next` no longer has (only when it drops one; the store always keeps them all).
    if (prev !== null) {
      for (const name of Object.keys(prev)) {
        if (name in next) continue;
        if (isRecordField(name)) db.run('DELETE FROM records WHERE field = ?', [name]);
        else db.run('DELETE FROM fields WHERE name = ?', [name]);
      }
    }
  });
}
