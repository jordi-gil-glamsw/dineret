import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  children: ReactNode;
  /** Large title shown at the top (tab screens). */
  title?: string;
  /** Element rendered at the right of the title row. */
  titleAccessory?: ReactNode;
  /** Element rendered before the title (e.g. the app logo on Inici). */
  titleLeading?: ReactNode;
  /** Respect the top safe area (Dynamic Island / status bar). False when a native header is shown. */
  topInset?: boolean;
};

/** Scrollable screen with safe-area aware padding and a max content width for tablets/web. */
export function Screen({ children, title, titleAccessory, titleLeading, topInset = true }: Props) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  return (
    <ScrollView
      style={styles.scroll}
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingTop: (topInset ? insets.top : 0) + space.lg, paddingBottom: insets.bottom + 96 },
      ]}>
      <View style={styles.inner}>
        {title ? (
          <View style={styles.titleRow}>
            <View style={styles.titleLead}>
              {titleLeading}
              <AppText variant="largeTitle" accessibilityRole="header">
                {title}
              </AppText>
            </View>
            {titleAccessory}
          </View>
        ) : null}
        {children}
      </View>
    </ScrollView>
  );
}

export function SectionHeader({ title, accessory }: { title: string; accessory?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {accessory}
    </View>
  );
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption" color={colors.textMuted} style={{ textAlign: 'center' }}>
        {message}
      </AppText>
      {action}
    </View>
  );
}

/**
 * Inset-grouped list: one card with hairline separators between its rows.
 * Rows (PersonRow, MovementRow…) draw no background of their own.
 */
export function ListGroup({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const rows = flatten(children);
  return (
    <View style={styles.group}>
      {rows.map((row, i) => (
        <View key={(isValidElement(row) && row.key) || i} style={[styles.groupRow, i > 0 && styles.groupDivider]}>
          {row}
        </View>
      ))}
    </View>
  );
}

/** Children without nulls, with fragments unwrapped. */
function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((c) =>
    isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment ? flatten(c.props.children) : [c],
  );
}

const useStyles = makeStyles((colors) => ({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 720, gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  titleLead: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.sm },
  empty: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xxxl,
    paddingHorizontal: space.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  groupRow: { paddingHorizontal: space.lg },
  groupDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
}));
