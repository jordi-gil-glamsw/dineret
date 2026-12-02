// Web: Google uses a full-page redirect; the Supabase web client reads the session from
// the URL when the app loads again. Native Sign in with Apple is iOS only.
import { t } from '@/i18n/messages/account';
import { supabase } from '@/lib/supabase';

export async function isAppleSignInAvailable(): Promise<boolean> {
  return false;
}

export async function appleAuthorizationCode(): Promise<string | null> {
  return null;
}

export async function signInWithApple(): Promise<void> {
  throw new Error(t('notConfigured'));
}

/** The web client reads the session from the URL by itself (detectSessionInUrl). */
export function authRedirectUrl(): string {
  return window.location.origin;
}

export async function createSessionFromUrl(_url: string): Promise<void> {}

export async function signInWithGoogle(): Promise<void> {
  if (!supabase) throw new Error(t('notConfigured'));
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}
