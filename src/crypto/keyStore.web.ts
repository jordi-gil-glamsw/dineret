// Web: the browser has no keychain. The key sits in localStorage next to the app's data,
// which is already kept there in clear (src/store/persist.web.ts): it protects the copy on the
// server, not the one in this browser.
import type { StoredKey } from './keyStore.types';

export type { StoredKey } from './keyStore.types';

const name = (userId: string) => `pagaret:dek:${userId}`;

export async function loadKey(userId: string): Promise<StoredKey | null> {
  try {
    const raw = globalThis.localStorage?.getItem(name(userId));
    return raw ? (JSON.parse(raw) as StoredKey) : null;
  } catch {
    return null;
  }
}

export async function saveKey(userId: string, key: StoredKey): Promise<void> {
  globalThis.localStorage?.setItem(name(userId), JSON.stringify(key));
}

export async function forgetKey(userId: string): Promise<void> {
  try {
    globalThis.localStorage?.removeItem(name(userId));
  } catch {
    // nothing stored
  }
}
