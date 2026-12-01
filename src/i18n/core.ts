/**
 * Minimal, dependency-free i18n core. Pure TypeScript (no React Native imports) so domain code
 * and its Node tests can use it. The device language is applied by `src/i18n/device.ts`.
 *
 * Messages live in `src/i18n/messages/<namespace>.ts`, each defined with `defineMessages`, which
 * returns a typed `t` for that namespace:
 *
 *   export const t = defineMessages({
 *     ca: { title: 'Ajustos', people: { one: '{count} persona', other: '{count} persones' } },
 *     es: { title: 'Ajustes', people: { one: '{count} persona', other: '{count} personas' } },
 *     en: { title: 'Settings', people: { one: '{count} person', other: '{count} people' } },
 *   });
 *   t('title'); t('people', { count: 3 });
 */

export const LOCALES = ['ca', 'es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Used when the device language is not one of LOCALES. */
export const FALLBACK_LOCALE: Locale = 'en';

/** BCP 47 tags for Intl APIs and `lang` attributes. */
export const LOCALE_TAGS: Record<Locale, string> = { ca: 'ca-ES', es: 'es-ES', en: 'en-GB' };

let current: Locale = FALLBACK_LOCALE;
const listeners = new Set<(locale: Locale) => void>();

export function getLocale(): Locale {
  return current;
}

export function getLocaleTag(): string {
  return LOCALE_TAGS[current];
}

export function setLocale(locale: Locale): void {
  if (locale === current) return;
  current = locale;
  for (const listener of listeners) listener(locale);
}

export function subscribeLocale(listener: (locale: Locale) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function supportedLocale(languageTag: string | null | undefined): Locale | null {
  const code = languageTag?.toLowerCase().split(/[-_]/)[0] ?? '';
  return (LOCALES as readonly string[]).includes(code) ? (code as Locale) : null;
}

/**
 * Picks the first supported language from the device's preference list (codes or tags such as
 * "es", "es-MX", "ca-ES-valencia"), and English when none of them is supported.
 */
export function resolveLocale(preferred: readonly (string | null | undefined)[]): Locale {
  for (const tag of preferred) {
    const locale = supportedLocale(tag);
    if (locale) return locale;
  }
  return FALLBACK_LOCALE;
}

/** Catalan, Spanish and English share the same plural rule: one for 1, other for the rest. */
export type Plural = { one: string; other: string };
export type Message = string | Plural;
export type Params = Record<string, string | number>;

type Shape<T extends Record<string, Message>> = { [K in keyof T]: T[K] extends string ? string : Plural };

function interpolate(text: string, params: Params | undefined): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function defineMessages<const T extends Record<string, Message>>(messages: {
  ca: T;
  es: Shape<T>;
  en: Shape<T>;
}) {
  function t(key: keyof T & string, params?: Params): string {
    const message: Message = messages[current][key] ?? messages[FALLBACK_LOCALE][key];
    if (typeof message === 'string') return interpolate(message, params);
    const count = Number(params?.count ?? 0);
    return interpolate(count === 1 ? message.one : message.other, params);
  }
  /**
   * The text of a key in every language (e.g. to recognise a CSV exported in another language).
   * Plural messages give both forms.
   */
  function all(key: keyof T & string): string[] {
    return LOCALES.flatMap((locale) => {
      const message: Message = messages[locale][key];
      return typeof message === 'string' ? [message] : [message.one, message.other];
    });
  }
  return Object.assign(t, { all });
}
