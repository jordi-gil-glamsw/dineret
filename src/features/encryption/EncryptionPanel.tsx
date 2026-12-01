import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { SheetHeader } from '@/components/SheetHeader';
import { useEncryptionStatus } from '@/crypto/encryption';
import { formatRecoveryCode } from '@/crypto/envelope';
import { useSession } from '@/features/account/session';
import { askSignOut } from '@/features/account/askSignOut';
import { beginNewCode, beginSetup, resetAndBeginSetup, unlock, type PendingCode } from '@/features/encryption/flows';
import { t } from '@/i18n/messages/encryption';
import { t as tc } from '@/i18n/messages/common';
import { t as ts } from '@/i18n/messages/settings';
import { confirm, shareText } from '@/lib/dialogs';
import { syncNow } from '@/sync/sync';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space, sheetMaxWidth } from '@/theme/tokens';

/**
 * Showing a new code, then checking it was saved, before it takes effect.
 * reset: after "I lost the code" the cloud data and key are already deleted, so the flow can't
 * be left until the new code is set up (leaving would stop the sync with no key to resume it).
 */
type NewCode = { pending: PendingCode; step: 'show' | 'check'; purpose: 'setup' | 'replace' | 'reset' };

const lastGroup = (code: string) => code.slice(-4);

type Props = {
  /**
   * Full-screen lock (EncryptionGate) instead of the Ajustos sheet: it can't be dismissed, only
   * left by unlocking, starting over or signing out. onFlow tells the gate a new code is being
   * shown, so it stays up after a reset turns the status to 'off'.
   */
  gate?: { onFlow(active: boolean): void };
};

