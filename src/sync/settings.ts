/**
 * Settings that follow the account across devices and browsers (public.user_settings, one row per
 * account). The rest of the settings (appearance, reminders, wallet view) stay per device.
 *
 * Same rules as the records (merge.ts): a local change not pushed yet wins; otherwise the device
 * adopts the account's value. Encrypted accounts keep the values in `payload`, like every other row.
 */
import { t } from '../i18n/messages/crypto.ts';
import { utf8Encode } from '../crypto/encoding.ts';
import { openJson, sealJson, type Codec } from '../crypto/envelope.ts';

export type SyncedSettings = { wallets: boolean };

export const DEFAULT_SYNCED_SETTINGS: SyncedSettings = { wallets: false };

/** public.user_settings, see supabase/migrations/0010_user_settings.sql. */
export type SettingsRow = {
  owner_id: string;
  wallets: boolean | null;
  payload: string | null;
};

const sameSettings = (a: SyncedSettings, b: SyncedSettings) => a.wallets === b.wallets;

export type SettingsPlan = {
  /** Value to write to the account, or null. */
  push: SyncedSettings | null;
  /** Value this device takes from the account, or null. */
  adopt: SyncedSettings | null;
};

/**
 * What one sync round does with the settings.
 * `remote` null: the account has no row yet (written before this sync existed, or never set).
 * `remoteNeedsSealing`: the row is in clear but the account is encrypted, so it's written again.
 */
export function planSettingsSync(
  local: SyncedSettings,
  pending: boolean,
  remote: SyncedSettings | null,
  { remoteNeedsSealing }: { remoteNeedsSealing: boolean },
): SettingsPlan {
  if (pending) return { push: local, adopt: null };
  // No row yet: only a non-default value is worth seeding. A new device (or a new web domain)
  // with the defaults must not turn the option off for the devices that have it on.
  if (remote === null) return { push: sameSettings(local, DEFAULT_SYNCED_SETTINGS) ? null : local, adopt: null };
  return {
    push: remoteNeedsSealing ? remote : null,
    adopt: sameSettings(local, remote) ? null : remote,
  };
}

// 'ovia/' prefix: part of the encryption format, never rename it (see kekCodec in crypto/envelope.ts).
/** Binds the payload to the account: copying it to another account makes it unreadable. */
const settingsAad = (userId: string) => utf8Encode(`ovia/settings/v1/${userId}`);

/** codec null = account in clear. */
export async function settingsToRow(codec: Codec | null, settings: SyncedSettings, userId: string): Promise<SettingsRow> {
  if (!codec) return { owner_id: userId, wallets: settings.wallets, payload: null };
  return { owner_id: userId, wallets: null, payload: await sealJson(codec, settings, settingsAad(userId)) };
}

/** The row's settings; `plain`: stored in clear. codec null = this device has no key. */
export async function rowToSettings(
  codec: Codec | null,
  row: SettingsRow,
  userId: string,
): Promise<{ settings: SyncedSettings; plain: boolean }> {
  if (typeof row.payload !== 'string') {
    return { settings: { wallets: row.wallets ?? DEFAULT_SYNCED_SETTINGS.wallets }, plain: true };
  }
  if (!codec) throw new Error(t('noDeviceKey'));
  const value = await openJson<Partial<SyncedSettings>>(codec, row.payload, settingsAad(userId), 'user_settings');
  return { settings: { wallets: value.wallets ?? DEFAULT_SYNCED_SETTINGS.wallets }, plain: false };
}
