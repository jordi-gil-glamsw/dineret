import * as Crypto from 'expo-crypto';
import { useMemo, useSyncExternalStore } from 'react';
import { AppState as RNAppState } from 'react-native';

import { COLLECTIONS, mergeRecords, type BackupRecords, type RestoreSummary } from '@/domain/backup';
import { balancesByContact, totals } from '@/domain/balances';
import { todayISO } from '@/domain/dates';
import { expenseMovements } from '@/domain/groups';
import { ruleOccurrences } from '@/domain/recurring';
import type {
  Contact,
  DebtMovement,
  Group,
  GroupExpense,
  Id,
  Movement,
  PaymentMovement,
  RecurringRule,
  Wallet,
  WalletView,
} from '@/domain/types';
import { inWallet } from '@/domain/wallets';
import { getLocaleTag } from '@/i18n/core';
import { t } from '@/i18n/messages/store';
import { cleanupLocalReceipts, deleteLocalReceipt } from '@/features/receipts/receipts';
import {
  emptyRecords,
  emptySyncMeta,
  markChanged,
  markDeleted,
  normalizeSyncMeta,
  queueReceipts,
  type LocalData,
  type SyncMeta,
} from '@/sync/merge';
import type { SyncedSettings } from '@/sync/settings';

import { notify } from '@/lib/dialogs';

import { loadDoc, reloadIfChanged, saveDoc, watchDoc } from './persist';
import type { Doc } from './sqliteDoc';
import { buildSampleData } from './sample';

/**
 * Local-first app state: one document, kept in memory and persisted on the device
 * (native: SQLite rows, only the changed records are written; web: localStorage).
 * Components read it through the hooks below; writes go through the actions.
 * Every write also records what changed in `sync`, so src/sync can push it to the account.
 */

export type Settings = {
  /** Notify on due dates (also needs the system permission). */
  reminders: boolean;
  /** Split debts between personal money and the family card (shows the wallet switcher). */
  wallets: boolean;
  /** Wallet the screens show (only used while `wallets` is on). */
  walletView: WalletView;
  /** Light/dark theme: follow the system, or force one. Per device (only `wallets` is synced). */
  appearance: Appearance;
};

export type Appearance = 'system' | 'light' | 'dark';

export type AppState = {
  version: 1;
  onboarded: boolean;
  contacts: Contact[];
  /** Stored movements only; debts from group expenses are derived (see useMovements). */
  movements: Movement[];
  groups: Group[];
  expenses: GroupExpense[];
  /** Recurring debt rules; their occurrences are derived (see useMovements). */
  recurring: RecurringRule[];
  settings: Settings;
  sync: SyncMeta;
};

const initialState: AppState = {
  version: 1,
  onboarded: false,
  ...emptyRecords,
  settings: { reminders: true, wallets: false, walletView: 'all', appearance: 'system' },
  sync: emptySyncMeta,
};

let state: AppState | null = null;
let warnedSaveFailed = false;
const listeners = new Set<() => void>();

/**
 * Records keep their object when they don't change (persist.ts writes only the ones that did),
 * so the stored arrays are taken as they are.
 */
function parse(doc: Doc | null): AppState {
  if (!doc) return initialState;
  const parsed = doc as Partial<AppState>;
  return {
    ...initialState,
    ...parsed,
    settings: { ...initialState.settings, ...parsed.settings },
    sync: normalizeSyncMeta(parsed.sync),
  };
}

function getState(): AppState {
  if (state === null) state = parse(loadDoc());
  return state;
}

/**
 * Web: another tab may have written since this one last read. Adopts its version so that a
 * write here never overwrites the other tab's changes. True when the state changed.
 */
function refreshFromStorage(): boolean {
  if (state === null) return false;
  const doc = reloadIfChanged();
  if (doc === null) return false;
  state = parse(doc);
  return true;
}

// Keep this tab's screens up to date with what other tabs write.
watchDoc(() => {
  if (refreshFromStorage()) listeners.forEach((l) => l());
});

function setState(update: (s: AppState) => AppState): void {
  const refreshed = refreshFromStorage();
  const current = getState();
  const next = update(current);
  if (next === current) {
    if (refreshed) listeners.forEach((l) => l());
    return;
  }
  state = next;
  if (!saveDoc(next as unknown as Doc) && !warnedSaveFailed) {
    warnedSaveFailed = true;
    notify(
      t('saveFailedTitle'),
      t('saveFailedBody'),
    );
  }
  listeners.forEach((l) => l());
}

