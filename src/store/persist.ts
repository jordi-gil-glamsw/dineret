// Native (iOS/Android) persistence: the state as SQLite rows (see sqliteDoc.ts), so each change
// writes only the records it touched.
import { openDatabaseSync } from 'expo-sqlite';

import { readDoc, SCHEMA, writeDoc, type Db, type Doc } from './sqliteDoc';

let db: Db | null = null;
/** What the database holds (writes are diffed against it); null = unknown, rewrite everything. */
let stored: Doc | null = null;

function database(): Db {
  if (db) return db;
  const sqlite = openDatabaseSync('pagaret.db');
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
  return doc ? (stored = doc) : null;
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
