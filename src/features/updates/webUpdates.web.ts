import { useEffect } from 'react';

/**
 * Keeps an open web app on the latest deploy. A tab or a home-screen web app can stay open for
 * days and would never load a new deploy on its own; it could also ask for a lazily loaded route
 * chunk of the old deploy. scripts/export-web.mjs stamps each export with a build id, inlined here
 * and served at /version.json; when they differ, a newer deploy is live and the page reloads.
 */

/** Undefined in `expo start` and in exports not made with scripts/export-web.mjs: checks are off. */
const CURRENT_BUILD_ID = process.env.EXPO_PUBLIC_WEB_BUILD_ID;
const RELOADED_FOR_KEY = 'pagaret:reloadedForBuild';
const MIN_CHECK_INTERVAL_MS = 60_000;

let lastCheck = 0;

async function fetchLatestBuildId(): Promise<string | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const buildId = (body as { buildId?: unknown } | null)?.buildId;
    return typeof buildId === 'string' ? buildId : null;
  } catch {
    return null;
  }
}

/**
 * Reloads the page if a newer deploy is live. Returns true when a reload was started.
 * Reloads at most once per build id per tab, so a stale cache can never cause a reload loop.
 */
export async function reloadIfNewVersion(): Promise<boolean> {
  if (!CURRENT_BUILD_ID) return false;
  lastCheck = Date.now();
  const latest = await fetchLatestBuildId();
  if (!latest || latest === CURRENT_BUILD_ID) return false;
  try {
    if (sessionStorage.getItem(RELOADED_FOR_KEY) === latest) return false;
    sessionStorage.setItem(RELOADED_FOR_KEY, latest);
  } catch {}
  window.location.reload();
  return true;
}

/**
 * Checks for a new deploy whenever the app comes back to the foreground, so the reload never
 * interrupts someone who is using it. On a desktop, going back to a browser window that stayed
 * visible behind another app fires `focus` but not `visibilitychange`, so both are listened to.
 */
export function useWebUpdateCheck(): void {
  useEffect(() => {
    if (!CURRENT_BUILD_ID) return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastCheck < MIN_CHECK_INTERVAL_MS) return;
      void reloadIfNewVersion();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) check(); // restored from the back/forward cache
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);
}