/**
 * Recurring debts appear with the date (see allMovements): when the app comes back to the
 * foreground on a new day, the screens read the state again so today's occurrences show up.
 */
let lastDay = todayISO();
RNAppState.addEventListener('change', (next) => {
  if (next !== 'active') return;
  const day = todayISO();
  if (day === lastDay) return;
  lastDay = day;
  listeners.forEach((l) => l());
});

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Selectors MUST return a stable reference (a field of the state), never a new object. */
function useSelect<T>(selector: (s: AppState) => T): T {
  const get = () => selector(getState());
  return useSyncExternalStore(subscribe, get, get);
}

/** Random UUID v4 (cryptographically secure): it's also the row's primary key in the account. */
export function newId(): Id {
  return Crypto.randomUUID();
}

// ─── Read hooks ────────────────────────────────────────────────────────────────

/**
 * Stored movements plus the debts derived from group expenses and recurring rules, as one list.
 * Cached on its inputs so selectors get a stable reference. The occurrences of a rule depend
 * on the date too: the cache is keyed on today's date, so a new day brings its occurrences
 * (on the next read, e.g. the next state change or screen render).
 */
let derived: {
  contacts: Contact[];
  movements: Movement[];
  expenses: GroupExpense[];
  recurring: RecurringRule[];
  today: string;
  all: Movement[];
} | null = null;
function allMovements(s: AppState): Movement[] {
  const today = todayISO();
  if (
    derived &&
    derived.contacts === s.contacts &&
    derived.movements === s.movements &&
    derived.expenses === s.expenses &&
    derived.recurring === s.recurring &&
    derived.today === today
  ) {
    return derived.all;
  }
  const ids = new Set(s.contacts.map((c) => c.id));
  // A movement whose person is gone (deleted on another device while this one was offline)
  // counts for nobody: keep it out of lists and totals until the sync removes it.
  const stored = s.movements.every((m) => ids.has(m.contactId)) ? s.movements : s.movements.filter((m) => ids.has(m.contactId));
  const fromExpenses = s.expenses.flatMap((e) => expenseMovements(e, (id) => ids.has(id)));
  // Same for a rule whose person is gone: no occurrences.
  const fromRules = s.recurring.flatMap((r) => (ids.has(r.contactId) ? ruleOccurrences(r, today) : []));
  const derivedOnes = fromRules.length === 0 ? fromExpenses : [...fromExpenses, ...fromRules];
  const all = derivedOnes.length === 0 ? stored : [...stored, ...derivedOnes];
  derived = { contacts: s.contacts, movements: s.movements, expenses: s.expenses, recurring: s.recurring, today, all };
  return all;
}

/** Wallet the screens show: the chosen one, or both while wallets are off. */
function viewOf(s: AppState): WalletView {
  return s.settings.wallets ? s.settings.walletView : 'all';
}

/** Keeps `list` (same reference) when nothing is filtered out, so selectors stay stable. */
function cachedFilter<T extends { wallet?: Wallet }>() {
  let cache: { list: readonly T[]; view: WalletView; out: T[] } | null = null;
  return (list: T[], view: WalletView): T[] => {
    if (cache && cache.list === list && cache.view === view) return cache.out;
    const out = view === 'all' ? list : list.filter((x) => inWallet(view, x));
    cache = { list, view, out };
    return out;
  };
}
const movementsInView = cachedFilter<Movement>();
const expensesInView = cachedFilter<GroupExpense>();

export const useContacts = () => useSelect((s) => s.contacts);
/**
 * Movements of the wallet being viewed, including the debts derived from group expenses
 * (they carry expenseId). Use useAllMovements for lookups by id and wallet-specific forms.
 */
export const useMovements = () => useSelect((s) => movementsInView(allMovements(s), viewOf(s)));
/** Every movement of every wallet. */
export const useAllMovements = () => useSelect(allMovements);
export const useGroups = () => useSelect((s) => s.groups);
/** Group expenses of the wallet being viewed. */
export const useExpenses = () => useSelect((s) => expensesInView(s.expenses, viewOf(s)));
/** Every group expense of every wallet. */
export const useAllExpenses = () => useSelect((s) => s.expenses);
/** Every recurring rule (any wallet, active or stopped). */
export const useRecurringRules = () => useSelect((s) => s.recurring);
export const useWalletView = () => useSelect(viewOf);
export const useSettings = () => useSelect((s) => s.settings);
export const useOnboarded = () => useSelect((s) => s.onboarded);
export const useSyncMeta = () => useSelect((s) => s.sync);

