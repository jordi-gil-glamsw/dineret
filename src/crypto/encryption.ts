/**
 * The account's encryption key at runtime: whether this device can read and write the
 * account's data, and the server side of the key (public.user_keys, migration 0007).
 * Formats and key wrapping live in envelope.ts; the flows that also sync are in
 * src/features/encryption/flows.ts.
 */
import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';

import { supabase } from '@/lib/supabase';

import { base64ToBytes, bytesToBase64 } from './encoding';
import { DEK_BYTES, newRecoveryCode, unwrapDek, wrapDek, type Codec } from './envelope';
import { forgetKey, loadKey, saveKey } from './keyStore';
import { provider } from './provider';

export type EncryptionStatus =
  /** Not checked yet (signed out, or before the first sync). */
  | 'unknown'
  /** The database has no public.user_keys yet (migration 0007 not applied). */
  | 'unavailable'
  /** The account's data isn't encrypted. */
  | 'off'
  /** The account is encrypted and this device needs the recovery code. */
  | 'locked'
  | 'unlocked';

let state: { userId: string | null; status: EncryptionStatus } = { userId: null, status: 'unknown' };
const listeners = new Set<() => void>();

function setStatus(userId: string, status: EncryptionStatus) {
  if (state.userId === userId && state.status === status) return;
  state = { userId, status };
  listeners.forEach((l) => l());
}

export function useEncryptionStatus(userId: string | undefined): EncryptionStatus {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  return userId && current.userId === userId ? current.status : 'unknown';
}

/** Key in memory while unlocked (the codec is built once). */
let active: { userId: string; keyId: string; codec: Codec } | null = null;

/** Accounts reset on this device and waiting for their new key: nothing syncs meanwhile. */
const awaitingNewKey = new Set<string>();

function client() {
  if (!supabase) throw new Error('Els comptes no estan configurats en aquesta versió.');
  return supabase;
}

type ServerKey = { key_id: string; wrapped_dek: string };

/** Missing table: PostgREST's schema cache (PGRST205) or Postgres itself (42P01). */
const isMissingTable = (e: { code?: string }) => e.code === 'PGRST205' || e.code === '42P01';

async function fetchServerKey(userId: string): Promise<ServerKey | null | 'unavailable'> {
  const { data, error } = await client()
    .from('user_keys')
    .select('key_id, wrapped_dek')
    .eq('owner_id', userId)
    .maybeSingle<ServerKey>();
  if (error) {
    if (isMissingTable(error)) return 'unavailable';
    throw error;
  }
  return data;
}

export type SyncKey =
  /** The account isn't encrypted: rows go in clear. */
  | { kind: 'plain' }
  | { kind: 'encrypted'; keyId: string; codec: Codec }
  /** Nothing may be synced: no key here, or the account's key is gone. */
  | { kind: 'blocked' };

/**
 * Decides how this sync round may talk to the account. Called at the start of every sync.
 * syncedKeyId: the key the local data was last synced with (SyncMeta.keyId). Once data has
 * been synced encrypted, it's never sent in clear again, even if the account's key vanishes.
 */
export async function keyForSync(userId: string, syncedKeyId: string | null): Promise<SyncKey> {
  if (awaitingNewKey.has(userId)) return { kind: 'blocked' };
  const server = await fetchServerKey(userId);
  if (server === 'unavailable' || server === null) {
    setStatus(userId, server === null ? 'off' : 'unavailable');
    active = null;
    return syncedKeyId === null ? { kind: 'plain' } : { kind: 'blocked' };
  }
  if (active?.userId === userId && active.keyId === server.key_id) {
    setStatus(userId, 'unlocked');
    return { kind: 'encrypted', keyId: active.keyId, codec: active.codec };
  }
  const local = await loadKey(userId);
  if (!local || local.keyId !== server.key_id) {
    // A key for an account that was reset since: useless now.
    if (local) await forgetKey(userId);
    active = null;
    setStatus(userId, 'locked');
    return { kind: 'blocked' };
  }
  const codec = await provider.codec(base64ToBytes(local.dek));
  active = { userId, keyId: local.keyId, codec };
  setStatus(userId, 'unlocked');
  return { kind: 'encrypted', keyId: local.keyId, codec };
}

