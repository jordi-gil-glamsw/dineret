import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { features } from '@/config/features';
import { useEncryptionStatus, type EncryptionStatus } from '@/crypto/encryption';
import { formatShortDate, toISODate } from '@/domain/dates';
import { movementsToCsv } from '@/domain/export';
import { planReminders } from '@/domain/reminders';
import { authErrorMessage, deleteAccount, hasUnsyncedChanges, signOut } from '@/features/account/auth';
import { accountName, cloudEnabled, useSession } from '@/features/account/session';
import {
  getReminderPermission,
  remindersSupported,
  requestReminderPermission,
  sendTestReminder,
  type ReminderPermission,
} from '@/features/reminders/notifications';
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
      'Notificacions desactivades',
      'Per rebre els recordatoris, permet les notificacions de Ovia als ajustos del dispositiu.',
      'Obre els ajustos',
    );
    if (ok) Linking.openSettings();
    return;
  }
  updateSettings({ reminders: true });
}

/** Development only: a real planned reminder (or a sample) in 5 seconds. */
async function testReminder() {
  if ((await requestReminderPermission()) !== 'granted') {
    notify('Sense permís', 'Permet les notificacions per provar els recordatoris.');
    return;
  }
  const { contacts, movements } = readState();
  // Plan as if it were far in the past, so every pending due date counts.
  const sample = planReminders(contacts, movements, new Date(2000, 0, 1))[0];
  await sendTestReminder(sample);
  notify('Recordatori programat', 'Arribarà d’aquí a 5 segons. Surt de l’app per veure’l com a notificació.');
}

async function exportCsv() {
  const { contacts, settings } = readState();
  const movements = readAllMovements();
  if (movements.length === 0) {
    notify('Res a exportar', 'Encara no hi ha cap moviment.');
    return;
  }
  await shareText(movementsToCsv(contacts, movements, { withWallet: settings.wallets }), `ovia-${toISODate(new Date())}.csv`);
}

async function askLoadSample() {
  const { movements, expenses } = readState();
  const hasData = movements.length + expenses.length > 0;
  if (hasData && !(await confirm('Carregar dades d’exemple', 'Se substituiran les dades actuals.', 'Substitueix', true))) return;
  loadSampleData();
}

async function askErase(signedIn: boolean) {
  const message = signedIn
    ? 'S’esborraran d’aquest dispositiu i del teu compte. Aquesta acció no es pot desfer.'
    : 'Aquesta acció no es pot desfer.';
  if (await confirm('Esborrar totes les dades', message, 'Esborra', true)) eraseAllData();
}

async function askSignOut() {
  const unsynced = await hasUnsyncedChanges();
  const warning = unsynced ? 'Hi ha canvis que encara no s’han pogut desar al compte i es perdran. ' : '';
  const ok = await confirm(
    'Tancar la sessió',
    `${warning}Les dades es queden al teu compte i s’esborraran d’aquest dispositiu.`,
    'Tanca la sessió',
    true,
  );
  if (!ok) return;
  try {
    await signOut();
  } catch (e) {
    notify('No s’ha pogut tancar la sessió', authErrorMessage(e));
  }
}

async function askDeleteAccount() {
  const ok = await confirm(
    'Eliminar el compte',
    'S’eliminaran el compte i totes les dades, al núvol i en aquest dispositiu. No es pot desfer.',
    'Elimina el compte',
    true,
  );
  if (!ok) return;
  try {
    await deleteAccount();
  } catch (e) {
    notify('No s’ha pogut eliminar el compte', authErrorMessage(e));
  }
}

const APPEARANCE_OPTIONS: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Clar' },
  { value: 'dark', label: 'Fosc' },
];

const ENCRYPTION_LABELS: Record<EncryptionStatus, string> = {
  unknown: '',
  unavailable: '',
  off: 'Desactivat',
  locked: 'Cal el codi',
  unlocked: 'Activat',
};

function formatSyncedAt(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' });
  return toISODate(d) === toISODate(new Date()) ? `avui a les ${time}` : `${formatShortDate(toISODate(d))}, ${time}`;
}

