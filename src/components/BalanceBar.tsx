import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme/theme';

/**
 * Horizontal split bar: share owed to me (blue) vs share I owe (orange).
 * `onHero` uses the hero-card colours.
 */
export function BalanceBar({ owedToMe, iOwe, height = 10, onHero }: { owedToMe: number; iOwe: number; height?: number; onHero?: boolean }) {
  const colors = useColors();
  const total = owedToMe + iOwe;
  const r = height / 2;
  return (
    <View
      style={[styles.track, { height, borderRadius: r, backgroundColor: onHero ? colors.heroTrack : colors.surfaceMuted }]}
      accessibilityElementsHidden
      importantForAccessibility="no">
      {total > 0 ? (
        <>
          {owedToMe > 0 ? <View style={{ flex: owedToMe, borderRadius: r, backgroundColor: onHero ? colors.heroOwedToMe : colors.owedToMe }} /> : null}
          {iOwe > 0 ? <View style={{ flex: iOwe, borderRadius: r, backgroundColor: onHero ? colors.heroIOwe : colors.iOwe }} /> : null}
        </>
      ) : null}
    </View>
  );
}

/** Progress bar (returned / total). */
export function ProgressBar({ ratio, color, onHero }: { ratio: number; color?: string; onHero?: boolean }) {
  const colors = useColors();
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <View
      style={[styles.track, { height: 8, borderRadius: 4, backgroundColor: onHero ? colors.heroTrack : colors.surfaceMuted }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={{ width: `${pct}%`, borderRadius: 4, backgroundColor: color ?? (onHero ? colors.heroProgress : colors.accent) }} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', overflow: 'hidden', gap: 3 },
});
