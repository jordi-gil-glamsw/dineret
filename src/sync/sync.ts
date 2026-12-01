import { useSyncExternalStore } from 'react';

import { supabase } from '@/lib/supabase';
import { features } from '@/config/features';
import { t } from '@/i18n/messages/sync';
import { keyForSync } from '@/crypto/encryption';
import type { Codec } from '@/crypto/envelope';
import { clearedColumns, openRow, sealRow } from '@/crypto/rows';
import { cleanupLocalReceipts } from '@/features/receipts/receipts';
import { adoptSyncedSettings, markSettingsPushed, readLocalData, readSyncedSettings, updateLocalData } from '@/store/store';

import {
  adoptKey,
  adoptUser,
  applyRemote,
  clearPushed,
  collectPush,
  contactToRow,
  dropMissingReceipts,
  expenseToRow,
  groupToRow,
  markPlainRows,
  movementToRow,
  otherAccountData,
  recurringToRow,
  TABLES,
  type LocalData,
  type RemoteRows,
  type Table,
} from './merge';
import { removeReceipts, uploadReceipts } from './receiptStorage';
import { planSettingsSync, rowToSettings, settingsToRow, type SettingsRow } from './settings';

/**
 * Network side of the sync (see merge.ts for the rules).
 * Order matters: rows are pushed after the rows they reference (see TABLES), and deleted
 * in the reverse order.
 */

const PAGE = 1000;
const CHUNK = 500;
/** Re-read a small window before the cursor: rows committed late can carry an older updated_at. */
const OVERLAP_MS = 60_000;

export type SyncStatus = { state: 'idle' | 'syncing' | 'error'; error?: string };

let status: SyncStatus = { state: 'idle' };
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((l) => l());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

function chunks<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
}

type Row = { id: string } & Record<string, unknown>;

/** How this round reads and writes rows: in clear, or encrypted with the account's key. */
type Channel = { userId: string; codec: Codec | null; withReceipt: boolean };

/**
 * A pushed record exists on this device, so it's alive in the account too: `deleted_at` is
 * cleared. Otherwise a record deleted earlier (e.g. "erase all data", then a backup restored)
 * would stay deleted on the server, and the next pull would remove it from the device again.
 */
async function upsert(ch: Channel, table: Table, rows: object[]) {
  if (!supabase) return;
  for (const part of chunks((rows as Row[]).map((r) => ({ ...r, deleted_at: null })))) {
    const { codec } = ch;
    const sent = codec ? await Promise.all(part.map((r) => sealRow(codec, table, r, ch.userId))) : part;
    const { error } = await supabase.from(table).upsert(sent);
    if (error) throw error;
  }
}

/** Rows changed since the cursor, decrypted. `plain`: ids still stored in clear. */
async function pull(ch: Channel, table: Table, cursor: string | null): Promise<{ rows: unknown[]; plain: string[] }> {
  if (!supabase) return { rows: [], plain: [] };
  const since = cursor ? new Date(Date.parse(cursor) - OVERLAP_MS).toISOString() : null;
  const raw: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select('*').order('updated_at').order('id').range(from, from + PAGE - 1);
    if (since) query = query.gt('updated_at', since);
    const { data, error } = await query;
    if (error) throw error;
    raw.push(...(data as Row[]));
    if (data.length < PAGE) break;
  }
  // A row that can't be read stops the sync here, before the cursor moves past it.
  const opened = await Promise.all(raw.map((r) => openRow(ch.codec, table, r, ch.userId)));
  return { rows: opened.map((o) => o.row), plain: opened.filter((o) => o.plain).map((o) => o.row.id) };
}

async function softDelete(ch: Channel, table: Table, ids: string[]) {
  if (!supabase) return;
  const deletedAt = new Date().toISOString();
  // Encrypted account: also wipe whatever the row still held (in clear or not).
  const wipe = ch.codec ? { ...clearedColumns(table, { withReceipt: ch.withReceipt }), payload: null } : {};
  for (const part of chunks(ids)) {
    const { error } = await supabase.from(table).update({ deleted_at: deletedAt, ...wipe }).in('id', part);
    if (error) throw error;
  }
}

/** PostgREST / Postgres error for a table that doesn't exist (migration not applied yet). */
function isMissingTable(error: { code?: string }): boolean {
  return error.code === 'PGRST205' || error.code === '42P01';
}

