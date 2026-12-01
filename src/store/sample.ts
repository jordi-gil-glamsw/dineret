import { addDays, todayISO } from '@/domain/dates';
import type { Contact, Group, GroupExpense, Movement, RecurringRule } from '@/domain/types';
import { t } from '@/i18n/messages/sample';

/** Demo data matching the design mockups, with dates relative to today, in the app language. */
export function buildSampleData(newId: () => string): {
  contacts: Contact[];
  movements: Movement[];
  groups: Group[];
  expenses: GroupExpense[];
  recurring: RecurringRule[];
} {
  const today = todayISO();
  const now = new Date().toISOString();
  const day = (offset: number) => addDays(today, offset);

  const names = ['Laia Font', 'Pau Serra', 'Marta Puig', 'Oriol Roca', t('mum'), 'Jan Navarro', 'Núria Vila'];
  const contacts: Contact[] = names.map((name) => ({ id: newId(), name, createdAt: now }));
  const [laia, pau, marta, oriol, mama, jan, nuria] = contacts.map((c) => c.id);

  const debt = (contactId: string, direction: 'owed' | 'owe', euros: number, concept: string, offset: number, dueOffset?: number): Movement => ({
    id: newId(), contactId, kind: 'debt', direction, amountCents: Math.round(euros * 100), concept,
    date: day(offset), dueDate: dueOffset === undefined ? undefined : day(dueOffset), createdAt: now,
  });
  const payment = (contactId: string, direction: 'in' | 'out', euros: number, concept: string, offset: number): Movement => ({
    id: newId(), contactId, kind: 'payment', direction, amountCents: Math.round(euros * 100), concept,
    method: 'bizum', date: day(offset), createdAt: now,
  });

  const movements: Movement[] = [
    debt(laia, 'owed', 150, t('concertTickets'), -14),
    debt(pau, 'owe', 90, t('vanRental'), -10, 23),
    debt(pau, 'owe', 60, t('tripFuel'), -10),
    payment(pau, 'out', 30, t('bizumSent'), -4),
    debt(marta, 'owed', 20, t('airportTaxi'), -20),
    debt(marta, 'owed', 25, t('cinemaTickets'), -13),
    payment(marta, 'in', 20, t('bizumReceived'), -7),
    debt(marta, 'owed', 60, t('dinnerCanRamon'), -2),
    debt(oriol, 'owed', 125, t('birthdayGift'), -30),
    payment(oriol, 'in', 40, t('partialPayment'), -21),
    debt(mama, 'owe', 57.5, t('groceries'), -19),
    debt(jan, 'owed', 32.4, t('thursdayPizza'), -16),
    payment(jan, 'in', 32.4, t('bizumReceived'), -12),
    debt(nuria, 'owe', 18, t('book'), -40),
    payment(nuria, 'out', 18, t('cash'), -25),
  ];
  const colla: Group = { id: newId(), name: t('lunchGroup'), memberIds: [laia, pau, marta, oriol], createdAt: now };
  const expense = (concept: string, euros: number, paidBy: string | null, participantIds: string[], offset: number): GroupExpense => ({
    id: newId(), groupId: colla.id, concept, amountCents: Math.round(euros * 100), date: day(offset), paidBy,
    participantIds, includesMe: true, createdAt: now,
  });
  const expenses: GroupExpense[] = [
    expense(t('lunchCanRamon'), 96, null, [laia, pau, marta], -6),
    expense(t('calcotada'), 125, pau, [laia, pau, marta, oriol], -3),
  ];

  // A shared subscription Laia pays me back every month (its debts are derived, not stored).
  const recurring: RecurringRule[] = [
    {
      id: newId(), contactId: laia, direction: 'owed', amountCents: 650, concept: t('streaming'),
      frequency: 'monthly', startDate: day(-45), skipped: [], createdAt: now,
    },
  ];

  return { contacts, movements, groups: [colla], expenses, recurring };
}
