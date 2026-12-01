import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { todayISO } from '@/domain/dates';
import { planReminders } from '@/domain/reminders';
import { subscribeLocale } from '@/i18n/core';
import { readAllMovements, readState, subscribe } from '@/store/store';

import {
  cancelAllReminders,
  observeReminderTaps,
  remindersSupported,
  replaceScheduledReminders,
  requestReminderPermission,
} from './notifications';

const DEBOUNCE_MS = 800;

/**
 * Recomputes every scheduled reminder from the current data (local edits and synced changes).
 * Balances include the debts derived from group expenses and recurring rules, like the screens
 * show them; each rule also gets a reminder on its next occurrence dates (see planReminders).
 * Asks for the notification permission the first time there is something to schedule
 * (a due date created here, edited, or synced from another device).
 */
export async function refreshReminders(): Promise<void> {
  if (!remindersSupported) return;
  const { contacts, recurring, settings } = readState();
  if (!settings.reminders) return cancelAllReminders();
  const plan = planReminders(contacts, readAllMovements(), new Date(), recurring);
  if (plan.length > 0 && (await requestReminderPermission()) !== 'granted') return;
  await replaceScheduledReminders(plan);
}

/**
 * Keeps the scheduled reminders in step with the data, and opens the contact when a
 * reminder is tapped. Renders nothing.
 */
export function ReminderManager() {
  useEffect(() => {
    if (!remindersSupported) return;
    refreshReminders().catch(() => {});

    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = readState();
    let lastDay = todayISO();
    const unsubscribe = subscribe(() => {
      const next = readState();
      // Only data that changes the plan; ignore sync bookkeeping and other settings.
      if (
        next.movements === last.movements &&
        next.expenses === last.expenses &&
        next.recurring === last.recurring &&
        next.contacts === last.contacts &&
        next.settings.reminders === last.settings.reminders &&
        // A new day (the store notifies on returning to the app): schedule the next occurrences.
        todayISO() === lastDay
      ) {
        return;
      }
      last = next;
      lastDay = todayISO();
      clearTimeout(timer);
      timer = setTimeout(() => refreshReminders().catch(() => {}), DEBOUNCE_MS);
    });
    // The texts are written when scheduled: rewrite them when the device language changes.
    const stopLocale = subscribeLocale(() => {
      clearTimeout(timer);
      timer = setTimeout(() => refreshReminders().catch(() => {}), DEBOUNCE_MS);
    });
    const stopTaps = observeReminderTaps((url) => router.push(url as Href));

    return () => {
      clearTimeout(timer);
      unsubscribe();
      stopLocale();
      stopTaps();
    };
  }, []);

  return null;
}
