import Head from 'expo-router/head';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { features } from '@/config/features';
import { legal } from '@/config/legal';
import { formatShortDate } from '@/domain/dates';
import { t } from '@/i18n/messages/privacy';
import { useColors } from '@/theme/theme';
import { space } from '@/theme/tokens';

/**
 * Privacy policy. Public (no onboarding or account needed) so the stores and the web can link to
 * it directly: /privacitat. Keep it in line with what the app really does (see src/sync,
 * src/store and supabase/): when the data handling changes, update this text and legal.updatedAt.
 */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function P({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <AppText variant="body" color={colors.textMuted} style={styles.p}>
      {children}
    </AppText>
  );
}

function Item({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.item}>
      <AppText variant="body" color={colors.textMuted}>
        •
      </AppText>
      <AppText variant="body" color={colors.textMuted} style={styles.p}>
        {children}
      </AppText>
    </View>
  );
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function PrivacyScreen() {
  const colors = useColors();
  return (
    <Screen>
      <Head>
        <title>{t('metaTitle')}</title>
        <meta name="description" content={t('metaDescription')} />
      </Head>

      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('back')} style={styles.back} hitSlop={8}>
        <Icon name="back" size={16} color={colors.accentText} />
        <AppText variant="bodyStrong" color={colors.accentText}>
          Dineret
        </AppText>
      </Pressable>

      <View style={styles.header}>
        <AppText variant="largeTitle" accessibilityRole="header">
          {t('title')}
        </AppText>
        <AppText variant="caption" color={colors.textFaint}>
          {t('updated', { date: `${formatShortDate(legal.updatedAt)} ${legal.updatedAt.slice(0, 4)}` })}
        </AppText>
      </View>

      <P>{t('intro')}</P>

      <Section title={t('essentialsTitle')}>
        <Item>{t('essentials1')}</Item>
        <Item>{t('essentials2')}</Item>
        <Item>{t('essentials3')}</Item>
        <Item>{t('essentials4')}</Item>
      </Section>

      <Section title={t('dataTitle')}>
        <P>{t('dataIntro')}</P>
        <Item>{t('data1')}</Item>
        <Item>{t('data2')}</Item>
        <Item>{t('data3')}</Item>
        <P>{t('dataNoAccess')}</P>
        <P>{t('dataAccountIntro')}</P>
        <Item>{t('dataAccount')}</Item>
        <P>{t('dataThirdParties')}</P>
      </Section>

      <Section title={t('storageTitle')}>
        <Item>
          <AppText variant="bodyStrong" color={colors.text}>
            {t('storageDeviceLead')}
          </AppText>{' '}
          {t('storageDevice')}
        </Item>
        <Item>
          <AppText variant="bodyStrong" color={colors.text}>
            {t('storageCloudLead')}
          </AppText>{' '}
          {t('storageCloud')}
          {features.encryption ? t('storageEncryption') : ''}
        </Item>
      </Section>

      <Section title={t('sharingTitle')}>
        <P>{t('sharingIntro')}</P>
        <Item>{t('sharing1')}</Item>
        <Item>{t('sharing2')}</Item>
        <Item>{t('sharing3')}</Item>
        <Item>{t('sharing4')}</Item>
        <Item>{t('sharing5')}</Item>
        <P>{t('sharingNoOne')}</P>
      </Section>

      <Section title={t('permissionsTitle')}>
        <Item>{t('permissions1')}</Item>
      </Section>

      <Section title={t('rightsTitle')}>
        <Item>{t('rights1')}</Item>
        <Item>{t('rights2')}</Item>
        <Item>{t('rights3')}</Item>
        <Item>{t('rights4')}</Item>
        <P>{t('rightsComplaint')}</P>
      </Section>

      <Section title={t('retentionTitle')}>
        <P>{t('retention')}</P>
      </Section>

      <Section title={t('minorsTitle')}>
        <P>{t('minors')}</P>
      </Section>

      <Section title={t('changesTitle')}>
        <P>{t('changes')}</P>
      </Section>

      {legal.contactEmail ? (
        <Section title={t('contactTitle')}>
          <P>
            {legal.controllerName ? t('contactController', { name: legal.controllerName }) : ''}
            {t('contactWrite')}{' '}
            <AppText
              variant="body"
              color={colors.accentText}
              accessibilityRole="link"
              onPress={() => Linking.openURL(`mailto:${legal.contactEmail}`)}>
              {legal.contactEmail}
            </AppText>
            .
          </P>
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', minHeight: 44 },
  header: { gap: space.xs },
  section: { gap: space.sm, marginTop: space.sm },
  p: { flexShrink: 1 },
  item: { flexDirection: 'row', gap: space.sm, paddingRight: space.sm },
});
