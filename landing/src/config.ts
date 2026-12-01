/**
 * Site-wide settings. Fill these in before going live.
 *
 * - `site`: the public URL of the landing (used for canonical links, hreflang and the sitemap).
 *   Change it when you attach your own domain.
 * - `webAppUrl`: the Expo web app (EAS Hosting).
 * - `appStoreUrl` / `playStoreUrl`: leave null until the apps are published; the page then shows
 *   "coming soon" badges instead of links.
 * - Contact email, controller name and the policy date come from the app (src/config/legal.ts),
 *   so they're filled in in one place for both.
 */
import { legal } from '../../src/config/legal.ts';

export const config = {
  site: 'https://ovia.pages.dev',
  webAppUrl: 'https://jordi-gil-ovia.expo.app',
  appStoreUrl: null as string | null,
  playStoreUrl: null as string | null,
  contactEmail: legal.contactEmail as string,
  controllerName: legal.controllerName as string,
  privacyUpdatedAt: legal.updatedAt as string,
};