export function useContact(id: Id | undefined): Contact | undefined {
  const contacts = useContacts();
  return useMemo(() => contacts.find((c) => c.id === id), [contacts, id]);
}

export function useGroup(id: Id | undefined): Group | undefined {
  const groups = useGroups();
  return useMemo(() => groups.find((g) => g.id === id), [groups, id]);
}

export function useRecurringRule(id: Id | undefined): RecurringRule | undefined {
  const rules = useRecurringRules();
  return useMemo(() => rules.find((r) => r.id === id), [rules, id]);
}

export function useExpense(id: Id | undefined): GroupExpense | undefined {
  const expenses = useAllExpenses();
  return useMemo(() => expenses.find((e) => e.id === id), [expenses, id]);
}

/** Any movement by id, whatever wallet is being viewed. */
export function useMovement(id: Id | undefined): Movement | undefined {
  const movements = useAllMovements();
  return useMemo(() => movements.find((m) => m.id === id), [movements, id]);
}

export function useBalances(): Map<Id, number> {
  const movements = useMovements();
  return useMemo(() => balancesByContact(movements), [movements]);
}

export function useTotals() {
  const balances = useBalances();
  return useMemo(() => totals(balances), [balances]);
}

/** Contacts with their balance, sorted by largest outstanding amount first. */
export function useContactsWithBalance() {
  const contacts = useContacts();
  const balances = useBalances();
  return useMemo(
    () =>
      contacts
        .map((c) => ({ ...c, balance: balances.get(c.id) ?? 0 }))
        .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name, getLocaleTag())),
    [contacts, balances],
  );
}

// ─── Actions ───────────────────────────────────────────────────────────────────

const receiptsOf = (ms: readonly Movement[]) => ms.flatMap((m) => (m.receipt ? [m.receipt] : []));

/** Deletes the device copies of photos that are no longer used (the account copy is queued for removal). */
function forgetLocalReceipts(names: string[]): void {
  for (const name of names) {
    try {
      deleteLocalReceipt(name);
    } catch {
      // best effort: a leftover file is cleaned up after the next sync
    }
  }
}

/**
 * Returns the existing contact when the name matches (case-insensitive), otherwise creates it.
 * `phone` (already normalized, see domain/phone.ts) is also set on an existing contact that has none.
 */
export function addContact(name: string, phone?: string): Contact {
  const trimmed = name.trim();
  const existing = getState().contacts.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  if (existing) {
    if (!phone || existing.phone) return existing;
    setContactPhone(existing.id, phone);
    return { ...existing, phone };
  }
  const contact: Contact = { id: newId(), name: trimmed, ...(phone ? { phone } : {}), createdAt: new Date().toISOString() };
  setState((s) => ({
    ...s,
    contacts: [...s.contacts, contact],
    sync: markChanged(s.sync, 'contacts', [contact.id]),
  }));
  return contact;
}

/** Renames a contact. Fails if another contact already has that name (case-insensitive). */
export function renameContact(id: Id, name: string): 'ok' | 'duplicate' | 'empty' {
  const trimmed = name.trim();
  if (!trimmed) return 'empty';
  const s = getState();
  if (s.contacts.some((c) => c.id !== id && c.name.toLowerCase() === trimmed.toLowerCase())) return 'duplicate';
  setState((st) => ({
    ...st,
    contacts: st.contacts.map((c) => (c.id === id ? { ...c, name: trimmed } : c)),
    sync: markChanged(st.sync, 'contacts', [id]),
  }));
  return 'ok';
}

/** Sets (normalized, see domain/phone.ts) or removes (undefined) a contact's phone number. */
export function setContactPhone(id: Id, phone: string | undefined): void {
  setState((s) => {
    const current = s.contacts.find((c) => c.id === id);
    if (!current || current.phone === phone) return s;
    return {
      ...s,
      contacts: s.contacts.map((c) => {
        if (c.id !== id) return c;
        if (phone) return { ...c, phone };
        const next = { ...c };
        delete next.phone;
        return next;
      }),
      sync: markChanged(s.sync, 'contacts', [id]),
    };
  });
}