function syncLabel(status: SyncStatus, meta: SyncMeta, encryption: EncryptionStatus): string {
  if (encryption === 'locked') return 'Introdueix el codi de recuperació per sincronitzar';
  if (status.state === 'syncing') return 'Sincronitzant…';
  if (status.state === 'error') return 'No s’ha pogut sincronitzar. Ho tornarem a provar.';
  if (hasLocalChanges(meta)) return 'Hi ha canvis pendents de sincronitzar';
  return meta.lastSyncedAt ? `Sincronitzat ${formatSyncedAt(meta.lastSyncedAt)}` : 'Sincronitzat';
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
        <AppText variant="bodyStrong">Jo</AppText>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong">{Platform.OS === 'web' ? 'Dades en aquest navegador' : 'Dades en aquest dispositiu'}</AppText>
        <AppText variant="small" color={cloudEnabled ? colors.accentText : colors.textMuted}>
          {cloudEnabled
            ? Platform.OS === 'web'
              ? 'El navegador les pot esborrar. Inicia sessió per no perdre-les'
              : 'Inicia sessió per sincronitzar-les'
            : 'Sense compte: no se sincronitzen'}
        </AppText>
      </View>
      {cloudEnabled ? <Icon name="chevronRight" size={14} color={colors.textMuted} /> : null}
    </>
  );

  return cloudEnabled ? (
    <Pressable
      onPress={() => router.push('/compte')}
      accessibilityRole="button"
      accessibilityLabel="Inicia sessió per sincronitzar les dades"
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
    <Screen title="Ajustos">
      <AccountCard />

      {session ? (
        <Section title="Compte">
          <Row label="Sincronitza ara" icon="sync" onPress={() => syncNow()} />
          {showEncryption ? (
            <Row
              label="Xifratge"
              icon="lock"
              onPress={() => router.push('/xifratge')}
              right={
                <View style={styles.rowValue}>
                  <AppText variant="caption" color={encryption === 'locked' ? colors.accentText : colors.textMuted}>
                    {ENCRYPTION_LABELS[encryption]}
                  </AppText>
                  <Icon name="chevronRight" size={14} color={colors.textMuted} />
                </View>
              }
            />
          ) : null}
          <Row label="Tanca la sessió" icon="signOut" onPress={askSignOut} />
          <Row label="Elimina el compte" icon="deleteAccount" onPress={askDeleteAccount} danger last />
        </Section>
      ) : null}

      <Section title="Aparença">
        <View style={styles.groupPadded}>
          <SegmentedControl
            accessibilityLabel="Aparença"
            value={settings.appearance}
            onChange={(appearance) => updateSettings({ appearance })}
            options={APPEARANCE_OPTIONS}
          />
        </View>
      </Section>

      {remindersSupported ? (
        <Section title="Recordatoris">
          {__DEV__ ? <Row label="Prova un recordatori (5 s)" icon="bell" onPress={testReminder} /> : null}
          <Row
            label="Avisa'm el dia límit"
            icon="bell"
            last
            right={
              <Switch
                value={settings.reminders && reminderPermission === 'granted'}
                onValueChange={(next) => toggleReminders(next).then(checkPermission)}
                accessibilityLabel="Avisa'm el dia de la data límit"
                trackColor={{ true: colors.success, false: colors.surfaceMuted }}
              />
            }
          />
        </Section>
      ) : null}
      {remindersSupported ? (
        <AppText variant="small" color={colors.textMuted} style={styles.footnote}>
          {reminderPermission === 'denied'
            ? 'Les notificacions estan desactivades als ajustos del dispositiu.'
            : 'A les 10:00 del dia acordat, si encara queda alguna cosa pendent.'}
        </AppText>
      ) : null}

      <Section title="Carteres">
        <Row
          label="Separa la targeta familiar"
          icon="wallet"
          last
          right={
            <Switch
              value={settings.wallets}
              onValueChange={(wallets) => updateSettings({ wallets })}
              accessibilityLabel="Separa els deutes de la targeta familiar"
              trackColor={{ true: colors.success, false: colors.surfaceMuted }}
            />
          }
        />
      </Section>
      <AppText variant="small" color={colors.textMuted} style={styles.footnote}>
        {settings.wallets
          ? 'Cada moviment és Personal o Família. Tria a dalt de cada pantalla quina cartera vols veure.'
          : 'Porta per separat els deutes dels teus diners i els de la targeta familiar compartida.'}
      </AppText>

      <Section title="Dades">
        <Row label="Exporta a CSV" icon="export" onPress={exportCsv} />
        <Row label="Carrega dades d'exemple" icon="receipt" onPress={askLoadSample} />
        <Row label="Esborra totes les dades" icon="trash" onPress={() => askErase(!!session)} danger last />
      </Section>

      <Section title="Informació">
        <Row label="Política de privacitat" icon="lock" onPress={() => router.push('/privacitat')} last />
      </Section>

      <AppText variant="small" color={colors.textMuted} style={{ textAlign: 'center' }}>
        Ovia {Constants.expoConfig?.version ?? ''}
      </AppText>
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
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
}));
