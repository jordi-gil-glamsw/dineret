/**
 * Domain model.
 *
 * Amounts are always integer cents (never floats) to avoid rounding errors.
 * Balances are never stored: they are derived from the list of movements.
 *
 * Sign convention for a contact's balance:
 *   > 0  → the contact owes me ("em deu")
 *   < 0  → I owe the contact ("li dec")
 */

import { t } from '../i18n/messages/domain.ts';

export type Id = string;

export type Contact = {
  id: Id;
  name: string;
  /**
   * Optional (older data has none). International number as digits with the country code and
   * no "+", e.g. "34612345678": ready for https://wa.me/<phone>. See domain/phone.ts.
   */
  phone?: string;
  createdAt: string; // ISO timestamp
};

export type PaymentMethod = 'bizum' | 'efectiu' | 'transferencia' | 'altres';

/**
 * Which money a debt or expense comes from: my own (personal) or the shared family card.
 * Stored only when it isn't personal (a missing value means personal), so older data stays valid.
 */
export type Wallet = 'personal' | 'familia';
/** What the screens show: one wallet or both together. */
export type WalletView = Wallet | 'all';

/** Getters: the text follows the app language at the moment it's read. */
export const WALLET_LABELS: Record<Wallet, string> = {
  get personal() {
    return t('walletPersonal');
  },
  get familia() {
    return t('walletFamily');
  },
};

type MovementBase = {
  id: Id;
  contactId: Id;
  amountCents: number; // always > 0; direction gives the sign
  concept: string;
  date: string; // ISO date (YYYY-MM-DD)
  note?: string;
  /** Receipt photo file name (e.g. '<uuid>.jpg'); stored on the device and in the account. */
  receipt?: string;
  createdAt: string; // ISO timestamp
  /**
   * Set on debts derived from a group expense (see domain/groups.ts). Those are computed,
   * never stored: edit or delete the expense instead.
   */
  expenseId?: Id;
  /** On a payment: it settles debts from this group's expenses (it still counts for the person). */
  groupId?: Id;
  /**
   * Set on debts derived from a recurring rule (see domain/recurring.ts). Those are computed,
   * never stored: edit the rule, or skip the single occurrence, instead.
   */
  ruleId?: Id;
  /** Missing = personal. */
  wallet?: Wallet;
};

/** A new debt. `owed` = the contact owes me; `owe` = I owe the contact. */
export type DebtMovement = MovementBase & {
  kind: 'debt';
  direction: 'owed' | 'owe';
  dueDate?: string; // ISO date
};

/** A (partial) settlement. `in` = the contact paid me; `out` = I paid the contact. */
export type PaymentMovement = MovementBase & {
  kind: 'payment';
  direction: 'in' | 'out';
  method: PaymentMethod;
};

export type Movement = DebtMovement | PaymentMovement;

/** A saved set of people who often share expenses (a group of friends, a trip). I'm always in it. */
export type Group = {
  id: Id;
  name: string;
  memberIds: Id[]; // contacts
  createdAt: string;
};

/**
 * A shared expense in a group, split in equal parts among the people who took part.
 * Only the debts involving me are tracked: if I paid, each participant owes me their part;
 * if someone else paid and I took part, I owe them my part.
 */
export type GroupExpense = {
  id: Id;
  groupId: Id;
  concept: string;
  amountCents: number; // total, > 0
  date: string; // ISO date
  /** Contact who paid; null = I paid. */
  paidBy: Id | null;
  /** Contacts who took part (excluding me). */
  participantIds: Id[];
  /** Whether I took part (had my share). */
  includesMe: boolean;
  /** How the total is shared: equal parts (default) or an exact amount per person. */
  split?: 'equal' | 'exact';
  /** With split 'exact': cents per person, keyed by contact id or 'me'. */
  shares?: Record<string, number>;
  note?: string;
  /** Missing = personal. The debts it creates belong to this wallet. */
  wallet?: Wallet;
  createdAt: string;
};

export type Frequency = 'weekly' | 'monthly' | 'yearly';

/**
 * A debt that repeats (rent, a shared subscription). Only the rule is stored and synced; its
 * occurrences are derived up to today (see domain/recurring.ts), so two offline devices can
 * never duplicate or resurrect one.
 */
export type RecurringRule = {
  id: Id;
  contactId: Id;
  direction: 'owed' | 'owe';
  amountCents: number; // > 0, per occurrence
  concept: string;
  note?: string;
  /** Missing = personal. The occurrences belong to this wallet. */
  wallet?: Wallet;
  frequency: Frequency;
  /** ISO date of the first occurrence; it sets the weekday / day of month / day of year. */
  startDate: string;
  /** ISO date of the last day that can have an occurrence (inclusive); missing = no end. */
  endDate?: string;
  /** ISO dates of occurrences removed one by one. */
  skipped: string[];
  createdAt: string;
};

/** Getters: the text follows the app language at the moment it's read. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  get bizum() {
    return t('methodBizum');
  },
  get efectiu() {
    return t('methodCash');
  },
  get transferencia() {
    return t('methodTransfer');
  },
  get altres() {
    return t('methodOther');
  },
};
