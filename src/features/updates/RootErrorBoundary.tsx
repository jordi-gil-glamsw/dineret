import type { ErrorBoundaryProps } from 'expo-router';
import type { ComponentType } from 'react';

/** Native: no root error boundary, so behaviour is unchanged. See RootErrorBoundary.web.tsx. */
export const RootErrorBoundary: ComponentType<ErrorBoundaryProps> | undefined = undefined;
