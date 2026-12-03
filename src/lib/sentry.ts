// Crash and error reports (Sentry). Off unless EXPO_PUBLIC_SENTRY_DSN is set at build time.
//
// Pagaret encrypts the user's data end to end, so reports must never carry it. Everything that could
// hold names, amounts, concepts or notes stays off:
// - no PII (IP address, user), no screenshots, no view hierarchy, no session replay, no tracing;
// - breadcrumbs keep only navigation and network calls: touch breadcrumbs carry the pressed
//   element's label (a person's name and balance), console ones whatever was logged;
// - network breadcrumbs lose their query string, which may carry filters on ids.
// Reports keep the error, its stack, the route names, the device model and OS, and the app version.
import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Breadcrumb categories that can't carry the user's data. */
const KEPT_BREADCRUMBS = new Set(['navigation', 'xhr', 'fetch', 'app.lifecycle']);

function stripQuery(url: unknown): unknown {
  return typeof url === 'string' ? url.split('?')[0] : url;
}

export function initSentry(): void {
  if (!dsn || __DEV__) return;
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    reportAccessibilityIdentifier: false,
    enableUserInteractionTracing: false,
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeBreadcrumb(breadcrumb) {
      if (!breadcrumb.category || !KEPT_BREADCRUMBS.has(breadcrumb.category)) return null;
      if (breadcrumb.data?.url) breadcrumb.data = { ...breadcrumb.data, url: stripQuery(breadcrumb.data.url) };
      return breadcrumb;
    },
    beforeSend(event) {
      // Belt and braces: never send a user or request body, whatever an integration added.
      delete event.user;
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        event.request.url = stripQuery(event.request.url) as string | undefined;
        delete event.request.query_string;
      }
      return event;
    },
  });
}

/** Wraps the root component so native crashes and unhandled JS errors reach Sentry. */
export const wrapRoot: typeof Sentry.wrap = (component) => (dsn && !__DEV__ ? Sentry.wrap(component) : component);
