import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Icon, type IconName } from '@/components/Icon';
import { PoweredByGlam } from '@/components/PoweredByGlam';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { features } from '@/config/features';
import { useEncryptionStatus, type EncryptionStatus } from '@/crypto/encryption';
import { formatShortDate, toISODate } from '@/domain/dates';
import { movementsToCsv } from '@/domain/export';
import { planReminders } from '@/domain/reminders';
import { askSignOut } from '@/features/account/askSignOut';
import { exportBackup, restoreBackup } from '@/features/backup/backup';
import { AuthCancelled, authErrorMessage, deleteAccount } from '@/features/account/auth';
import { accountName, cloudEnabled, useSession } from '@/features/account/session';
import {
  getReminderPermission,
  remindersSupported,
  requestReminderPermission,
  sendTestReminder,
  type ReminderPermission,
} from '@/features/reminders/notifications';
import { getLocaleTag } from '@/i18n/core';
import { t as tc } from '@/i18n/messages/common';
import { t as tGlam } from '@/i18n/messages/glam';
import { t } from '@/i18n/messages/settings';
import { confirm, notify, shareText } from '@/lib/dialogs';
import {
  eraseAllData,
  loadSampleData,
  readAllMovements,
  readState,
  updateSettings,
  useSettings,
  useSyncMeta,
  type Appearance,
} from '@/store/store';
import { hasLocalChanges, type SyncMeta } from '@/sync/merge';
import { syncNow, useSyncStatus, type SyncStatus } from '@/sync/sync';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, space, touchTarget } from '@/theme/tokens';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="overline" color={colors.textMuted} accessibilityRole="header" style={{ marginLeft: space.xs }}>
        {title}
      </AppText>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function Row({ label, icon, onPress, right, danger, last }: {
  label: string;
  icon: IconName;
  onPress?: () => void;
  right?: ReactNode;
  danger?: boolean;
  last?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  const content = (
    <>
      <Icon name={icon} size={18} color={danger ? colors.danger : colors.textMuted} />
      <AppText variant="body" color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>
        {label}
      </AppText>
      {right ?? (onPress ? <Icon name="chevronRight" size={14} color={colors.textMuted} /> : null)}
    </>
  );
  const style = [styles.row, !last && styles.rowDivider];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [...style, pressed && { opacity: 0.7 }]}>
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}

async function toggleReminders(next: boolean) {
  if (!next) {
    updateSettings({ reminders: false });
    return;
  }
  const permission = await requestReminderPermission();
  if (permission !== 'granted') {
    const ok = await confirm(
      t('notificationsOffTitle'),
      t('notificationsOffMessage'),
      t('openSettings'),
    );
    if (ok) Linking.openSettings();
    return;
  }
  updateSettings({ reminders: true });
}

/** Development only: a real planned reminder (or a sample) in 5 seconds. */
async function testReminder() {
  if ((await requestReminderPermission()) !== 'granted') {
    notify(t('noPermissionTitle'), t('noPermissionMessage'));
    return;
  }
  const { contacts, movements } = readState();
  // Plan as if it were far in the past, so every pending due date counts.
  const sample = planReminders(contacts, movements, new Date(2000, 0, 1))[0];
  await sendTestReminder(sample);
  notify(t('testScheduledTitle'), t('testScheduledMessage'));
}

async function exportCsv() {
  const { contacts, settings } = readState();
  const movements = readAllMovements();
  if (movements.length === 0) {
    notify(t('nothingToExportTitle'), t('nothingToExportMessage'));
    return;
  }
  await shareText(movementsToCsv(contacts, movements, { withWallet: settings.wallets }), `dineret-${toISODate(new Date())}.csv`);
}

async function askLoadSample() {
  const { movements, expenses, recurring } = readState();
  const hasData = movements.length + expenses.length + recurring.length > 0;
  if (hasData && !(await confirm(t('loadSampleTitle'), t('loadSampleMessage'), t('replace'), true))) return;
  loadSampleData();
}

async function askErase(signedIn: boolean) {
  const message = signedIn
    ? t('eraseMessageSignedIn')
    : t('eraseMessage');
  if (await confirm(t('eraseTitle'), message, t('erase'), true)) eraseAllData();
}

