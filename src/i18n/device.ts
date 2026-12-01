import { getLocales, useLocales } from 'expo-localization';

import { getLocale, resolveLocale, setLocale, type Locale } from './core';

// Applied at import time so module-level code and the first render already use the right language.
// Follows the device's language preference order; English if none of them is supported.
setLocale(resolveLocale(getLocales().map((l) => l.languageTag)));

/**
 * Follows the device language while the app runs (Android can change it without a restart;
 * on iOS changing it from Settings relaunches the app). Returns the active locale so the root
 * layout can remount the tree when it changes.
 */
export function useDeviceLocale(): Locale {
  const locales = useLocales();
  const locale = resolveLocale(locales.map((l) => l.languageTag));
  if (locale !== getLocale()) setLocale(locale);
  return locale;
}
