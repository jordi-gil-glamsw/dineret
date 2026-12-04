// Supabase Edge Function (Deno): Auth "Send Email" hook. Supabase calls it instead of sending auth
// emails itself, and it sends them through Microsoft Graph from an Office 365 shared mailbox.
//
// Setup:
// 1. Entra ID: an app registration whose Exchange Online RBAC role "Application Mail.Send" is scoped
//    to the shared mailbox only (no Mail.Send permission in Entra, which would allow every mailbox).
// 2. Secrets (Edge Functions → Secrets, or `npx supabase secrets set`):
//      MS_TENANT_ID            Directory (tenant) ID
//      MS_CLIENT_ID            Application (client) ID
//      MS_CLIENT_SECRET        a client secret of the app registration
//      MAIL_FROM               the shared mailbox, e.g. no-reply@glamsw.com
//      SEND_EMAIL_HOOK_SECRET  the hook's secret from the dashboard (v1,whsec_…)
// 3. Deploy with JWT verification OFF (Supabase Auth calls it without a JWT; the webhook signature
//    is checked here instead): `npx supabase functions deploy send-email --no-verify-jwt`.
// 4. Dashboard → Authentication → Hooks → Send Email → HTTPS →
//    https://<project-ref>.supabase.co/functions/v1/send-email
//
// The app signs in with a one-time code, so emails carry the code ({{ .Token }}), not a link.
// Language: user_metadata.locale (ca/es/en, set by the app); Catalan if missing.
import { Webhook } from 'npm:standardwebhooks@1.0.0';

type Locale = 'ca' | 'es' | 'en';

interface HookPayload {
  user: { email?: string; new_email?: string; user_metadata?: { locale?: string } };
  email_data: {
    token: string;
    token_hash: string;
    redirect_to: string;
    email_action_type: string;
    site_url: string;
    token_new: string;
    token_hash_new: string;
  };
}

interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const COPY: Record<Locale, {
  subject: Record<string, string>;
  lead: Record<string, string>;
  expires: string;
  ignore: string;
}> = {
  ca: {
    subject: {
      login: 'El teu codi per entrar a Pagaret',
      email_change: 'Confirma el canvi de correu a Pagaret',
      reauthentication: 'El teu codi de verificació de Pagaret',
    },
    lead: {
      login: 'Escriu aquest codi a l’app per entrar:',
      email_change: 'Escriu aquest codi a l’app per confirmar el canvi de correu:',
      reauthentication: 'Escriu aquest codi a l’app per confirmar que ets tu:',
    },
    expires: 'El codi caduca d’aquí a una hora i només es pot fer servir una vegada.',
    ignore: 'Si no l’has demanat tu, pots ignorar aquest correu.',
  },
  es: {
    subject: {
      login: 'Tu código para entrar en Pagaret',
      email_change: 'Confirma el cambio de correo en Pagaret',
      reauthentication: 'Tu código de verificación de Pagaret',
    },
    lead: {
      login: 'Escribe este código en la app para entrar:',
      email_change: 'Escribe este código en la app para confirmar el cambio de correo:',
      reauthentication: 'Escribe este código en la app para confirmar que eres tú:',
    },
    expires: 'El código caduca en una hora y solo se puede usar una vez.',
    ignore: 'Si no lo has pedido tú, puedes ignorar este correo.',
  },
  en: {
    subject: {
      login: 'Your Pagaret sign-in code',
      email_change: 'Confirm your new email for Pagaret',
      reauthentication: 'Your Pagaret verification code',
    },
    lead: {
      login: 'Enter this code in the app to sign in:',
      email_change: 'Enter this code in the app to confirm the email change:',
      reauthentication: 'Enter this code in the app to confirm it’s you:',
    },
    expires: 'The code expires in one hour and can only be used once.',
    ignore: 'If you didn’t ask for it, you can ignore this email.',
  },
};

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

function localeOf(payload: HookPayload): Locale {
  const locale = payload.user.user_metadata?.locale;
  return locale === 'es' || locale === 'en' ? locale : 'ca';
}