async function askDeleteAccount() {
  const ok = await confirm(
    t('deleteAccountTitle'),
    t('deleteAccountMessage'),
    t('deleteAccount'),
    true,
  );
  if (!ok) return;
  try {
    await deleteAccount();
  } catch (e) {
    // Closing Apple's sheet cancels the deletion: nothing to report.
    if (e instanceof AuthCancelled) return;
    notify(t('deleteAccountFailed'), authErrorMessage(e));
  }
}

function appearanceOptions(): { value: Appearance; label: string }[] {
  return [
    { value: 'system', label: t('appearanceSystem') },
    { value: 'light', label: t('appearanceLight') },
    { value: 'dark', label: t('appearanceDark') },
  ];
}

function encryptionLabel(status: EncryptionStatus): string {
  switch (status) {
    case 'off':
      return t('encryptionOff');
    case 'locked':
      return t('encryptionLocked');
    case 'unlocked':
      return t('encryptionOn');
    default:
      return '';
  }
}

function formatSyncedAt(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(getLocaleTag(), { hour: '2-digit', minute: '2-digit' });
  return toISODate(d) === toISODate(new Date())
    ? t('syncedTodayAt', { time })
    : t('syncedOnDate', { date: formatShortDate(toISODate(d)), time });
}

function syncLabel(status: SyncStatus, meta: SyncMeta, encryption: EncryptionStatus): string {
  if (encryption === 'locked') return t('syncLocked');
  if (status.state === 'syncing') return t('syncing');
  if (status.state === 'error') return t('syncError');
  if (hasLocalChanges(meta)) return t('syncPending');
  return meta.lastSyncedAt ? t('syncedAt', { when: formatSyncedAt(meta.lastSyncedAt) }) : t('synced');
}

