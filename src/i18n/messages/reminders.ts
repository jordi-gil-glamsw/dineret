import { defineMessages } from '../core.ts';

/** src/features/reminders (notification channel and the test notification). */
export const t = defineMessages({
  ca: {
    channelName: 'Recordatoris de deutes',
    channelDescription: 'Avisos el dia de la data límit',
    sampleTitle: 'La Laia et deu 32,40 €',
  },
  es: {
    channelName: 'Recordatorios de deudas',
    channelDescription: 'Avisos el día de la fecha límite',
    sampleTitle: 'Laia te debe 32,40 €',
  },
  en: {
    channelName: 'Debt reminders',
    channelDescription: 'Alerts on the due date',
    sampleTitle: 'Laia owes you 32,40 €',
  },
});
