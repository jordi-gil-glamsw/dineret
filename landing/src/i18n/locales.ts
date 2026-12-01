export const locales = ['ca', 'es', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'ca';

export type PageKey = 'home' | 'privacy' | 'support';

/** Localised URL of every page. Catalan is the default locale and has no prefix. */
export const routes: Record<PageKey, Record<Locale, string>> = {
  home: { ca: '/', es: '/es/', en: '/en/' },
  privacy: { ca: '/privacitat/', es: '/es/privacidad/', en: '/en/privacy/' },
  support: { ca: '/suport/', es: '/es/soporte/', en: '/en/support/' },
};

export const localeNames: Record<Locale, string> = { ca: 'Català', es: 'Español', en: 'English' };

/** BCP 47 tags for <html lang>, hreflang and number formatting. */
export const localeTags: Record<Locale, string> = { ca: 'ca-ES', es: 'es-ES', en: 'en' };

export function formatMoney(cents: number, locale: Locale, signed = false): string {
  const text = new Intl.NumberFormat(localeTags[locale], {
    style: 'currency',
    currency: 'EUR',
    signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(cents / 100);
  // Intl uses a hyphen-minus; a real minus sign reads better next to figures.
  return text.replace('-', '−');
}

export function formatDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTags[locale], { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}
