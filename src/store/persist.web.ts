// Web persistence: the browser's localStorage (avoids expo-sqlite's WASM/COOP-COEP setup on web).

/** Several tabs share this storage: re-read it before writing and follow other tabs' writes. */
export const sharedAcrossTabs = true;

export function loadRaw(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** False when the browser refused to store it (private mode, quota full…). */
export function saveRaw(key: string, value: string): boolean {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    return false;
  }
  requestPersistence();
  return true;
}

/** Calls onChange when another tab writes `key`. Returns the unsubscribe function. */
export function watchRaw(key: string, onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === key || e.key === null) onChange();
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
