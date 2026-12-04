import { forgetEncryptionKey } from '@/crypto/encryption';
import { getLocale } from '@/i18n/core';
import { t } from '@/i18n/messages/account';
import { supabase } from '@/lib/supabase';
import { clearAccountData, readLocalData } from '@/store/store';
import { hasLocalChanges } from '@/sync/merge';
import { syncNow } from '@/sync/sync';

import { appleAuthorizationCode, authRedirectUrl } from './oauth';

export { AuthCancelled } from './errors';

function client() {
  if (!supabase) throw new Error(t('notConfigured'));
  return supabase;
}

/** User-facing (localized) message for an auth or network error. */
export function authErrorMessage(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  const lower = message.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch')) return t('errorNetwork');
  if (lower.includes('expired') || lower.includes('invalid')) return t('errorCode');
  if (lower.includes('rate limit') || lower.includes('security purposes')) {
    return t('errorRateLimit');
  }
  if (lower.includes('email')) return t('errorEmail');
  return message;
}

// ─── Email with a one-time code (no deep links needed, works everywhere) ──────

export async function sendEmailCode(email: string): Promise<void> {
  // The email should carry a code ({{ .Token }}); if a template still sends a link, it opens the app.
  const { error } = await client().auth.signInWithOtp({
    email: email.trim(),
    // New accounts get the language right away; the hook (supabase/functions/send-email) reads it.
    options: { shouldCreateUser: true, emailRedirectTo: authRedirectUrl(), data: { locale: getLocale() } },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const { data, error } = await client().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error) throw error;
  // Existing accounts keep the language of their next emails in step with the app's.
  const locale = getLocale();
  if (data.user && data.user.user_metadata?.locale !== locale) {
    await client().auth.updateUser({ data: { locale } }).catch(() => {});
  }
}

// ─── Session end ──────────────────────────────────────────────────────────────

/** True when there are local changes that never reached the account. */
export async function hasUnsyncedChanges(): Promise<boolean> {
  await syncNow();
  return hasLocalChanges(readLocalData().sync);
}

/**
 * Signs out and removes the account's data from this device (it stays in the cloud).
 * keepLocalData: leave the device's data alone, e.g. when it belongs to another account.
 */
export async function signOut({ keepLocalData = false }: { keepLocalData?: boolean } = {}): Promise<void> {
  const { data } = await client().auth.getSession();
  // 'local' ends only this device's session and works offline.
  await client().auth.signOut({ scope: 'local' });
  // The device keeps no encryption key for an account it's no longer signed in to.
  if (data.session) await forgetEncryptionKey(data.session.user.id);
  if (!keepLocalData) clearAccountData();
}

/**
 * Deletes the account and all its data in the cloud (supabase/functions/delete-account).
 * For an account linked to Apple, on iOS it first asks Apple for an authorization code so the
 * function can revoke the app's access to the Apple ID. Throws AuthCancelled if the user closes
 * Apple's sheet (nothing is deleted). Elsewhere the account is deleted without revoking.
 */
export async function deleteAccount(): Promise<void> {
  const { data } = await client().auth.getSession();
  const user = data.session?.user;
  const linkedToApple =
    user?.identities?.some((i) => i.provider === 'apple') ||
    (user?.app_metadata.providers as string[] | undefined)?.includes('apple');
  const appleCode = linkedToApple ? await appleAuthorizationCode() : null;

  const { error } = await client().functions.invoke('delete-account', {
    method: 'POST',
    body: appleCode ? { appleAuthorizationCode: appleCode } : {},
  });
  if (error) throw error;
  await signOut();
}