export function deleteContact(id: Id): void {
  const photos = receiptsOf(getState().movements.filter((m) => m.contactId === id));
  setState((s) => {
    const removed = s.movements.filter((m) => m.contactId === id);
    const rules = s.recurring.filter((r) => r.contactId === id).map((r) => r.id);
    let sync = markDeleted(s.sync, 'movements', removed.map((m) => m.id));
    sync = markDeleted(markDeleted(sync, 'recurring', rules), 'contacts', [id]);
    // Their parts of group expenses stop counting (derived debts skip missing people);
    // the other people's parts stay as they were.
    const groupsWithThem = s.groups.filter((g) => g.memberIds.includes(id)).map((g) => g.id);
    return {
      ...s,
      contacts: s.contacts.filter((c) => c.id !== id),
      movements: s.movements.filter((m) => m.contactId !== id),
      recurring: rules.length === 0 ? s.recurring : s.recurring.filter((r) => r.contactId !== id),
      groups: s.groups.map((g) => (g.memberIds.includes(id) ? { ...g, memberIds: g.memberIds.filter((m) => m !== id) } : g)),
      sync: markChanged(queueReceipts(sync, [], receiptsOf(removed)), 'groups', groupsWithThem),
    };
  });
  forgetLocalReceipts(photos);
}

type NewMovement =
  | Omit<DebtMovement, 'id' | 'createdAt'>
  | Omit<PaymentMovement, 'id' | 'createdAt'>;

export function addMovement(input: NewMovement): Movement {
  const movement = { ...input, id: newId(), createdAt: new Date().toISOString() } as Movement;
  setState((s) => ({
    ...s,
    movements: [...s.movements, movement],
    sync: queueReceipts(markChanged(s.sync, 'movements', [movement.id]), [movement.receipt], []),
  }));
  return movement;
}

/** Replaces a movement (same id) with its edited version, including a new or removed photo. */
export function updateMovement(movement: Movement): void {
  const previous = getState().movements.find((m) => m.id === movement.id);
  if (!previous) return;
  const photoChanged = previous.receipt !== movement.receipt;
  setState((s) => ({
    ...s,
    movements: s.movements.map((m) => (m.id === movement.id ? movement : m)),
    sync: photoChanged
      ? queueReceipts(markChanged(s.sync, 'movements', [movement.id]), [movement.receipt], [previous.receipt])
      : markChanged(s.sync, 'movements', [movement.id]),
  }));
  if (photoChanged && previous.receipt) forgetLocalReceipts([previous.receipt]);
}

export function deleteMovement(id: Id): void {
  // Debts derived from a group expense aren't stored: delete the expense instead.
  if (!getState().movements.some((m) => m.id === id)) return;
  const photos = receiptsOf(getState().movements.filter((m) => m.id === id));
  setState((s) => ({
    ...s,
    movements: s.movements.filter((m) => m.id !== id),
    sync: queueReceipts(markDeleted(s.sync, 'movements', [id]), [], photos),
  }));
  forgetLocalReceipts(photos);
}

// ─── Recurring debts ───────────────────────────────────────────────────────────

export type NewRule = Omit<RecurringRule, 'id' | 'createdAt' | 'skipped'>;

export function addRule(input: NewRule): RecurringRule {
  const rule: RecurringRule = { ...input, skipped: [], id: newId(), createdAt: new Date().toISOString() };
  setState((s) => ({ ...s, recurring: [...s.recurring, rule], sync: markChanged(s.sync, 'recurring', [rule.id]) }));
  return rule;
}

/** Replaces a rule (same id). Every occurrence follows it, the past ones too. */
export function updateRule(rule: RecurringRule): void {
  setState((s) =>
    s.recurring.some((r) => r.id === rule.id)
      ? {
          ...s,
          recurring: s.recurring.map((r) => (r.id === rule.id ? rule : r)),
          sync: markChanged(s.sync, 'recurring', [rule.id]),
        }
      : s,
  );
}

function patchRule(id: Id, patch: (r: RecurringRule) => RecurringRule): void {
  setState((s) => {
    const current = s.recurring.find((r) => r.id === id);
    if (!current) return s;
    const next = patch(current);
    if (next === current) return s;
    return {
      ...s,
      recurring: s.recurring.map((r) => (r.id === id ? next : r)),
      sync: markChanged(s.sync, 'recurring', [id]),
    };
  });
}