/** Set up, unlock, or replace the recovery code of the account's encryption. */
export function EncryptionPanel({ gate }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const session = useSession();
  const userId = session?.user.id;
  const status = useEncryptionStatus(userId);
  const [newCode, setNewCode] = useState<NewCode | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // The status comes from the sync: make sure one has run.
  useEffect(() => {
    if (userId && status === 'unknown') void syncNow();
  }, [userId, status]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const onFlow = gate?.onFlow;
  useEffect(() => {
    onFlow?.(newCode !== null);
  }, [onFlow, newCode]);

  const show = (pending: PendingCode, purpose: NewCode['purpose']) => {
    setInput('');
    setDone(null);
    setNewCode({ pending, step: 'show', purpose });
  };

  const gated = gate !== undefined;

  if (!userId) {
    return (
      <Shell gated={gated}>
        <Intro title={t('title')} text={t('signInFirst')} />
      </Shell>
    );
  }

  // ── A new code: show it, then check it was saved ──
  if (newCode) {
    const { pending, step, purpose } = newCode;
    if (step === 'show') {
      return (
        <Shell gated={gated} onCancel={purpose === 'reset' ? null : () => setNewCode(null)}>
          <Intro
            title={t('yourCodeTitle')}
            text={t('yourCodeText')}
          />
          <View style={styles.codeBox}>
            <AppText selectable style={styles.code} accessibilityLabel={t('codeA11y', { code: pending.code.split('').join(' ') })}>
              {pending.code}
            </AppText>
          </View>
          <Warning text={t('nobodyElse')} />
          <View style={styles.actions}>
            <Button label={t('saveOrShare')} variant="secondary" icon="share" onPress={() => shareText(t('shareText', { code: pending.code }))} />
            <Button label={t('saved')} onPress={() => setNewCode({ ...newCode, step: 'check' })} />
          </View>
        </Shell>
      );
    }

    const matches = input.trim().toUpperCase() === lastGroup(pending.code);
    const commit = () =>
      run(async () => {
        const result = await pending.commit();
        setNewCode(null);
        if (result === 'exists') {
          setError(t('otherDeviceEnabled'));
          return;
        }
        setDone(purpose === 'replace' ? t('replacedDone') : t('enabledDone'));
      });
    return (
      <Shell gated={gated} onCancel={() => setNewCode({ ...newCode, step: 'show' })} cancelLabel={tc('back')}>
        <Intro title={t('checkTitle')} text={t('checkText')} />
        <TextInput
          value={input}
          onChangeText={(text) => setInput(text.replace(/[^0-9a-z]/gi, '').slice(0, 4))}
          placeholder="XXXX"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel={t('checkA11y')}
          autoFocus
          style={styles.codeInput}
        />
        <Button
          label={purpose === 'replace' ? t('useThisCode') : t('enable')}
          onPress={commit}
          disabled={busy || !matches}
        />
        <ErrorText text={error} />
      </Shell>
    );
  }

  // ── Status ──
  let body: ReactNode;
  if (status === 'unknown') {
    body = <ActivityIndicator color={colors.textMuted} style={{ marginTop: space.xxl }} />;
  } else if (status === 'unavailable') {
    body = <Intro title={t('title')} text={t('unavailable')} />;
  } else if (status === 'off') {
    body = (
      <>
        <Intro
          title={t('offTitle')}
          text={t('offText')}
        />
        <Warning text={t('offWarning')} />
        <Button
          label={t('enable')}
          icon="lock"
          disabled={busy}
          onPress={async () => {
            const ok = await confirm(
              t('enableConfirmTitle'),
              t('enableConfirmMessage'),
              t('enableConfirmAction'),
            );
            if (ok) await run(async () => show(await beginSetup(userId), 'setup'));
          }}
        />
      </>
    );
  } else if (status === 'locked') {
    const code = formatRecoveryCode(input);
    body = (
      <>
        <Intro
          title={t('lockedTitle')}
          text={t('lockedText')}
        />
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel={t('recoveryCode')}
          style={[styles.codeInput, styles.codeInputLong]}
        />
        <Button
          label={t('unlock')}
          onPress={() =>
            run(async () => {
              if (!code || !(await unlock(userId, code))) throw new Error(t('wrongCode'));
              setInput('');
              setDone(t('unlocked'));
            })
          }
          disabled={busy || !code}
        />
        <Button
          label={t('lostCode')}
          variant="ghost"
          disabled={busy}
          onPress={async () => {
            const ok = await confirm(
              t('resetTitle'),
              t('resetMessage'),
              t('resetAction'),
              true,
            );
            if (ok) await run(async () => show(await resetAndBeginSetup(userId), 'reset'));
          }}
        />
      </>
    );
  } else {
    body = (
      <>
        <Intro
          title={t('onTitle')}
          text={t('onText')}
        />
        <Button
          label={t('newCode')}
          variant="secondary"
          disabled={busy}
          onPress={async () => {
            const ok = await confirm(
              t('newCodeTitle'),
              t('newCodeMessage'),
              t('continue'),
            );
            if (ok) await run(async () => show(await beginNewCode(userId), 'replace'));
          }}
        />
      </>
    );
  }

  // The gate has nothing to go back to: its way out is signing out (e.g. the wrong account).
  return (
    <Shell
      gated={gated}
      onCancel={gated ? () => void askSignOut() : undefined}
      cancelLabel={gated ? ts('signOut') : undefined}>
      {body}
      {done ? (
        <AppText variant="caption" color={colors.success} accessibilityRole="alert" style={styles.center}>
          {done}
        </AppText>
      ) : null}
      <ErrorText text={error} />
    </Shell>
  );
}

function Shell({
  children,
  gated,
  onCancel = () => router.back(),
  cancelLabel,
}: {
  children: ReactNode;
  gated: boolean;
  /** null: no way out of this step. */
  onCancel?: (() => void) | null;
  cancelLabel?: string;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + space.xl },
        // A sheet starts below the status bar; the full-screen gate doesn't.
        gated && { paddingTop: insets.top + space.sm },
      ]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={t('title')} onCancel={onCancel ?? undefined} cancelLabel={cancelLabel} />
      {children}
    </ScrollView>
  );
}

function Intro({ title, text }: { title: string; text: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.intro}>
      <AppText variant="largeTitle" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="body" color={colors.textMuted}>
        {text}
      </AppText>
    </View>
  );
}

function Warning({ text }: { text: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.warning}>
      <Icon name="lock" size={14} color={colors.textMuted} style={styles.warningIcon} />
      <AppText variant="small" color={colors.textMuted} style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}

function ErrorText({ text }: { text: string | null }) {
  const colors = useColors();
  const styles = useStyles();
  return text ? (
    <AppText variant="caption" color={colors.danger} accessibilityRole="alert" style={styles.center}>
      {text}
    </AppText>
  ) : null;
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  intro: { gap: space.sm },
  actions: { gap: space.md },
  center: { textAlign: 'center' },
  codeBox: { padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center' },
  code: { fontFamily: fonts.display, fontSize: 20, lineHeight: 30, letterSpacing: 1.5, textAlign: 'center', fontVariant: ['tabular-nums'] },
  warning: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingHorizontal: space.xs },
  warningIcon: { marginTop: 1 },
  codeInput: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 28,
    letterSpacing: 6,
    textAlign: 'center',
    paddingVertical: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  codeInputLong: { fontSize: 17, letterSpacing: 1 },
}));