async function keep(userId: string, keyId: string, dek: Uint8Array) {
  await saveKey(userId, { keyId, dek: bytesToBase64(dek) });
  active = { userId, keyId, codec: await provider.codec(dek) };
  setStatus(userId, 'unlocked');
}

/** A new code, shown to the user before anything is stored. commit() makes it effective. */
export type PendingCode = {
  code: string;
  commit(): Promise<'ok' | 'exists'>;
};

/**
 * First key for the account. commit() returns 'exists' if another device set one up
 * meanwhile (then this device needs that device's code).
 */
export function newAccountKey(userId: string): PendingCode {
  const dek = provider.randomBytes(DEK_BYTES);
  const keyId = Crypto.randomUUID();
  const code = newRecoveryCode(provider);
  return {
    code,
    async commit() {
      const wrapped = await wrapDek(provider, dek, code, userId, keyId);
      const { error } = await client().from('user_keys').insert({ key_id: keyId, wrapped_dek: wrapped });
      if (error?.code === '23505') {
        setStatus(userId, 'locked');
        return 'exists';
      }
      if (error) throw error;
      await keep(userId, keyId, dek);
      awaitingNewKey.delete(userId);
      return 'ok';
    },
  };
}

/** Unlocks this device with the recovery code. False when the code isn't the right one. */
export async function unlockWithCode(userId: string, code: string): Promise<boolean> {
  const server = await fetchServerKey(userId);
  if (server === 'unavailable' || server === null) throw new Error('Aquest compte no té cap clau de xifratge.');
  const dek = await unwrapDek(provider, server.wrapped_dek, code, userId, server.key_id);
  if (!dek) return false;
  await keep(userId, server.key_id, dek);
  return true;
}

/**
 * Replaces the recovery code (same data key, so nothing is re-encrypted). Needs this device
 * unlocked. The old code stops working once commit() succeeds.
 */
export async function newRecoveryCodeFor(userId: string): Promise<PendingCode> {
  const local = await loadKey(userId);
  if (!local || active?.userId !== userId || active.keyId !== local.keyId) {
    throw new Error('Aquest dispositiu no té la clau desbloquejada.');
  }
  const dek = base64ToBytes(local.dek);
  const code = newRecoveryCode(provider);
  return {
    code,
    async commit() {
      const wrapped = await wrapDek(provider, dek, code, userId, local.keyId);
      const { data, error } = await client()
        .from('user_keys')
        .update({ wrapped_dek: wrapped })
        .eq('owner_id', userId)
        .eq('key_id', local.keyId)
        .select('key_id');
      if (error) throw error;
      // No row: the account was reset from another device meanwhile.
      if (!data || data.length === 0) throw new Error('La clau del compte ha canviat. Torna-ho a provar.');
      return 'ok';
    },
  };
}

/** Synced tables in delete order (rows before the rows they reference). */
const DELETE_ORDER = ['expenses', 'movements', 'groups', 'contacts'] as const;

/**
 * Lost recovery code: deletes the account's synced data and its key, so a new key can be set
 * up. What devices still hold locally is pushed again with the new key (see adoptKey).
 */
export async function resetAccountKey(userId: string): Promise<void> {
  awaitingNewKey.add(userId);
  const db = client();
  for (const table of DELETE_ORDER) {
    const { error } = await db.from(table).delete().eq('owner_id', userId);
    if (error) throw error;
  }
  const { error } = await db.from('user_keys').delete().eq('owner_id', userId);
  if (error) throw error;
  await forgetKey(userId);
  active = null;
  setStatus(userId, 'off');
}

/** Signing out: this device keeps no key for the account. */
export async function forgetEncryptionKey(userId: string): Promise<void> {
  active = null;
  awaitingNewKey.delete(userId);
  state = { userId: null, status: 'unknown' };
  listeners.forEach((l) => l());
  await forgetKey(userId).catch(() => undefined);
}
