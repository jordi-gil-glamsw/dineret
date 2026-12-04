// Supabase Edge Function (Deno): lets a signed-in user delete their own account.
// Deleting the auth user cascades to every table with its rows (on delete cascade), user_keys included.
// Deploy: Dashboard → Edge Functions → Deploy a new function → Via Editor (name: delete-account),
// or `npx supabase functions deploy delete-account`. Keep "Verify JWT" on (the default).
// The secret key is injected by Supabase at runtime; never ship it in the app.
//
// Sign in with Apple: the App Store requires revoking the app's access to the Apple ID when the
// account is deleted. The iOS app sends a fresh authorization code (appleAuthorizationCode in the
// body); this function exchanges it for a token and revokes it. Needs these secrets
// (Edge Functions → Secrets, or `npx supabase secrets set`):
//   APPLE_TEAM_ID      Team ID (Apple Developer → Membership)
//   APPLE_KEY_ID       Key ID of a key with Sign in with Apple enabled (Certificates → Keys)
//   APPLE_PRIVATE_KEY  contents of that key's .p8 file, BEGIN/END lines included
//   APPLE_CLIENT_ID    the app's bundle ID (com.glamsw.dineret.app)
// Without them, or if Apple fails, the account is still deleted and the error is logged.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

/** Current projects inject SUPABASE_SECRET_KEYS (JSON by key name); older ones SUPABASE_SERVICE_ROLE_KEY. */
function adminKey(): string | undefined {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    try {
      const parsed = JSON.parse(keys) as Record<string, string>;
      return parsed['default'] ?? Object.values(parsed)[0];
    } catch {
      // fall through to the legacy key
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
}

const APPLE = 'https://appleid.apple.com';

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The ES256 JWT Apple takes as client_secret, signed with the .p8 key. Valid for 5 minutes. */
async function appleClientSecret(teamId: string, keyId: string, clientId: string, pem: string): Promise<string> {
  const der = Uint8Array.from(
    atob(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')),
    (c) => c.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const encode = (o: unknown) => base64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${encode({ alg: 'ES256', kid: keyId })}.${encode({ iss: teamId, iat: now, exp: now + 300, aud: APPLE, sub: clientId })}`;
  // Web Crypto returns the raw r‖s signature, which is exactly what JWS ES256 expects.
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${base64url(new Uint8Array(signature))}`;
}

/** Exchanges the authorization code for a token and revokes it, ending the app's access to the Apple ID. */
async function revokeApple(code: string): Promise<void> {
  const teamId = Deno.env.get('APPLE_TEAM_ID');
  const keyId = Deno.env.get('APPLE_KEY_ID');
  const pem = Deno.env.get('APPLE_PRIVATE_KEY');
  const clientId = Deno.env.get('APPLE_CLIENT_ID');
  if (!teamId || !keyId || !pem || !clientId) throw new Error('Apple secrets not configured');

  const client_secret = await appleClientSecret(teamId, keyId, clientId, pem);
  const tokenRes = await fetch(`${APPLE}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret, code, grant_type: 'authorization_code' }),
  });
  if (!tokenRes.ok) throw new Error(`Apple token ${tokenRes.status}: ${await tokenRes.text()}`);
  const tokens = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };

  const [token, hint] = tokens.refresh_token
    ? [tokens.refresh_token, 'refresh_token']
    : [tokens.access_token, 'access_token'];
  if (!token) throw new Error('Apple returned no token');
  const revokeRes = await fetch(`${APPLE}/auth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret, token, token_type_hint: hint }),
  });
  if (!revokeRes.ok) throw new Error(`Apple revoke ${revokeRes.status}: ${await revokeRes.text()}`);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);

  const key = adminKey();
  if (!key) return json({ error: 'server not configured' }, 500);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Ask the auth server who owns this access token: an API key or a forged token is rejected here.
  // Only that user can be deleted.
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ error: 'unauthorized' }, 401);

  // Revoke Sign in with Apple first; a failure there must not keep the account alive.
  const body = (await req.json().catch(() => ({}))) as { appleAuthorizationCode?: unknown };
  if (typeof body.appleAuthorizationCode === 'string' && body.appleAuthorizationCode) {
    try {
      await revokeApple(body.appleAuthorizationCode);
    } catch (e) {
      console.error('Apple revocation failed:', e instanceof Error ? e.message : e);
    }
  }

  // Supabase refuses to delete a user who still owns Storage objects: remove their receipt photos first.
  const folder = data.user.id;
  for (;;) {
    const { data: files, error: listError } = await admin.storage.from('receipts').list(folder, { limit: 1000 });
    // No bucket yet (receipt photos never enabled): nothing to remove.
    if (listError && /not found/i.test(listError.message)) break;
    if (listError) return json({ error: listError.message }, 500);
    if (!files || files.length === 0) break;
    const { error: removeError } = await admin.storage.from('receipts').remove(files.map((f) => `${folder}/${f.name}`));
    if (removeError) return json({ error: removeError.message }, 500);
    if (files.length < 1000) break;
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) return json({ error: deleteError.message }, 500);

  return json({ deleted: true }, 200);
});