/** signup, magiclink, recovery and invite all just carry a sign-in code in this app. */
function kindOf(action: string): 'login' | 'email_change' | 'reauthentication' {
  if (action === 'email_change') return 'email_change';
  if (action === 'reauthentication') return 'reauthentication';
  return 'login';
}

function render(to: string, code: string, locale: Locale, action: string): Email {
  const copy = COPY[locale];
  const kind = kindOf(action);
  const subject = copy.subject[kind];
  const text = `${copy.lead[kind]}\n\n${code}\n\n${copy.expires}\n${copy.ignore}\n`;
  const html = `<!DOCTYPE html>
<html lang="${locale}">
<body style="margin:0;padding:24px;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
    <p style="margin:0 0 24px;font-size:20px;font-weight:600">Pagaret</p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.5">${copy.lead[kind]}</p>
    <p style="margin:0 0 24px;font-size:32px;font-weight:700;letter-spacing:6px;font-family:ui-monospace,Menlo,Consolas,monospace">${code}</p>
    <p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#57534e">${copy.expires}</p>
    <p style="margin:0;font-size:14px;line-height:1.5;color:#57534e">${copy.ignore}</p>
  </div>
</body>
</html>`;
  return { to, subject, html, text };
}

/** The emails one hook call sends. Email change sends one code to each address. */
function emailsFor(payload: HookPayload): Email[] {
  const { user, email_data: data } = payload;
  const locale = localeOf(payload);
  const action = data.email_action_type;

  if (action === 'email_change') {
    // Supabase's naming is crossed here: `token` goes to the current address and `token_new` to
    // the new one. With "Secure email change" off only the new address gets a code.
    const emails: Email[] = [];
    if (user.email && data.token) emails.push(render(user.email, data.token, locale, action));
    if (user.new_email && data.token_new) emails.push(render(user.new_email, data.token_new, locale, action));
    return emails;
  }

  if (!user.email || !data.token) throw new Error(`No recipient or code for ${action}`);
  return [render(user.email, data.token, locale, action)];
}

// ─── Microsoft Graph ──────────────────────────────────────────────────────────

let cachedToken: { value: string; expiresAt: number } | undefined;

/** App-only token (client credentials), reused while the instance stays warm. */
async function graphToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const res = await fetch(`https://login.microsoftonline.com/${env('MS_TENANT_ID')}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env('MS_CLIENT_ID'),
      client_secret: env('MS_CLIENT_SECRET'),
      scope: 'https://graph.microsoft.com/.default',
    }),
  });
  if (!res.ok) throw new Error(`Microsoft token ${res.status}: ${await res.text()}`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return body.access_token;
}

async function sendMail(email: Email): Promise<void> {
  const from = env('MAIL_FROM');
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(from)}/sendMail`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await graphToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        subject: email.subject,
        body: { contentType: 'HTML', content: email.html },
        toRecipients: [{ emailAddress: { address: email.to } }],
      },
      saveToSentItems: false,
    }),
  });
  // Graph answers 202 Accepted with an empty body.
  if (!res.ok) throw new Error(`Graph sendMail ${res.status}: ${await res.text()}`);
}

// ─── Hook endpoint ────────────────────────────────────────────────────────────

function hookError(status: number, message: string) {
  return new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return hookError(405, 'Method not allowed');

  const raw = await req.text();
  let payload: HookPayload;
  try {
    const wh = new Webhook(env('SEND_EMAIL_HOOK_SECRET').replace('v1,whsec_', ''));
    payload = wh.verify(raw, Object.fromEntries(req.headers)) as HookPayload;
  } catch (e) {
    console.error('send-email: rejected request', e);
    return hookError(401, 'Invalid signature');
  }

  try {
    for (const email of emailsFor(payload)) await sendMail(email);
  } catch (e) {
    console.error('send-email: failed', payload.email_data.email_action_type, e);
    return hookError(500, 'Could not send the email');
  }

  return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
});
