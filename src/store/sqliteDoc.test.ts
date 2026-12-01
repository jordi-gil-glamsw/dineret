// Run with: npm test (node:sqlite stands in for expo-sqlite: same SQLite engine).
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, it } from 'node:test';

import { diffRecords, readDoc, SCHEMA, writeDoc, type Db, type Doc } from './sqliteDoc.ts';

/** An in-memory database that also counts the writes, to check only the changes are written. */
function memoryDb() {
  const sqlite = new DatabaseSync(':memory:');
  const db = {
    writes: 0,
    exec: (sql: string) => sqlite.exec(sql),
    run: (sql: string, params: (string | number | null)[]) => {
      db.writes += 1;
      sqlite.prepare(sql).run(...params);
    },
    all: <T>(sql: string) => sqlite.prepare(sql).all() as T[],
    transaction: (task: () => void) => {
      sqlite.exec('BEGIN');
      try {
        task();
        sqlite.exec('COMMIT');
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
    raw: sqlite,
  };
  db.exec(SCHEMA);
  return db satisfies Db;
}

const laia = { id: 'c1', name: 'Laia' };
const pau = { id: 'c2', name: 'Pau' };
const debt = { id: 'm1', contactId: 'c1', amountCents: 3240 };
const settings = { reminders: true };

const doc = (over: Doc = {}): Doc => ({
  version: 1,
  onboarded: true,
  contacts: [laia, pau],
  groups: [],
  movements: [debt],
  expenses: [],
  recurring: [],
  settings,
  ...over,
});

describe('diffRecords', () => {
  it('finds added, edited and removed records by reference', () => {
    const edited = { ...laia, name: 'Laia Font' };
    const added = { id: 'c3', name: 'Marta' };
    assert.deepEqual(diffRecords([laia, pau], [edited, added]), { upsert: [edited, added], remove: ['c2'] });
  });

  it('writes nothing when the array is the same', () => {
    const list = [laia];
    assert.deepEqual(diffRecords(list, list), { upsert: [], remove: [] });
  });
});

describe('readDoc / writeDoc', () => {
  let db: ReturnType<typeof memoryDb>;
  beforeEach(() => {
    db = memoryDb();
  });

  it('reads nothing from an empty database', () => {
    assert.equal(readDoc(db), null);
  });

  it('round-trips the whole document, records in order', () => {
    const first = doc();
    writeDoc(db, null, first);
    assert.deepEqual(readDoc(db), first);
  });

  it('writes only the records and fields that changed', () => {
    const first = doc();
    writeDoc(db, null, first);
    db.writes = 0;
    const edited = { ...debt, amountCents: 1000 };
    const next = { ...first, movements: [edited] };
    writeDoc(db, first, next);
    assert.equal(db.writes, 1);
    assert.deepEqual(readDoc(db), next);
  });

  it('keeps an edited record in its place and appends new ones', () => {
    const first = doc();
    writeDoc(db, null, first);
    const marta = { id: 'c3', name: 'Marta' };
    const next = { ...first, contacts: [{ ...laia, name: 'Laia Font' }, pau, marta] };
    writeDoc(db, first, next);
    assert.deepEqual(readDoc(db)?.contacts, next.contacts);
  });

  it('deletes removed records and updates other fields', () => {
    const first = doc();
    writeDoc(db, null, first);
    const next = { ...first, contacts: [pau], movements: [], onboarded: false };
    writeDoc(db, first, next);
    assert.deepEqual(readDoc(db), next);
  });

  it('rewrites everything when what is stored is unknown', () => {
    writeDoc(db, null, doc());
    const other = doc({ contacts: [pau], movements: [] });
    writeDoc(db, null, other);
    assert.deepEqual(readDoc(db), other);
  });

  it('leaves the database as it was when a write fails, so the next one can include it', () => {
    const first = doc();
    writeDoc(db, null, first);
    const failing = { ...db, run: (sql: string, params: (string | number | null)[]) => {
      if (sql.startsWith('DELETE')) throw new Error('disk full');
      db.run(sql, params);
    } };
    const next = { ...first, contacts: [{ id: 'c3', name: 'Marta' }] };
    assert.throws(() => writeDoc(failing, first, next), /disk full/);
    assert.deepEqual(readDoc(db), first);
    writeDoc(db, first, next);
    assert.deepEqual(readDoc(db), next);
  });

  it('skips a damaged row instead of failing to start', () => {
    writeDoc(db, null, doc());
    db.raw.prepare("UPDATE records SET data = '{oops' WHERE id = 'c2'").run();
    assert.deepEqual(readDoc(db)?.contacts, [laia]);
  });

  it('stores recurring rules one row per rule', () => {
    const rule = { id: 'r1', contactId: 'c1', amountCents: 650, frequency: 'monthly', startDate: '2026-11-01', skipped: [] };
    const first = doc({ recurring: [rule] });
    writeDoc(db, null, first);
    assert.deepEqual(readDoc(db)?.recurring, [rule]);
    assert.equal(db.raw.prepare("SELECT COUNT(*) AS n FROM records WHERE field = 'recurring'").get()?.n, 1);

    db.writes = 0;
    const stopped = { ...rule, endDate: '2026-12-01' };
    const next = { ...first, recurring: [stopped] };
    writeDoc(db, first, next);
    assert.equal(db.writes, 1);
    assert.deepEqual(readDoc(db)?.recurring, [stopped]);
  });

  it('reads an empty list of rules from data saved before they existed', () => {
    const old = doc();
    delete old.recurring;
    writeDoc(db, null, old);
    assert.deepEqual(readDoc(db)?.recurring, []);
  });
});
