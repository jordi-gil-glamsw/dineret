// Must run first: sets the app language from the device before any other module renders text.
import { useDeviceLocale } from '@/i18n/device';
// Crash reports start before anything else can fail (no-op without EXPO_PUBLIC_SENTRY_DSN).
import { initSentry, wrapRoot } from '@/lib/sentry';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';

import { EncryptionGate } from '@/features/encryption/EncryptionGate';
import { ReminderManager } from '@/features/reminders/ReminderManager';
import { RootErrorBoundary } from '@/features/updates/RootErrorBoundary';
import { useWebUpdateCheck } from '@/features/updates/webUpdates';
import { useOnboarded, useSettings } from '@/store/store';
import { SyncManager } from '@/sync/SyncManager';
import { LOCALE_TAGS } from '@/i18n/core';
import { useColors, useScheme } from '@/theme/theme';
import { fonts, type ColorScheme, type Palette } from '@/theme/tokens';

initSentry();
SplashScreen.preventAutoHideAsync();

/** The stack's base screen. Without it, a cold start could fall back to /compte. */
export const unstable_settings = { anchor: '(tabs)' };

/** Web only: reloads into a newer deploy when an old tab fails to load a route. Undefined on native. */
export const ErrorBoundary = RootErrorBoundary;

function navigationTheme(scheme: ColorScheme, colors: Palette): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accentText,
      background: colors.bg,
      card: colors.bg,
      text: colors.text,
      border: colors.border,
    },
  };
}

function sheetOptions(colors: Palette) {
  return {
    presentation: 'formSheet',
    headerShown: false,
    sheetGrabberVisible: true,
    sheetCornerRadius: 28,
    contentStyle: { backgroundColor: colors.bg },
  } as const;
}

/**
 * Native only: tells the OS which scheme the app uses, so system UI drawn outside React
 * (tab bar, form sheets, alerts, date pickers, keyboard) matches the user's choice in Ajustos.
 */
function useNativeAppearance(): void {
  const { appearance } = useSettings();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  }, [appearance]);
}

const noSubscribe = () => () => {};

/**
 * False on the server and while hydrating, true afterwards. The data lives on the device
 * (localStorage on the web), so the server can only render an empty shell: rendering the app
 * after hydration keeps the first client render identical to the server HTML.
 */
function useIsClient(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
  });
  const locale = useDeviceLocale();
  const onboarded = useOnboarded();
  const isClient = useIsClient();
  useWebUpdateCheck();
  const ready = (fontsLoaded || fontError !== null) && isClient;
  useNativeAppearance();
  const scheme = useScheme();
  const colors = useColors();
  const theme = useMemo(() => navigationTheme(scheme, colors), [scheme, colors]);
  const sheet = sheetOptions(colors);

  useEffect(() => {
    // Root view behind the screens (visible during transitions and keyboard animations).
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  useEffect(() => {
    // The server renders a generic shell; tell the browser the real language once on the client.
    if (Platform.OS === 'web') document.documentElement.lang = LOCALE_TAGS[locale];
  }, [locale]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SyncManager />
      <ReminderManager />
        {/* Keyed on the language: text is read from the i18n module, not from props, so a change
            of device language (Android, while running) has to remount the screens. */}
        <Stack
          key={locale}
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerTitleStyle: { fontFamily: fonts.bodySemiBold },
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: colors.bg },
          }}>
          {/* Not guarded: on a cold start at "/" a guarded (tabs) made the navigator fall back to
              its first screen (/compte). The tab layouts redirect to /benvinguda themselves. */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Protected guard={onboarded} redirectTo="/benvinguda">
            <Stack.Screen name="persona/[id]" options={{ title: '' }} />
            <Stack.Screen name="nou" options={{ ...sheet, sheetAllowedDetents: [1] }} />
            <Stack.Screen name="pagament/[id]" options={{ ...sheet, sheetAllowedDetents: [0.85, 1] }} />
            <Stack.Screen name="liquidacio/[id]" options={{ ...sheet, sheetAllowedDetents: [0.85, 1] }} />
            <Stack.Screen name="moviment/[id]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
            <Stack.Screen name="recurrent/[id]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
            <Stack.Screen name="tiquet/[name]" options={{ presentation: 'fullScreenModal', headerShown: false, contentStyle: { backgroundColor: '#000' } }} />
            <Stack.Screen name="contacte/[id]" options={{ ...sheet, sheetAllowedDetents: [0.5, 1] }} />
            <Stack.Screen name="grup/[id]" options={{ title: '' }} />
            <Stack.Screen name="editar-grup" options={{ ...sheet, sheetAllowedDetents: [1] }} />
            <Stack.Screen name="despesa" options={{ ...sheet, sheetAllowedDetents: [1] }} />
            <Stack.Screen name="importar-csv" options={{ ...sheet, sheetAllowedDetents: [1] }} />
          </Stack.Protected>
          <Stack.Protected guard={!onboarded} redirectTo="/">
            <Stack.Screen name="benvinguda" options={{ headerShown: false }} />
          </Stack.Protected>
          {/* Public: the stores and the web link straight to /privacitat. */}
          <Stack.Screen name="privacitat" options={{ headerShown: false }} />
          <Stack.Screen name="compte" options={{ ...sheet, sheetAllowedDetents: [1] }} />
          <Stack.Screen name="xifratge" options={{ ...sheet, sheetAllowedDetents: [1] }} />
          <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        </Stack>
      {/* After the navigator, so it covers every screen. */}
      <EncryptionGate />
    </ThemeProvider>
  );
}

export default wrapRoot(RootLayout);
