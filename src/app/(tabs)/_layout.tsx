import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { t } from '@/i18n/messages/tabs';
import { useOnboarded } from '@/store/store';
import { useColors } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

/** Native tab bar: UITabBar on iOS (Liquid Glass on iOS 26+), Material bottom navigation on Android. */
export default function TabsLayout() {
  const onboarded = useOnboarded();
  const colors = useColors();
  if (!onboarded) return <Redirect href="/benvinguda" />;
  return (
    <NativeTabs
      backgroundColor={colors.surfaceRaised}
      tintColor={colors.text}
      // Android draws the lime indicator pill behind the selected icon; iOS has none.
      iconColor={{ default: colors.textMuted, selected: Platform.OS === 'android' ? colors.onAccent : colors.text }}
      indicatorColor={colors.accent}
      labelStyle={{
        default: { color: colors.textMuted, fontFamily: fonts.bodySemiBold },
        selected: { color: colors.text, fontFamily: fonts.bodySemiBold },
      }}>
      {/* iOS adds its own top inset to the first tab's ScrollView on top of Screen's safe-area
          padding (double top margin). Screen already handles every inset, so opt out here. */}
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>{t('home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="persones">
        <NativeTabs.Trigger.Label>{t('people')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="grups">
        <NativeTabs.Trigger.Label>{t('groups')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.3', selected: 'person.3.fill' }} md="groups" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="activitat">
        <NativeTabs.Trigger.Label>{t('activity')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ajustos">
        <NativeTabs.Trigger.Label>{t('settings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
