import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { useColors } from '@/theme/theme';

/**
 * The app icon as a small tile, next to the "dineret" wordmark.
 * The hairline keeps the dark tile visible on the dark theme.
 */
export function AppLogo({ size = 34 }: { size?: number }) {
  const colors = useColors();
  return (
    <Image
      source={require('../../assets/images/logo.svg')}
      style={[styles.logo, { width: size, height: size, borderRadius: size * 0.225, borderColor: colors.border }]}
      contentFit="contain"
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}

const styles = StyleSheet.create({
  logo: { borderWidth: StyleSheet.hairlineWidth },
});