/** No more occurrences after today; the ones so far stay. */
export function stopRule(id: Id): void {
  const today = todayISO();
  patchRule(id, (r) => (r.endDate !== undefined && r.endDate <= today ? r : { ...r, endDate: today }));
}

/** Removes a single occurrence (the one on `date`); the rule goes on. */
export function skipOccurrence(ruleId: Id, date: string): void {
  patchRule(ruleId, (r) => (r.skipped.includes(date) ? r : { ...r, skipped: [...r.skipped, date].sort() }));
}

/** Deletes the rule and so every occurrence it created. */
export function deleteRule(id: Id): void {
  setState((s) =>
    s.recurring.some((r) => r.id === id)
      ? { ...s, recurring: s.recurring.filter((r) => r.id !== id), sync: markDeleted(s.sync, 'recurring', [id]) }
      : s,
  );
}

// ─── Groups ────────────────────────────────────────────────────────────────────

export function addGroup(name: string, memberIds: Id[]): Group {
  const group: Group = { id: newId(), name: name.trim(), memberIds, createdAt: new Date().toISOString() };
  setState((s) => ({ ...s, groups: [...s.groups, group], sync: markChanged(s.sync, 'groups', [group.id]) }));
  return group;
}

export function updateGroup(id: Id, patch: Pick<Group, 'name' | 'memberIds'>): void {
  setState((s) => ({
    ...s,
    groups: s.groups.map((g) => (g.id === id ? { ...g, name: patch.name.trim(), memberIds: patch.memberIds } : g)),
    sync: markChanged(s.sync, 'groups', [id]),
  }));
}

/** Deletes the group and its expenses (and so the debts they created). */
export function deleteGroup(id: Id): void {
  setState((s) => {
    const expenseIds = s.expenses.filter((e) => e.groupId === id).map((e) => e.id);
    return {
      ...s,
      groups: s.groups.filter((g) => g.id !== id),
      expenses: s.expenses.filter((e) => e.groupId !== id),
      sync: markDeleted(markDeleted(s.sync, 'expenses', expenseIds), 'groups', [id]),
    };
  });
}

export type NewExpense = Omit<GroupExpense, 'id' | 'createdAt'>;

export function addExpense(input: NewExpense): GroupExpense {
  const expense: GroupExpense = { ...input, id: newId(), createdAt: new Date().toISOString() };
  setState((s) => ({ ...s, expenses: [...s.expenses, expense], sync: markChanged(s.sync, 'expenses', [expense.id]) }));
  return expense;
}

export function updateExpense(expense: GroupExpense): void {
  setState((s) => ({
    ...s,
    expenses: s.expenses.map((e) => (e.id === expense.id ? expense : e)),
    sync: markChanged(s.sync, 'expenses', [expense.id]),
  }));
}

export function deleteExpense(id: Id): void {
  setState((s) => ({
    ...s,
    expenses: s.expenses.filter((e) => e.id !== id),
    sync: markDeleted(s.sync, 'expenses', [id]),
  }));
}

export function updateSettings(patch: Partial<Settings>): void {
  setState((s) => {
    const settings = { ...s.settings, ...patch };
    // `wallets` follows the account (sync/settings.ts): push it on the next sync.
    const synced = settings.wallets !== s.settings.wallets;
    return { ...s, settings, sync: synced ? { ...s.sync, settingsPending: true } : s.sync };
  });
}

/** The settings that follow the account, and whether they changed here since the last push. */
export function readSyncedSettings(): { settings: SyncedSettings; pending: boolean } {
  const { settings, sync } = getState();
  return { settings: { wallets: settings.wallets }, pending: sync.settingsPending };
}

/** Takes the account's settings, unless a local change is waiting to be pushed. */
export function adoptSyncedSettings(userId: string, remote: SyncedSettings): void {
  setState((s) =>
    s.sync.userId !== userId || s.sync.settingsPending || s.settings.wallets === remote.wallets
      ? s
      : { ...s, settings: { ...s.settings, wallets: remote.wallets } },
  );
}

/** `pushed` reached the account: nothing left to push, unless it changed again meanwhile. */
export function markSettingsPushed(userId: string, pushed: SyncedSettings): void {
  setState((s) =>
    s.sync.userId !== userId || !s.sync.settingsPending || s.settings.wallets !== pushed.wallets
      ? s
      : { ...s, sync: { ...s.sync, settingsPending: false } },
  );
}

