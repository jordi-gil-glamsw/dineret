// Native (iOS/Android) persistence: the state as SQLite rows (see sqliteDoc.ts), so each change
// writes only the records it touched.
import { openDatabaseSync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import { readDoc, SCHEMA, writeDoc, type Db, type Doc } from './sqliteDoc';

/** Where older versions kept the whole state as one JSON value (DebtMate = the app's old name). */
const LEGACY_KEYS = ['ovia:state:v1', 'debtmate:state:v1'];

let db: Db | null = null;
/** What the database holds (writes are diffed against it); null = unknown, rewrite everything. */
let stored: Doc | null = null;

function database(): Db {
  if (db) return db;
  const sqlite = openDatabaseSync('ovia.db');
  sqlite.execSync(SCHEMA);
  db = {
    exec: (sql) => sqlite.execSync(sql),
    run: (sql, params) => void sqlite.runSync(sql, params),
    all: <T>(sql: string) => sqlite.getAllSync<T>(sql, []),
    transaction: (task) => sqlite.withTransactionSync(task),
  };
  return db;
}

export function loadDoc(): Doc | null {
  const doc = readDoc(database());
  if (doc) return (stored = doc);
  // Data saved by an older version: moved into the tables once, then dropped from the old store.
  for (const key of LEGACY_KEYS) {
    const raw = Storage.getItemSync(key);
    if (raw === null) continue;
    let legacy: Doc;
    try {
      legacy = JSON.parse(raw) as Doc;
    } catch {
      return null; // unreadable: left where it is, as before
    }
    try {
      writeDoc(database(), null, legacy);
      stored = legacy;
      for (const k of LEGACY_KEYS) Storage.removeItemSync(k);
    } catch {
      // Not moved: kept in the old store, so it's tried again on the next launch.
    }
    return legacy;
  }
  return null;
}

/** False when it could not be stored (then the next save writes this change too). */
export function saveDoc(next: Doc): boolean {
  try {
    writeDoc(database(), stored, next);
    stored = next;
    return true;
  } catch {
    return false;
  }
}

/** Only this app instance writes the database (unlike browser tabs): never changes behind its back. */
export function reloadIfChanged(): Doc | null {
  return null;
}

export function watchDoc(_onChange: () => void): () => void {
  return () => {};
}
