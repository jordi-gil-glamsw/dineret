import { useEffect } from 'react';
import { AppState } from 'react-native';

import { signOut } from '@/features/account/auth';
import { useSession } from '@/features/account/session';
import { confirm } from '@/lib/dialogs';
import { completeOnboarding, readLocalData, subscribe } from '@/store/store';

import { hasLocalChanges, otherAccountData } from './merge';
import { cleanupReceipts, confirmAccountSwitch, syncNow } from './sync';

const DEBOUNCE_MS = 1500;

/**
 * If the device holds another account's data, asks before the first sync replaces it.
 * True when syncing may go ahead.
 */
let asking: { userId: string; answer: Promise<boolean> } | null = null;

function confirmDroppingOtherAccount(userId: string): Promise<boolean> {
  // Effects can re-run (StrictMode, remounts): never show the same question twice at once.
  if (asking?.userId !== userId) {
    const answer = askDroppingOtherAccount(userId).finally(() => {
      if (asking?.answer === answer) asking = null;
    });
    asking = { userId, answer };
  }
  return asking.answer;
}

async function askDroppingOtherAccount(userId: string): Promise<boolean> {
  const other = otherAccountData(readLocalData(), userId);
  if (!other) return true;
  const loss =
    other.unsynced > 0
      ? 'Hi ha canvis que encara no s’han desat a l’altre compte i es perdran.'
      : 'Continuen desades a l’altre compte.';
  const ok = await confirm(
    'Dades d’un altre compte',
    `Aquest dispositiu té dades d’un altre compte. Si continues, s’esborraran d’aquest dispositiu i es carregaran les d’aquest compte. ${loss}\n\nSi cancel·les, es tancarà la sessió i les dades es quedaran com estan.`,
    'Continua',
    true,
  );
  if (ok) confirmAccountSwitch(userId);
  return ok;
}

/**
 * While signed in, keeps the device and the account in sync:
 * on sign-in, when the app comes back to the foreground, and shortly after each local change.
 */
export function SyncManager() {
  const session = useSession();
  const userId = session?.user.id;

  // Photos picked in a form that was then cancelled leave a file behind: tidy up on launch.
  useEffect(() => {
    cleanupReceipts();
  }, []);

  useEffect(() => {
    if (!userId) return;
    completeOnboarding(); // signing in from the welcome screen (or a web OAuth redirect) skips it
    let active = true;
    void (async () => {
      if (await confirmDroppingOtherAccount(userId)) {
        if (active) syncNow();
      } else if (active) {
        await signOut({ keepLocalData: true }).catch(() => undefined);
      }
    })();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribe(() => {
      if (!hasLocalChanges(readLocalData().sync)) return;
      clearTimeout(timer);
      timer = setTimeout(syncNow, DEBOUNCE_MS);
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') syncNow();
    });

    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
      appState.remove();
    };
  }, [userId]);

  return null;
}
