import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FieldGroup, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { PoweredByGlam } from '@/components/PoweredByGlam';
import { SheetHeader } from '@/components/SheetHeader';
import { AppleButton } from '@/features/account/AppleButton';
import { GoogleButton } from '@/features/account/GoogleButton';
import { AuthCancelled, authErrorMessage, sendEmailCode, verifyEmailCode } from '@/features/account/auth';
import { signInWithApple, signInWithGoogle } from '@/features/account/oauth';
import { t } from '@/i18n/messages/account';
import { completeOnboarding, readState } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space, sheetMaxWidth } from '@/theme/tokens';

type Step = 'choose' | 'email' | 'code';

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
const isCode = (s: string) => /^\d{6,10}$/.test(s.trim());

/** Sign in / create account sheet: Apple (iOS), Google, or email with a one-time code. */
export default function AccountSheet() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Read when the sheet opens: opened from Ajustos it just closes, from the welcome screen it goes home.
  const [openedOnboarded] = useState(() => readState().onboarded);

  const finish = () => {
    Keyboard.dismiss();
    if (openedOnboarded) {
      router.back();
    } else {
      completeOnboarding();
      router.replace('/');
    }
  };

  const run = async (action: () => Promise<void>, onDone?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onDone?.();
    } catch (e) {
      if (!(e instanceof AuthCancelled)) setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // On web, Google leaves the page; the session is picked up when the app loads again.
  const google = () => run(signInWithGoogle, Platform.OS === 'web' ? undefined : finish);
  const apple = () => run(signInWithApple, finish);
  const sendCode = () => run(() => sendEmailCode(email), () => setStep('code'));
  const verify = () => run(() => verifyEmailCode(email, code), finish);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.lg }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={t('title')} onCancel={() => router.back()} />

      {step === 'choose' ? (
        <>
          <View style={styles.hero}>
            <Image source={require('../../assets/images/logo.svg')} style={styles.logo} contentFit="contain" accessibilityElementsHidden />
            <AppText variant="largeTitle" accessibilityRole="header" style={styles.center}>
              {t('heroTitle')}
            </AppText>
            <AppText variant="body" color={colors.textMuted} style={[styles.center, styles.lead]}>
              {t('heroLead')}
            </AppText>
          </View>

          <View style={styles.actions}>
            <AppleButton onPress={apple} disabled={busy} />
            <GoogleButton onPress={google} disabled={busy} />

            <View style={styles.divider} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={styles.rule} />
              <AppText variant="small" color={colors.textFaint}>
                {t('or')}
              </AppText>
              <View style={styles.rule} />
            </View>

            <Button label={t('withEmail')} variant="secondary" icon="mail" onPress={() => setStep('email')} disabled={busy} />
          </View>
        </>
      ) : (
        <View style={styles.intro}>
          <AppText variant="largeTitle" accessibilityRole="header">
            {step === 'code' ? t('checkEmail') : t('withEmail')}
          </AppText>
          <AppText variant="body" color={colors.textMuted}>
            {step === 'code'
              ? t('codeSent', { email: email.trim() })
              : t('codeExplain')}
          </AppText>
        </View>
      )}

      {step === 'email' ? (
        <View style={styles.actions}>
          <FieldGroup>
            <TextField
              label={t('email')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => isEmail(email) && sendCode()}
              autoFocus
              last
            />
          </FieldGroup>
          <Button label={t('sendCode')} onPress={sendCode} disabled={busy || !isEmail(email)} />
          <Button label={t('otherOptions')} variant="ghost" onPress={() => setStep('choose')} disabled={busy} />
        </View>
      ) : null}

      {step === 'code' ? (
        <View style={styles.actions}>
          <TextInput
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
            placeholder="000000"
            placeholderTextColor={colors.textFaint}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={10}
            accessibilityLabel={t('verificationCode')}
            autoFocus
            style={styles.codeInput}
          />
          <Button label={t('signIn')} onPress={verify} disabled={busy || !isCode(code)} />
          <Button label={t('resendCode')} variant="ghost" onPress={sendCode} disabled={busy} />
          <Button
            label={t('changeEmail')}
            variant="ghost"
            onPress={() => {
              setCode('');
              setStep('email');
            }}
            disabled={busy}
          />
        </View>
      ) : null}

      {error ? (
        <AppText variant="caption" color={colors.danger} accessibilityRole="alert" style={styles.center}>
          {error}
        </AppText>
      ) : null}

      <View style={styles.note}>
        <Icon name="lock" size={14} color={colors.textFaint} style={styles.noteIcon} />
        <AppText variant="small" color={colors.textMuted} style={styles.noteText}>
          {t('privacyNote')}
        </AppText>
      </View>

      <PoweredByGlam variant="stacked" style={styles.glam} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  // Centered column on wide (web) windows; full width on phones.
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  intro: { gap: space.sm },
  hero: { alignItems: 'center', gap: space.md, paddingTop: space.lg },
  logo: { width: 84, height: 84, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, marginBottom: space.sm },
  lead: { maxWidth: 420 },
  actions: { gap: space.md },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.xs },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingHorizontal: space.xs },
  noteIcon: { marginTop: 1 },
  noteText: { flex: 1 },
  center: { textAlign: 'center' },
  // 32 below the form (the column gap adds 20); 24 above the bottom edge with the touch area's slack.
  glam: { alignSelf: 'center', marginTop: space.md },
  codeInput: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 36,
    letterSpacing: 8,
    textAlign: 'center',
    paddingVertical: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    fontVariant: ['tabular-nums'],
  },
}));