/** The settings that follow the account (see settings.ts): one row, read and written every round. */
async function syncSettings(ch: Channel): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase.from('user_settings').select('owner_id, wallets, payload').maybeSingle();
  if (error) {
    // Before 0010_user_settings.sql is applied the records still sync; the settings just stay local.
    if (isMissingTable(error)) return;
    throw error;
  }
  const remote = data ? await rowToSettings(ch.codec, data as SettingsRow, ch.userId) : null;
  const local = readSyncedSettings();
  const plan = planSettingsSync(local.settings, local.pending, remote?.settings ?? null, {
    remoteNeedsSealing: Boolean(ch.codec && remote?.plain),
  });
  if (plan.adopt) adoptSyncedSettings(ch.userId, plan.adopt);
  if (plan.push) {
    const { error: pushError } = await supabase.from('user_settings').upsert(await settingsToRow(ch.codec, plan.push, ch.userId));
    if (pushError) throw pushError;
    markSettingsPushed(ch.userId, plan.push);
  }
}

/** Account whose sync may replace the data another account left on this device. */
let switchConfirmedFor: string | null = null;

/** The user agreed to drop the other account's data from this device in favour of `userId`. */
export function confirmAccountSwitch(userId: string): void {
  switchConfirmedFor = userId;
}

async function syncOnce(): Promise<void> {
  if (!supabase) return;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return;

  const userId = session.user.id;
  // Never drop another account's data without the user's consent (see SyncManager).
  if (otherAccountData(readLocalData(), userId) && switchConfirmedFor !== userId) return;
  updateLocalData((d) => adoptUser(d, userId));
  // If the user signs out mid-sync, the local data is cleared: never write results back then.
  const forThisUser = (step: (d: LocalData) => LocalData) =>
    updateLocalData((d) => (d.sync.userId === userId ? step(d) : d));

  // 0. Encryption: nothing leaves the device in clear once the account is encrypted.
  const key = await keyForSync(userId, readLocalData().sync.keyId);
  if (key.kind === 'blocked') return; // locked: Ajustos asks for the recovery code
  if (key.kind === 'encrypted') forThisUser((d) => adoptKey(d, key.keyId));
  const withReceipt = features.receiptPhotos;
  const ch: Channel = { userId, codec: key.kind === 'encrypted' ? key.codec : null, withReceipt };

  // 1. Push
  let batch = collectPush(readLocalData());
  // Photos first, so other devices never see a movement whose photo isn't there yet.
  const missing = await uploadReceipts(userId, batch.receipts.upload);
  if (missing.length > 0) {
    // Lost before reaching the account: push the movements without them.
    forThisUser((d) => dropMissingReceipts(d, missing));
    batch = { ...batch, movements: collectPush(readLocalData()).movements };
  }
  await upsert(ch, 'contacts', batch.contacts.map(contactToRow));
  await upsert(ch, 'recurring', batch.recurring.map(recurringToRow));
  await upsert(ch, 'groups', batch.groups.map(groupToRow));
  await upsert(ch, 'movements', batch.movements.map((m) => movementToRow(m, { withReceipt })));
  await upsert(ch, 'expenses', batch.expenses.map(expenseToRow));
  for (const table of [...TABLES].reverse()) await softDelete(ch, table, batch.deleted[table]);
  await removeReceipts(userId, batch.receipts.remove);
  forThisUser((d) => clearPushed(d, batch));

  // 2. Pull
  const { cursor } = readLocalData().sync;
  const pulled = await Promise.all(TABLES.map((t) => pull(ch, t, cursor[t])));
  const rows = Object.fromEntries(TABLES.map((t, i) => [t, pulled[i].rows])) as unknown as RemoteRows;
  const plain = Object.fromEntries(TABLES.map((t, i) => [t, pulled[i].plain]));
  forThisUser((d) => {
    let merged = applyRemote(d, rows);
    // Rows still in clear on an encrypted account get pushed again, encrypted (next round).
    if (ch.codec) merged = markPlainRows(merged, plain);
    return { ...merged, sync: { ...merged.sync, lastSyncedAt: new Date().toISOString() } };
  });

  // 3. Settings that follow the account
  await syncSettings(ch);
  cleanupReceipts();
}

/** Deletes local photo files that no movement (or pending upload) uses any more. */
export function cleanupReceipts(): void {
  const { movements, sync } = readLocalData();
  const keep = new Set([...movements.flatMap((m) => (m.receipt ? [m.receipt] : [])), ...sync.receipts.upload]);
  try {
    cleanupLocalReceipts(keep);
  } catch {
    // best effort
  }
}

let running: Promise<void> | null = null;
let again = false;

/** Runs a sync now; if one is already running, another round follows it. Never throws. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    setStatus({ state: 'syncing' });
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
      setStatus({ state: 'idle' });
    } catch (e) {
      setStatus({ state: 'error', error: e instanceof Error ? e.message : String(e) });
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Like syncNow, but rejects when the round failed (for flows that need the data up to date). */
export async function syncOrThrow(): Promise<void> {
  await syncNow();
  if (status.state === 'error') throw new Error(status.error ?? t('syncFailed'));
}
