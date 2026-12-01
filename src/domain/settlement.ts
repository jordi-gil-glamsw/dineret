/**
 * Cross settlement inside a group: people who owe me pay the people I owe directly, so
 * fewer transfers are needed. Only my debts are tracked, so a direct transfer A → B is
 * recorded as two ordinary payments linked to the group (A paid me, I paid B): my balance
 * with each of them ends up right and the data model doesn't change.
 * Pure functions (no React, no storage) so they can be unit tested.
 */
import { formatMoney } from './money.ts';
import { ME } from './groups.ts';
import type { Id, PaymentMethod, PaymentMovement, Wallet } from './types.ts';
import { walletField } from './wallets.ts';
import { t } from '../i18n/messages/domain.ts';

/** A contact id, or ME. */
export type Party = Id | typeof ME;

/** One payment of the plan: `from` gives `amountCents` to `to`. Never ME → ME. */
export type Transfer = { from: Party; to: Party; amountCents: number };

type Pending = { id: Id; left: number };

/** Largest amount first; ties by id (plain code-unit order, the same on every device). */
function byLargest(a: Pending, b: Pending): number {
  return b.left - a.left || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function largest(list: Pending[]): Pending | undefined {
  let best: Pending | undefined;
  for (const p of list) if (p.left > 0 && (!best || byLargest(p, best) < 0)) best = p;
  return best;
}

/**
 * The transfers that settle a group, given what's pending with each person
 * (integer cents, positive = they owe me; see groupBalances).
 *
 * Greedy: the largest debtor pays the largest of my creditors the smaller of the two amounts,
 * and so on until one side runs out. Then whoever still owes pays me, and I pay whoever I
 * still owe. Each transfer clears at least one person, so there are at most n − 1 (n = the
 * people with something pending, plus me). Deterministic: same input, same plan.
 */
export function settlementPlan(balances: ReadonlyMap<Id, number> | Iterable<readonly [Id, number]>): Transfer[] {
  const debtors: Pending[] = [];
  const creditors: Pending[] = [];
  for (const [id, cents] of balances) {
    if (id === ME || !Number.isFinite(cents)) continue;
    if (cents > 0) debtors.push({ id, left: cents });
    else if (cents < 0) creditors.push({ id, left: -cents });
  }

  const plan: Transfer[] = [];
  for (;;) {
    const d = largest(debtors);
    const c = largest(creditors);
    if (!d || !c) break;
    const amountCents = Math.min(d.left, c.left);
    plan.push({ from: d.id, to: c.id, amountCents });
    d.left -= amountCents;
    c.left -= amountCents;
  }
  for (const d of debtors.filter((p) => p.left > 0).sort(byLargest)) plan.push({ from: d.id, to: ME, amountCents: d.left });
  for (const c of creditors.filter((p) => p.left > 0).sort(byLargest)) plan.push({ from: ME, to: c.id, amountCents: c.left });
  return plan;
}

/** Whether a plan can save transfers: someone owes me and I owe someone in the same group. */
export function canCrossSettle(balances: ReadonlyMap<Id, number>): boolean {
  let owed = false;
  let owe = false;
  for (const v of balances.values()) {
    if (v > 0) owed = true;
    else if (v < 0) owe = true;
  }
  return owed && owe;
}

/** A transfer between two other people (not involving me). */
export function isDirect(tr: Transfer): boolean {
  return tr.from !== ME && tr.to !== ME;
}

export type TransferPaymentOptions = {
  groupId: Id;
  method: PaymentMethod;
  date: string;
  concept: string;
  /** Omitted while wallets are off (same as the payment sheet). */
  wallet?: Wallet;
};

/**
 * The payments that record a transfer, ready for the store. A direct transfer A → B becomes
 * two payments with the same concept, date, method and wallet: A paid me (in) and I paid B
 * (out). They cancel out in my overall net, and each person's group balance drops by the amount.
 */
export function transferPayments(tr: Transfer, o: TransferPaymentOptions): Omit<PaymentMovement, 'id' | 'createdAt'>[] {
  const payment = (contactId: Id, direction: 'in' | 'out'): Omit<PaymentMovement, 'id' | 'createdAt'> => ({
    kind: 'payment',
    direction,
    contactId,
    amountCents: tr.amountCents,
    method: o.method,
    concept: o.concept,
    groupId: o.groupId,
    date: o.date,
    ...(o.wallet ? walletField(o.wallet) : {}),
  });
  if (!(tr.amountCents > 0) || (tr.from === ME && tr.to === ME)) return [];
  const out: Omit<PaymentMovement, 'id' | 'createdAt'>[] = [];
  if (tr.from !== ME) out.push(payment(tr.from, 'in'));
  if (tr.to !== ME) out.push(payment(tr.to, 'out'));
  return out;
}

const first = (name: string) => name.split(' ')[0];

/**
 * Concept of the payments that record a transfer. Both halves of a direct transfer share it
 * ("Liquidació · Viatge (Laia → Pau)"), which is what ties them together in the history.
 */
export function transferConcept(groupName: string, tr: Transfer, nameOf: (id: Id) => string | undefined): string {
  if (!isDirect(tr)) return t('settlementConcept', { group: groupName });
  return t('settlementConceptDirect', {
    group: groupName,
    from: first(nameOf(tr.from) ?? '—'),
    to: first(nameOf(tr.to) ?? '—'),
  });
}

/** One line of the plan, written from my side ("Laia pays Pau 20 €", "I pay Anna 5 €"). */
export function transferLine(tr: Transfer, nameOf: (id: Id) => string | undefined): string {
  const name = (id: Id) => first(nameOf(id) ?? '—');
  const amount = formatMoney(tr.amountCents);
  if (tr.to === ME) return t('planPaysMe', { from: name(tr.from), amount });
  if (tr.from === ME) return t('planIPay', { to: name(tr.to), amount });
  return t('planPays', { from: name(tr.from), to: name(tr.to), amount });
}

/** Message to send the group with the plan. */
export function settlementShareMessage(groupName: string, plan: readonly Transfer[], nameOf: (id: Id) => string | undefined): string {
  if (plan.length === 0) return [t('planTitle', { name: groupName }), t('allSettled')].join('\n');
  return [t('planTitle', { name: groupName }), ...plan.map((tr) => `• ${transferLine(tr, nameOf)}`), '', t('planOutro')].join('\n');
}
