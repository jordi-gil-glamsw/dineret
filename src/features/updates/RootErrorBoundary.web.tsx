import * as Sentry from '@sentry/react-native';
import { ErrorBoundary as DefaultErrorBoundary, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';

import { reloadIfNewVersion } from './webUpdates';

/**
 * Root error boundary on web. A tab left open across a deploy can fail to load a route chunk that
 * the new deploy no longer has; if a newer deploy is live, reload into it. Otherwise show
 * expo-router's default error screen. The error goes to Sentry first.
 */
export function RootErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => {
    // The boundary catches the error before Sentry's global handler sees it (no-op without a DSN).
    Sentry.captureException(props.error);
    void reloadIfNewVersion();
  }, [props.error]);
  return <DefaultErrorBoundary {...props} />;
}
