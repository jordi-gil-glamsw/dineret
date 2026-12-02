import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';

import { useScheme } from '@/theme/theme';
import { radius, touchTarget } from '@/theme/tokens';

import { isAppleSignInAvailable } from './oauth';

/**
 * Apple's own button (required by the App Store guidelines): black on the light theme, white on
 * the dark one. Renders nothing where Sign in with Apple is unavailable (Android, old iOS).
 */
export function AppleButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const scheme = useScheme();
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    isAppleSignInAvailable().then((ok) => {
      if (!cancelled) setAvailable(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!available) return null;
  return (
    <AppleAuthentication.AppleAuthenticationButton
      // The native button keeps its style from the first render: remount it when the theme changes.
      key={scheme}
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        scheme === 'dark'
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={radius.lg}
      onPress={disabled ? () => {} : onPress}
      style={{ width: '100%', height: touchTarget + 8, opacity: disabled ? 0.4 : 1 }}
    />
  );
}
