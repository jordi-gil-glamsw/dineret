// Native (iOS/Android) persistence: SQLite-backed key-value store from expo-sqlite.
import Storage from 'expo-sqlite/kv-store';

/** Only this app instance writes the store (unlike browser tabs). */
export const sharedAcrossTabs = false;

export function loadRaw(key: string): string | null {
  return Storage.getItemSync(key);
}

/** False when the value could not be stored. */
export function saveRaw(key: string, value: string): boolean {
  try {
    Storage.setItemSync(key, value);
    return true;
  } catch {
    return false;
  }
}

export function watchRaw(_key: string, _onChange: () => void): () => void {
  return () => {};
}
