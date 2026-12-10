import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppLogo } from '@/components/AppLogo';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PoweredByGlam } from '@/components/PoweredByGlam';
import { cloudEnabled } from '@/features/account/session';
import { t } from '@/i18n/messages/welcome';
import { safeBottom } from '@/lib/safeArea';
import { completeOnboarding, loadSampleData } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';

// "Powered by Glam" sits 24 above the safe area; its touch area already adds 8 below the artwork.
const GLAM_BOTTOM = space.lg;

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.xl, paddingBottom: safeBottom(insets.bottom, GLAM_BOTTOM) }]}>
      <View style={styles.brand}>
        <AppLogo size={30} />
        <AppText variant="title">dineret</AppText>
      </View>

      <View style={styles.hero}>
        <AppText variant="hero" accessibilityRole="header">
          {t('heroLine1')}{'\n'}
          <AppText variant="hero" color={colors.iOwe}>
            {t('heroLine2')}
          </AppText>
        </AppText>
        <AppText variant="body" color={colors.textMuted} style={styles.lead}>
          {t('lead')}
        </AppText>
      </View>

      <View style={styles.actions}>
        <Button label={t('start')} onPress={completeOnboarding} />
        <Button
          label={t('trySample')}
          variant="secondary"
          onPress={() => {
            loadSampleData();
            completeOnboarding();
          }}
        />
        {cloudEnabled ? (
          <Button label={t('haveAccount')} variant="ghost" onPress={() => router.push('/compte')} />
        ) : null}
        <AppText variant="small" color={colors.textMuted} style={styles.note}>
          {cloudEnabled
            ? t('noteCloud')
            : t('noteLocal')}
        </AppText>
      </View>

      <PoweredByGlam variant="stacked" style={styles.glam} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.xxl, alignItems: 'center' },
  brand: { alignSelf: 'stretch', maxWidth: 520, width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  hero: { flex: 1, justifyContent: 'center', gap: space.xl, width: '100%', maxWidth: 520 },
  lead: { fontSize: 16, lineHeight: 24 },
  actions: { gap: space.sm, width: '100%', maxWidth: 520 },
  note: { textAlign: 'center', marginTop: space.sm },
  glam: { marginTop: space.xxxl },
}));
