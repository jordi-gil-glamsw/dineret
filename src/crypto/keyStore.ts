// Native (iOS/Android): the account's data key lives in the Keychain / Android Keystore.
import * as SecureStore from 'expo-secure-store';

import type { StoredKey } from './keyStore.types';

export type { StoredKey } from './keyStore.types';

// Only alphanumerics, '.', '-' and '_' are allowed in SecureStore keys.
const name = (userId: string) => `pagaret.dek.${userId}`;

export async function loadKey(userId: string): Promise<StoredKey | null> {
  const raw = await SecureStore.getItemAsync(name(userId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredKey;
  } catch {
    return null;
  }
}

export async function saveKey(userId: string, key: StoredKey): Promise<void> {
  // Never restored from a backup onto another device: a new device asks for the recovery code.
  await SecureStore.setItemAsync(name(userId), JSON.stringify(key), {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function forgetKey(userId: string): Promise<void> {
  await SecureStore.deleteItemAsync(name(userId));
}
