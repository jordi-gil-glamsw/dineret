/**
 * Privacy policy, built from the app's own texts (src/i18n/messages/privacy.ts in the app) so the
 * website and the app always say the same thing. Only the "This website" section is landing-only.
 *
 * Encryption is live in production (EXPO_PUBLIC_ENCRYPTION=1), so its sentence is always included.
 * If that ever changes, drop `storageEncryption` below.
 */
import { setLocale } from '../../../src/i18n/core.ts';
import { t as appText } from '../../../src/i18n/messages/privacy.ts';
import type { Locale } from './locales';

type Key = Parameters<typeof appText>[0];

/** The app's i18n reads a module-level locale; set it and read in the same synchronous call. */
function text(locale: Locale, key: Key, params?: Record<string, string>): string {
  setLocale(locale);
  return appText(key, params);
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export type Block = { p: string } | { ul: string[] };
export type Section = { title: string; blocks: Block[] };
export type Policy = {
  intro: string;
  sections: Section[];
  contactTitle: string;
  contact: (email: string, controller: string) => string;
};

/** Landing-only section about the website itself. */
const website: Record<Locale, Section> = {
  ca: {
    title: 'Aquest web',
    blocks: [
      {
        p: 'Aquest web informatiu no fa servir galetes, analítica ni seguiment, i les tipografies se serveixen des del mateix web, sense passar per tercers. S’allotja a Cloudflare, que pot tractar dades tècniques de les visites (com l’adreça IP) per servir-lo i protegir-lo.',
      },
    ],
  },
  es: {
    title: 'Esta web',
    blocks: [
      {
        p: 'Esta web informativa no usa cookies, analítica ni seguimiento, y las tipografías se sirven desde la propia web, sin pasar por terceros. Se aloja en Cloudflare, que puede tratar datos técnicos de las visitas (como la dirección IP) para servirla y protegerla.',
      },
    ],
  },
  en: {
    title: 'This website',
    blocks: [
      {
        p: 'This informational website uses no cookies, analytics or tracking, and its fonts are served from the site itself, not from third parties. It’s hosted on Cloudflare, which may process technical data about visits (such as IP addresses) to serve and protect it.',
      },
    ],
  },
};

function build(locale: Locale): Policy {
  const s = (key: Key) => escape(text(locale, key));
  const linkAepd = (html: string) => html.replace('aepd.es', '<a href="https://www.aepd.es">aepd.es</a>');

  return {
    intro: s('intro'),
    sections: [
      { title: s('essentialsTitle'), blocks: [{ ul: [s('essentials1'), s('essentials2'), s('essentials3'), s('essentials4')] }] },
      {
        title: s('dataTitle'),
        blocks: [
          { p: s('dataIntro') },
          { ul: [s('data1'), s('data2'), s('data3')] },
          { p: s('dataNoAccess') },
          { p: s('dataAccountIntro') },
          { ul: [s('dataAccount')] },
          { p: s('dataThirdParties') },
        ],
      },
      {
        title: s('storageTitle'),
        blocks: [
          {
            ul: [
              `<strong>${s('storageDeviceLead')}</strong> ${s('storageDevice')}`,
              `<strong>${s('storageCloudLead')}</strong> ${s('storageCloud')}${s('storageEncryption')}`,
            ],
          },
        ],
      },
      {
        title: s('sharingTitle'),
        blocks: [{ p: s('sharingIntro') }, { ul: [s('sharing1'), s('sharing2'), s('sharing3')] }, { p: s('sharingNoOne') }],
      },
      { title: s('permissionsTitle'), blocks: [{ ul: [s('permissions1')] }] },
      {
        title: s('rightsTitle'),
        blocks: [{ ul: [s('rights1'), s('rights2'), s('rights3'), s('rights4')] }, { p: linkAepd(s('rightsComplaint')) }],
      },
      { title: s('retentionTitle'), blocks: [{ p: s('retention') }] },
      { title: s('minorsTitle'), blocks: [{ p: s('minors') }] },
      website[locale],
      { title: s('changesTitle'), blocks: [{ p: s('changes') }] },
    ],
    contactTitle: s('contactTitle'),
    contact: (email, controller) =>
      `${controller ? escape(text(locale, 'contactController', { name: controller })) : ''}${s('contactWrite')} <a href="mailto:${escape(email)}">${escape(email)}</a>.`,
  };
}

export const policies: Record<Locale, Policy> = { ca: build('ca'), es: build('es'), en: build('en') };
