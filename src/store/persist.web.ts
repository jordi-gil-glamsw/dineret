// Web persistence: the browser's localStorage (avoids expo-sqlite's WASM/COOP-COEP setup on web).

import type { Doc } from './sqliteDoc';

const KEY = 'ovia:state:v1';
/** Saved before the app was renamed (it was DebtMate): read once, the first write moves it to KEY. */
const LEGACY_KEY = 'debtmate:state:v1';

/** The stored JSON the state was last read from or written as, to notice other tabs' writes. */
let lastRaw: string | null = null;

function loadRaw(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function parse(raw: string | null): Doc | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === 'object' ? (value as Doc) : null;
  } catch {
    return null;
  }
}

export function loadDoc(): Doc | null {
  const raw = loadRaw(KEY) ?? loadRaw(LEGACY_KEY);
  lastRaw = raw;
  return parse(raw);
}

/** False when the browser refused to store it (private mode, quota full…). */
export function saveDoc(next: Doc): boolean {
  const raw = JSON.stringify(next);
  try {
    globalThis.localStorage?.setItem(KEY, raw);
  } catch {
    // lastRaw keeps matching what's stored, so it isn't mistaken for another tab's write.
    return false;
  }
  lastRaw = raw;
  requestPersistence();
  return true;
}

/**
 * Several tabs share this storage: the state another tab wrote since this one last read it,
 * or null when nothing changed. ({} when what it wrote can't be read.)
 */
export function reloadIfChanged(): Doc | null {
  const raw = loadRaw(KEY);
  if (raw === null || raw === lastRaw) return null;
  lastRaw = raw;
  return parse(raw) ?? {};
}

/** Calls onChange when another tab writes the state. Returns the unsubscribe function. */
export function watchDoc(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) onChange();
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

let persistenceRequested = false;

/**
 * Asks the browser not to evict this site's storage under pressure or after a period
 * without visits (Safari). Best effort: the browser decides, sometimes without asking.
 */
function requestPersistence(): void {
  if (persistenceRequested) return;
  persistenceRequested = true;
  const storage = globalThis.navigator?.storage;
  if (!storage?.persisted || !storage.persist) return;
  storage
    .persisted()
    .then((already) => (already ? undefined : storage.persist()))
    .catch(() => {});
}
