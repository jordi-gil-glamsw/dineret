import { StyleSheet, View } from 'react-native';

import { avatarTint, useColors } from '@/theme/theme';

import { AppText } from './AppText';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Initials on a soft tint picked from the name, so each person keeps their colour. */
export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  const colors = useColors();
  const [bg, fg] = avatarTint(name, colors);
  return (
    <View
      style={[styles.box, { width: size, height: size, borderRadius: size * 0.33, backgroundColor: bg }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden>
      <AppText variant={size >= 48 ? 'bodyStrong' : 'captionStrong'} color={fg}>
        {initials(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
