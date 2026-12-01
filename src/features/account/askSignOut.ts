import { t } from '@/i18n/messages/settings';
import { confirm, notify } from '@/lib/dialogs';

import { authErrorMessage, hasUnsyncedChanges, signOut } from './auth';

/** Asks before signing out (warning about changes not saved yet), then signs out. */
export async function askSignOut(): Promise<void> {
  const unsynced = await hasUnsyncedChanges();
  const warning = unsynced ? t('signOutUnsyncedWarning') : '';
  const ok = await confirm(t('signOutTitle'), t('signOutMessage', { warning }), t('signOut'), true);
  if (!ok) return;
  try {
    await signOut();
  } catch (e) {
    notify(t('signOutFailed'), authErrorMessage(e));
  }
}
