import { balancesByContact } from './balances.ts';
import { formatMoney } from './money.ts';
import { nextOccurrenceDates } from './recurring.ts';
import type { Contact, Id, Movement, RecurringRule } from './types.ts';
import { t } from '../i18n/messages/domain.ts';

/** Reminders fire at this local hour on the due date. */
export const REMINDER_HOUR = 10;
/** iOS keeps at most 64 pending local notifications per app; stay below it. */
export const MAX_REMINDERS = 60;
/** Upcoming occurrences of each recurring rule that get a reminder (rescheduled on every change). */
export const RULE_REMINDERS = 3;

export type Reminder = {
  contactId: Id;
  dueDate: string; // ISO date
  fireAt: Date;
  title: string;
  body: string;
  url: string;
};

/**
 * Upcoming due dates for a contact that still matter: only debts in the direction of the
 * current balance (if Laia owes me, my old debts to her are already compensated), and only
 * while there is something outstanding. Sorted, without duplicates.
 */
export function upcomingDueDates(movements: Movement[], contactId: Id, balance: number, today: string): string[] {
  if (balance === 0) return [];
  const wanted = balance > 0 ? 'owed' : 'owe';
  const dates = new Set<string>();
  for (const m of movements) {
    if (m.contactId === contactId && m.kind === 'debt' && m.direction === wanted && m.dueDate && m.dueDate >= today) {
      dates.add(m.dueDate);
    }
  }
  return [...dates].sort();
}

function atReminderHour(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d, REMINDER_HOUR, 0, 0, 0);
}

function localISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Notifications to schedule, soonest first.
 *
 * - Due dates: the amount is the outstanding balance right now (see upcomingDueDates).
 * - Recurring rules: a reminder on each of the next occurrence dates (today included until
 *   10:00), with the amount of that occurrence. A rule's occurrences have no due date of their
 *   own (they're derived only up to today, so a future one doesn't exist yet): the occurrence
 *   date is the day the debt appears, and that's when it is worth a notice, whatever the balance.
 *   Rules of contacts that no longer exist are left out.
 */
export function planReminders(
  contacts: Contact[],
  movements: Movement[],
  now: Date,
  rules: readonly RecurringRule[] = [],
): Reminder[] {
  const today = localISODate(now);
  const balances = balancesByContact(movements);
  const reminders: Reminder[] = [];

  for (const contact of contacts) {
    const balance = balances.get(contact.id) ?? 0;
    const amount = formatMoney(Math.abs(balance), { sign: 'never' });
    for (const dueDate of upcomingDueDates(movements, contact.id, balance, today)) {
      const fireAt = atReminderHour(dueDate);
      if (fireAt.getTime() <= now.getTime()) continue; // due today but 10:00 has passed
      reminders.push({
        contactId: contact.id,
        dueDate,
        fireAt,
        title: t(balance > 0 ? 'reminderOwed' : 'reminderOwe', { name: contact.name, amount }),
        body: t('reminderBody'),
        url: `/persona/${contact.id}`,
      });
    }
  }

  const names = new Map(contacts.map((c) => [c.id, c.name]));
  const yesterday = localISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  for (const rule of rules) {
    const name = names.get(rule.contactId);
    if (name === undefined) continue;
    const amount = formatMoney(rule.amountCents, { sign: 'never' });
    for (const date of nextOccurrenceDates(rule, yesterday, RULE_REMINDERS)) {
      const fireAt = atReminderHour(date);
      if (fireAt.getTime() <= now.getTime()) continue;
      reminders.push({
        contactId: rule.contactId,
        dueDate: date,
        fireAt,
        title: t(rule.direction === 'owed' ? 'reminderRecurringOwed' : 'reminderRecurringOwe', { name, amount, concept: rule.concept }),
        body: t('reminderRecurringBody'),
        url: `/persona/${rule.contactId}`,
      });
    }
  }

  return reminders.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime()).slice(0, MAX_REMINDERS);
}
