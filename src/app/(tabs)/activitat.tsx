import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { describeMovement, MovementRow, openMovement } from '@/components/MovementRow';
import { EmptyState, ListGroup, Screen } from '@/components/Screen';
import { WalletSwitcher } from '@/components/WalletSwitcher';
import { monthSummary, sortNewestFirst } from '@/domain/balances';
import { formatDayHeading, formatMonth } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import type { Movement } from '@/domain/types';
import { t } from '@/i18n/messages/activity';
import { useContacts, useMovements } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, space, touchTarget } from '@/theme/tokens';

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <AppText variant="small" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="heading" color={color} style={{ fontSize: 21 }}>
        {value}
      </AppText>
    </View>
  );
}

export default function ActivityScreen() {
  const movements = useMovements();
  const contacts = useContacts();
  const colors = useColors();
  const styles = useStyles();
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });

  const shift = (delta: number) =>
    setCursor(({ year, month }) => {
      const index = year * 12 + (month - 1) + delta;
      return { year: Math.floor(index / 12), month: (index % 12) + 1 };
    });

  const names = useMemo(() => new Map(contacts.map((c) => [c.id, c.name])), [contacts]);
  const summary = useMemo(() => monthSummary(movements, cursor.year, cursor.month), [movements, cursor]);

  const groups = useMemo(() => {
    const prefix = `${cursor.year}-${String(cursor.month).padStart(2, '0')}`;
    const byDay = new Map<string, Movement[]>();
    for (const m of sortNewestFirst(movements.filter((m) => m.date.startsWith(prefix)))) {
      const list = byDay.get(m.date) ?? [];
      list.push(m);
      byDay.set(m.date, list);
    }
    return [...byDay.entries()];
  }, [movements, cursor]);

  return (
    <Screen title={t('title')}>
      <WalletSwitcher />
      <View style={styles.monthNav}>
        <Pressable onPress={() => shift(-1)} accessibilityRole="button" accessibilityLabel={t('previousMonth')} style={styles.navButton}>
          <Icon name="back" size={18} color={colors.textMuted} />
        </Pressable>
        <AppText variant="bodyStrong" accessibilityRole="header">
          {formatMonth(cursor.year, cursor.month)}
        </AppText>
        <Pressable onPress={() => shift(1)} accessibilityRole="button" accessibilityLabel={t('nextMonth')} style={styles.navButton}>
          <Icon name="chevronRight" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        <Stat label={t('newOwedToMe')} value={formatMoney(summary.newOwedToMe)} color={colors.owedToMe} />
        <Stat label={t('newIOwe')} value={formatMoney(summary.newIOwe)} color={colors.iOwe} />
        <Stat label={t('receivedBack')} value={formatMoney(summary.receivedBack)} />
        <Stat label={t('paidBack')} value={formatMoney(summary.paidBack)} />
      </View>

      {groups.length === 0 ? (
        <EmptyState title={t('emptyTitle')} message={t('emptyMessage')} />
      ) : (
        groups.map(([day, items]) => (
          <View key={day}>
            <AppText variant="overline" color={colors.textMuted} accessibilityRole="header" style={styles.day}>
              {formatDayHeading(day)}
            </AppText>
            <ListGroup>
              {items.map((m) => (
                <MovementRow
                  key={m.id}
                  movement={m}
                  subtitle={`${names.get(m.contactId) ?? '—'} · ${describeMovement(m).toLowerCase()}`}
                  onPress={() => openMovement(m)}
                />
              ))}
            </ListGroup>
          </View>
        ))
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    flexGrow: 1,
    flexBasis: '45%',
    padding: 14,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    gap: space.xs,
  },
  day: { marginTop: space.sm, marginBottom: space.xs },
}));
