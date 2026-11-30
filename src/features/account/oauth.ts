// Native (iOS/Android) Google sign-in.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from '@/lib/supabase';

import { AuthCancelled } from './errors';

function client() {
  if (!supabase) throw new Error('Els comptes no estan configurats en aquesta versió.');
  return supabase;
}

/** Where Supabase sends the user back after Google or an email link: opens this app. */
export function authRedirectUrl(): string {
  return Linking.createURL('auth/callback');
}

/** Reads the tokens (or PKCE code) Supabase appends to the redirect URL. */
export async function createSessionFromUrl(url: string): Promise<void> {
  const params = new URLSearchParams();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.split('?')[1] ?? '';
  for (const part of [query, hash]) new URLSearchParams(part).forEach((v, k) => params.set(k, v));

  const errorDescription = params.get('error_description');
  if (errorDescription) throw new Error(errorDescription);

  const code = params.get('code');
  if (code) {
    const { error } = await client().auth.exchangeCodeForSession(code);
    if (error) throw error;
    return;
  }
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error('No s’ha pogut completar l’inici de sessió.');
  const { error } = await client().auth.setSession({ access_token, refresh_token });
  if (error) throw error;
}

/** Google through the system browser (ASWebAuthenticationSession / Custom Tabs). */
export async function signInWithGoogle(): Promise<void> {
  const redirectTo = authRedirectUrl();
  const { data, error } = await client().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') throw new AuthCancelled();
  await createSessionFromUrl(result.url);
}
