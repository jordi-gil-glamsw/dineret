/**
 * Encryption flows that also touch the sync: setting up the account's key, unlocking a
 * device, replacing the recovery code and starting over after losing it.
 */
import {
  newAccountKey,
  newRecoveryCodeFor,
  resetAccountKey,
  unlockWithCode,
  type PendingCode,
} from '@/crypto/encryption';
import { updateLocalData } from '@/store/store';
import { pushEverything } from '@/sync/merge';
import { syncNow, syncOrThrow } from '@/sync/sync';

export type { PendingCode } from '@/crypto/encryption';

/**
 * First key for the account. Syncs first, so everything the account holds is on this device;
 * once committed, the next sync re-pushes it all encrypted (adoptKey + markPlainRows).
 */
export async function beginSetup(userId: string): Promise<PendingCode> {
  await syncOrThrow();
  return withSync(newAccountKey(userId));
}

/** A new recovery code for an unlocked device (the old one stops working). */
export async function beginNewCode(userId: string): Promise<PendingCode> {
  return newRecoveryCodeFor(userId);
}

/**
 * Lost code: deletes the account's data and key, then sets up a new key. This device's data
 * is pushed again under the new key, so what it holds survives.
 */
export async function resetAndBeginSetup(userId: string): Promise<PendingCode> {
  await resetAccountKey(userId);
  updateLocalData((d) => (d.sync.userId === userId ? pushEverything(d) : d));
  return withSync(newAccountKey(userId));
}

/** Unlocks this device. False when the code isn't the right one. */
export async function unlock(userId: string, code: string): Promise<boolean> {
  const ok = await unlockWithCode(userId, code);
  if (ok) void syncNow();
  return ok;
}

function withSync(pending: PendingCode): PendingCode {
  return {
    code: pending.code,
    async commit() {
      const result = await pending.commit();
      if (result === 'ok') void syncNow();
      return result;
    },
  };
}
