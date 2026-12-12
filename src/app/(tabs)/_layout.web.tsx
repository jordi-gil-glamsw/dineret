import { Redirect } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppLogo } from '@/components/AppLogo';
import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { PoweredByGlam } from '@/components/PoweredByGlam';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { t as tTabs } from '@/i18n/messages/tabs';
import { safeBottom } from '@/lib/safeArea';
import { useOnboarded } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space } from '@/theme/tokens';

/**
 * Web tab layout (iOS/Android use NativeTabs in _layout.tsx).
 * One navigator for every width; only its presentation changes:
 * a sidebar on desktop, a bottom bar on narrow (phone) browsers.
 */

const TABS: { name: string; href: '/' | '/persones' | '/grups' | '/activitat' | '/ajustos'; label: 'home' | 'people' | 'groups' | 'activity' | 'settings'; icon: IconName }[] = [
  { name: 'index', href: '/', label: 'home', icon: 'home' },
  { name: 'persones', href: '/persones', label: 'people', icon: 'people' },
  { name: 'grups', href: '/grups', label: 'groups', icon: 'group' },
  { name: 'activitat', href: '/activitat', label: 'activity', icon: 'chart' },
  { name: 'ajustos', href: '/ajustos', label: 'settings', icon: 'settings' },
];

type ItemProps = Omit<TabTriggerSlotProps, 'ref'> & { label: string; icon: IconName; compact?: boolean };

function NavItem({ label, icon, compact, isFocused, ...pressable }: ItemProps) {
  const colors = useColors();
  const styles = useStyles();
  const color = isFocused ? colors.text : colors.textMuted;
  return (
    <Pressable
      {...pressable}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return [
          compact ? styles.bottomItem : styles.sideItem,
          !compact && (isFocused || hovered) && { backgroundColor: isFocused ? colors.surfaceMuted : colors.surface },
        ];
      }}>
      {compact ? (
        <View style={[styles.pill, isFocused && { backgroundColor: colors.accent }]}>
          <Icon name={icon} size={22} color={isFocused ? colors.onAccent : color} />
        </View>
      ) : (
        <Icon name={icon} size={20} color={color} />
      )}
      <AppText variant={compact ? 'small' : 'bodyStrong'} color={color}>
        {label}
      </AppText>
    </Pressable>
  );
}

export default function WebTabsLayout() {
  const desktop = useIsDesktop();
  const insets = useSafeAreaInsets();
  const onboarded = useOnboarded();
  const styles = useStyles();
  if (!onboarded) return <Redirect href="/benvinguda" />;

  const triggers = (compact: boolean) =>
    TABS.map((t) => (
      <TabTrigger key={t.name} name={t.name} asChild>
        <NavItem label={tTabs(t.label)} icon={t.icon} compact={compact} />
      </TabTrigger>
    ));

  return (
    <Tabs style={[styles.root, desktop && styles.row]}>
      {desktop ? (
        <View style={styles.sidebar} accessibilityRole="tablist">
          <View style={styles.brandRow}>
            <AppLogo size={30} />
            <AppText style={styles.brand}>dineret</AppText>
          </View>
          <View style={styles.sideItems}>{triggers(false)}</View>
          <PoweredByGlam variant="inline" style={styles.glam} />
        </View>
      ) : null}

      <View style={styles.main}>
        <TabSlot style={styles.slot} />
      </View>

      {!desktop ? (
        <View style={[styles.bottomBar, { paddingBottom: safeBottom(insets.bottom) }]} accessibilityRole="tablist">
          {triggers(true)}
        </View>
      ) : null}

      {/* Route declarations; the visible triggers above reference them by name. */}
      <TabList style={styles.hidden}>
        {TABS.map((t) => (
          <TabTrigger key={t.name} name={t.name} href={t.href} />
        ))}
      </TabList>
    </Tabs>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row' },
  main: { flex: 1, minWidth: 0, minHeight: 0 },
  // TabSlot's own container doesn't shrink (flexShrink 0, basis auto): it would grow as tall as
  // the screen's content, so the screen's ScrollView never has anything to scroll. Keep it at the
  // height of `main` instead.
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
  hidden: { display: 'none' },
  sidebar: {
    width: 240,
    paddingTop: 28,
    // "Powered by Glam" sits 24 from the bottom edge (Glam Apps badge guide).
    paddingBottom: space.xxl - (44 - 16) / 2,
    paddingHorizontal: space.xl,
    gap: 28,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, paddingLeft: space.md },
  brand: { fontFamily: fonts.displayBold, fontSize: 26, letterSpacing: -0.5, color: colors.text },
  sideItems: { gap: space.xs },
  // Pinned to the foot, left edge in line with the menu icons.
  glam: { marginTop: 'auto', alignSelf: 'flex-start', marginLeft: space.md },
  sideItem: {
    height: 44,
    borderRadius: radius.md - 2,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceRaised,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  bottomItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: space.sm },
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
}));