export function completeOnboarding(): void {
  setState((s) => (s.onboarded ? s : { ...s, onboarded: true }));
}

/** Marks every current record as deleted, so the deletion also reaches the account. */
function tombstoneAll(s: AppState): SyncMeta {
  let sync = queueReceipts(s.sync, [], receiptsOf(s.movements));
  sync = markDeleted(sync, 'expenses', s.expenses.map((e) => e.id));
  sync = markDeleted(sync, 'movements', s.movements.map((m) => m.id));
  sync = markDeleted(sync, 'recurring', s.recurring.map((r) => r.id));
  sync = markDeleted(sync, 'groups', s.groups.map((g) => g.id));
  return markDeleted(sync, 'contacts', s.contacts.map((c) => c.id));
}

export function loadSampleData(): void {
  const photos = receiptsOf(getState().movements);
  const sample = buildSampleData(newId);
  setState((s) => {
    const cleared = tombstoneAll(s);
    let sync = markChanged(cleared, 'contacts', sample.contacts.map((c) => c.id));
    sync = markChanged(sync, 'groups', sample.groups.map((g) => g.id));
    sync = markChanged(sync, 'movements', sample.movements.map((m) => m.id));
    sync = markChanged(sync, 'expenses', sample.expenses.map((e) => e.id));
    sync = markChanged(sync, 'recurring', sample.recurring.map((r) => r.id));
    return { ...s, ...sample, sync };
  });
  forgetLocalReceipts(photos);
}

export function eraseAllData(): void {
  const photos = receiptsOf(getState().movements);
  setState((s) => ({ ...s, ...emptyRecords, sync: tombstoneAll(s) }));
  forgetLocalReceipts(photos);
}

/**
 * Adds or replaces records by id (a restored backup, an imported CSV) in one state update.
 * Existing ids are replaced, new ones added, nothing is deleted; records equal to what's
 * already there are left alone, so importing the same thing twice changes nothing.
 * Everything added or replaced is marked for sync (and no longer as deleted, if it was).
 * Receipt photo names are kept as they are; their files aren't part of a backup.
 */
export function importRecords(incoming: Partial<BackupRecords>): RestoreSummary {
  let summary: RestoreSummary | null = null;
  setState((s) => {
    const merged = mergeRecords(s, incoming);
    summary = merged.summary;
    if (COLLECTIONS.every((c) => merged.changed[c].length === 0)) return s;
    let sync = s.sync;
    for (const c of COLLECTIONS) {
      const ids = merged.changed[c];
      if (ids.length === 0) continue;
      const revived = new Set(ids);
      sync = markChanged(sync, c, ids);
      if (sync.deleted[c].some((id) => revived.has(id))) {
        sync = { ...sync, deleted: { ...sync.deleted, [c]: sync.deleted[c].filter((id) => !revived.has(id)) } };
      }
    }
    return { ...s, ...merged.records, sync };
  });
  return summary!;
}

/** Snapshot for non-React code (export, share). */
export function readState(): AppState {
  return getState();
}

/** Like useMovements, for non-React code: stored movements plus derived debts (expenses, recurring rules). */
export function readAllMovements(): Movement[] {
  return allMovements(getState());
}

// ─── Sync plumbing (used by src/sync only) ────────────────────────────────────

export function readLocalData(): LocalData {
  const { contacts, groups, movements, expenses, recurring, sync } = getState();
  return { contacts, groups, movements, expenses, recurring, sync };
}

/** Applies a sync step to the latest state (the user may have edited meanwhile). */
export function updateLocalData(update: (d: LocalData) => LocalData): void {
  setState((s) => {
    const { contacts, groups, movements, expenses, recurring, sync } = s;
    const next = update({ contacts, groups, movements, expenses, recurring, sync });
    const changed = (Object.keys(next) as (keyof LocalData)[]).some((k) => next[k] !== s[k]);
    return changed ? { ...s, ...next } : s;
  });
}

/** After signing out: removes the account's data from this device (it stays in the cloud). */
export function clearAccountData(): void {
  setState((s) => ({ ...s, ...emptyRecords, sync: emptySyncMeta }));
  try {
    cleanupLocalReceipts(new Set());
  } catch {
    // best effort
  }
}
