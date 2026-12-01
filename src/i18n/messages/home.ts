import { defineMessages } from '../core.ts';

/** Home screen (mobile) and the matching parts of the desktop home. */
export const t = defineMessages({
  ca: {
    netBalance: 'Balanç net',
    netBalanceA11y: 'Balanç net {amount}',
    pendingPeople: { one: '{count} persona', other: '{count} persones' },
    owedToMe: 'Em deuen',
    iOwe: 'Dec',
    pending: 'Pendents',
    seeAll: 'Veure tots',
    allClearTitle: 'Tot al dia',
    allClearMessage: "No tens cap deute pendent. Apunta'n un amb els botons de dalt.",
  },
  es: {
    netBalance: 'Balance neto',
    netBalanceA11y: 'Balance neto {amount}',
    pendingPeople: { one: '{count} persona', other: '{count} personas' },
    owedToMe: 'Me deben',
    iOwe: 'Debo',
    pending: 'Pendientes',
    seeAll: 'Ver todos',
    allClearTitle: 'Todo al día',
    allClearMessage: 'No tienes ninguna deuda pendiente. Apunta una con los botones de arriba.',
  },
  en: {
    netBalance: 'Net balance',
    netBalanceA11y: 'Net balance {amount}',
    pendingPeople: { one: '{count} person', other: '{count} people' },
    owedToMe: 'Owed to me',
    iOwe: 'I owe',
    pending: 'Pending',
    seeAll: 'See all',
    allClearTitle: 'All settled',
    allClearMessage: 'You have no pending debts. Add one with the buttons above.',
  },
});