function AccountCard() {
  const colors = useColors();
  const styles = useStyles();
  const session = useSession();
  const status = useSyncStatus();
  const meta = useSyncMeta();
  const encryption = useEncryptionStatus(session?.user.id);

  if (session) {
    const name = accountName(session);
    const locked = encryption === 'locked';
    return (
      <Pressable
        onPress={locked ? () => router.push('/xifratge') : undefined}
        disabled={!locked}
        accessibilityRole={locked ? 'button' : undefined}
        style={styles.account}>
        <Avatar name={name} size={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="small" color={locked ? colors.accentText : status.state === 'error' ? colors.danger : colors.textMuted}>
            {syncLabel(status, meta, encryption)}
          </AppText>
        </View>
        {locked ? (
          <Icon name="lock" size={20} color={colors.accentText} />
        ) : status.state === 'syncing' ? (
          <ActivityIndicator color={colors.textMuted} />
        ) : (
          <Icon name={status.state === 'error' ? 'cloud' : 'cloudDone'} size={20} color={colors.textMuted} />
        )}
      </Pressable>
    );
  }

  const content = (
    <>
      <View style={styles.accountAvatar}>
        <AppText variant="bodyStrong">{tc('me')}</AppText>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong">{Platform.OS === 'web' ? t('localDataWeb') : t('localDataDevice')}</AppText>
        <AppText variant="small" color={cloudEnabled ? colors.accentText : colors.textMuted}>
          {cloudEnabled
            ? Platform.OS === 'web'
              ? t('localHintWeb')
              : t('localHintDevice')
            : t('localHintNoCloud')}
        </AppText>
      </View>
      {cloudEnabled ? <Icon name="chevronRight" size={14} color={colors.textMuted} /> : null}
    </>
  );

  return cloudEnabled ? (
    <Pressable
      onPress={() => router.push('/compte')}
      accessibilityRole="button"
      accessibilityLabel={t('signInA11y')}
      style={({ pressed }) => [styles.account, pressed && { opacity: 0.7 }]}>
      {content}
    </Pressable>
  ) : (
    <View style={styles.account}>{content}</View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const settings = useSettings();
  const session = useSession();
  const encryption = useEncryptionStatus(session?.user.id);
  // Offered while the feature is on; always shown once the account is encrypted.
  const showEncryption = encryption === 'locked' || encryption === 'unlocked' || (features.encryption && encryption === 'off');
  const [reminderPermission, setReminderPermission] = useState<ReminderPermission>('undetermined');
  const checkPermission = useCallback(() => {
    getReminderPermission().then(setReminderPermission, () => {});
  }, []);

  // Re-check when coming back from the system settings.
  useEffect(() => {
    if (!remindersSupported) return;
    checkPermission();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') checkPermission();
    });
    return () => sub.remove();
  }, [checkPermission]);

  return (
    <Screen title={t('title')}>
      <AccountCard />

      {session ? (
        <Section title={t('sectionAccount')}>
          <Row label={t('syncNow')} icon="sync" onPress={() => syncNow()} />
          {showEncryption ? (
            <Row
              label={t('encryption')}
              icon="lock"
              onPress={() => router.push('/xifratge')}
              right={
                <View style={styles.rowValue}>
                  <AppText variant="caption" color={encryption === 'locked' ? colors.accentText : colors.textMuted}>
                    {encryptionLabel(encryption)}
                  </AppText>
                  <Icon name="chevronRight" size={14} color={colors.textMuted} />
                </View>
              }
            />
          ) : null}
          <Row label={t('signOut')} icon="signOut" onPress={askSignOut} />
          <Row label={t('deleteAccount')} icon="deleteAccount" onPress={askDeleteAccount} danger last />
        </Section>
      ) : null}

      <Section title={t('sectionAppearance')}>
        <View style={styles.groupPadded}>
          <SegmentedControl
            accessibilityLabel={t('sectionAppearance')}
            value={settings.appearance}
            onChange={(appearance) => updateSettings({ appearance })}
            options={appearanceOptions()}
          />
        </View>
      </Section>

      {remindersSupported ? (
        <Section title={t('sectionReminders')}>
          {__DEV__ ? <Row label={t('testReminder')} icon="bell" onPress={testReminder} /> : null}
          <Row
            label={t('remindOnDueDate')}
            icon="bell"
            last
            right={
              <Switch
                value={settings.reminders && reminderPermission === 'granted'}
                onValueChange={(next) => toggleReminders(next).then(checkPermission)}
                accessibilityLabel={t('remindOnDueDateA11y')}
                trackColor={{ true: colors.success, false: colors.surfaceMuted }}
              />
            }
          />
        </Section>
      ) : null}
      {remindersSupported ? (
        <AppText variant="small" color={colors.textMuted} style={styles.footnote}>
          {reminderPermission === 'denied'
            ? t('remindersDenied')
            : t('remindersHint')}
        </AppText>
      ) : null}

      <Section title={t('sectionWallets')}>
        <Row
          label={t('separateFamilyCard')}
          icon="wallet"
          last
          right={
            <Switch
              value={settings.wallets}
              onValueChange={(wallets) => updateSettings({ wallets })}
              accessibilityLabel={t('separateFamilyCardA11y')}
              trackColor={{ true: colors.success, false: colors.surfaceMuted }}
            />
          }
        />
      </Section>
      <AppText variant="small" color={colors.textMuted} style={styles.footnote}>
        {settings.wallets
          ? t('walletsOnHint')
          : t('walletsOffHint')}
      </AppText>

      <Section title={t('sectionData')}>
        <Row label={t('backupJson')} icon="backup" onPress={exportBackup} />
        <Row label={t('restoreBackup')} icon="restore" onPress={restoreBackup} />
        <Row label={t('exportCsv')} icon="export" onPress={exportCsv} />
        <Row label={t('importCsv')} icon="import" onPress={() => router.push('/importar-csv')} />
        <Row label={t('loadSample')} icon="receipt" onPress={askLoadSample} />
        <Row label={t('eraseAll')} icon="trash" onPress={() => askErase(!!session)} danger last />
      </Section>
      <AppText variant="small" color={colors.textMuted} style={styles.footnote}>
        {t('dataHint')}
      </AppText>

      <Section title={t('sectionInfo')}>
        <Row label={t('privacyPolicy')} icon="lock" onPress={() => router.push('/privacitat')} last />
      </Section>

      <View style={styles.about}>
        <PoweredByGlam variant="inline" />
        <AppText variant="small" color={colors.textMuted} style={styles.aboutText}>
          {tGlam('about')}
        </AppText>
        <AppText variant="small" color={colors.textMuted} style={styles.aboutText}>
          Dineret {Constants.expoConfig?.version ?? ''}
        </AppText>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  accountAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 14, minHeight: touchTarget + 6 },
  groupPadded: { padding: space.sm },
  rowValue: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footnote: { marginTop: -space.md, marginHorizontal: space.xs },
  about: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.lg },
  aboutText: { textAlign: 'center' },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
}));
