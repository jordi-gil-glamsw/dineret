import { Link, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type PressableStateCallbackType } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { BalanceBar, ProgressBar } from '@/components/BalanceBar';
import { Button } from '@/components/Button';
import { WalletSwitcher } from '@/components/WalletSwitcher';
import { Icon } from '@/components/Icon';
import { MovementRow, openMovement } from '@/components/MovementRow';
import { balanceLabel } from '@/components/PersonRow';
import { ListGroup } from '@/components/Screen';
import { settlementProgress, sortNewestFirst } from '@/domain/balances';
import { formatShortDate, todayISO } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { upcomingDueDates } from '@/domain/reminders';
import type { Movement } from '@/domain/types';
import { t } from '@/i18n/messages/desktop';
import { t as tHome } from '@/i18n/messages/home';
import { useContactsWithBalance, useMovements, useTotals } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { balanceColor, fonts, radius, space } from '@/theme/tokens';

/** Accent- and case-insensitive search ("marti" finds "Martí"). */
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const hoverable = (state: PressableStateCallbackType) => Boolean((state as { hovered?: boolean }).hovered);

type Person = ReturnType<typeof useContactsWithBalance>[number];

/**
 * Desktop web home (design "B · Web escriptori"): summary cards, a people table and a
 * detail panel for the selected person. The selection lives in the URL (?p=<id>).
 */
export function DesktopHome() {
  const totals = useTotals();
  const people = useContactsWithBalance();
  const movements = useMovements();
  const { p: selectedParam } = useLocalSearchParams<{ p?: string }>();
  const [query, setQuery] = useState('');
  const colors = useColors();
  const styles = useStyles();
  const today = todayISO();

  const byContact = useMemo(() => {
    const map = new Map<string, Movement[]>();
    for (const m of sortNewestFirst(movements)) {
      const list = map.get(m.contactId) ?? [];
      list.push(m);
      map.set(m.contactId, list);
    }
    return map;
  }, [movements]);

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return q ? people.filter((p) => normalize(p.name).includes(q)) : people;
  }, [people, query]);

  const selected = people.find((p) => p.id === selectedParam) ?? people.find((p) => p.balance !== 0) ?? people[0];
  const select = (id: string) => router.setParams({ p: id });

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.toolbar}>
        <View style={styles.search}>
          <Icon name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('searchPerson')}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t('searchPerson')}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.toolbarActions}>
          <Button
            label={t('recordPayment')}
            variant="secondary"
            disabled={!selected || selected.balance === 0}
            onPress={() => selected && router.push({ pathname: '/pagament/[id]', params: { id: selected.id } })}
          />
          <Button
            label={t('newEntry')}
            icon="add"
            onPress={() =>
              router.push({ pathname: '/nou', params: selected ? { contactId: selected.id } : {} })
            }
          />
        </View>
      </View>

      <View style={styles.walletSwitcher}>
        <WalletSwitcher />
      </View>

      {/* Hero card: tinted with the brand lime, like the mobile home. */}
      <View style={styles.hero}>
        <View style={styles.heroNet}>
          <AppText variant="captionStrong" color={colors.heroMuted}>
            {tHome('netBalance')}
          </AppText>
          <AppText variant="hero" color={colors.heroText}>
            {formatMoney(totals.net, { sign: 'always' })}
          </AppText>
          <BalanceBar owedToMe={totals.owedToMe} iOwe={totals.iOwe} height={8} onHero />
        </View>
        <View style={styles.heroSplit}>
          <View style={styles.heroSplitItem}>
            <AppText variant="caption" color={colors.heroMuted}>
              {t('owedToMeCount', { count: totals.peopleOwingMe })}
            </AppText>
            <AppText variant="amountLarge" color={colors.heroOwedToMe}>
              {formatMoney(totals.owedToMe)}
            </AppText>
          </View>
          <View style={styles.heroSplitItem}>
            <AppText variant="caption" color={colors.heroMuted}>
              {t('iOweCount', { count: totals.peopleIOwe })}
            </AppText>
            <AppText variant="amountLarge" color={colors.heroIOwe}>
              {formatMoney(totals.iOwe)}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.columns}>
        <View style={[styles.panel, styles.tablePanel]}>
          <AppText variant="heading" accessibilityRole="header" style={styles.panelTitle}>
            {t('people')}
          </AppText>
          {people.length === 0 ? (
            <EmptyTable />
          ) : (
            <View accessibilityRole="list">
              <View style={[styles.tr, styles.thead]}>
                <AppText variant="captionStrong" color={colors.textMuted} style={styles.colName}>
                  {t('colName')}
                </AppText>
                <AppText variant="captionStrong" color={colors.textMuted} style={styles.colLast}>
                  {t('colLast')}
                </AppText>
                <AppText variant="captionStrong" color={colors.textMuted} style={styles.colDue}>
                  {t('colDue')}
                </AppText>
                <AppText variant="captionStrong" color={colors.textMuted} style={styles.colAmount}>
                  {t('colBalance')}
                </AppText>
              </View>
              {visible.map((p) => (
                <PersonTableRow
                  key={p.id}
                  person={p}
                  last={byContact.get(p.id)?.[0]?.concept}
                  due={upcomingDueDates(byContact.get(p.id) ?? [], p.id, p.balance, today)[0]}
                  selected={p.id === selected?.id}
                  onPress={() => select(p.id)}
                />
              ))}
              {visible.length === 0 ? (
                <AppText variant="caption" color={colors.textMuted} style={styles.noResults}>
                  {t('noMatch', { query: query.trim() })}
                </AppText>
              ) : null}
            </View>
          )}
        </View>

        {selected ? <DetailPanel person={selected} movements={byContact.get(selected.id) ?? []} today={today} /> : null}
      </View>
    </ScrollView>
  );
}

function PersonTableRow({ person, last, due, selected, onPress }: {
  person: Person;
  last?: string;
  due?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={t('rowA11y', {
        name: person.name,
        label: balanceLabel(person.balance),
        amount: formatMoney(person.balance, { sign: 'never' }),
      })}
      style={(state) => [
        styles.tr,
        styles.row,
        (selected || hoverable(state)) && { backgroundColor: selected ? colors.surfaceMuted : colors.surfaceMuted + '80' },
      ]}>
      <View style={[styles.colName, styles.nameCell]}>
        <Avatar name={person.name} size={32} />
        <AppText variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
          {person.name}
        </AppText>
      </View>
      <AppText variant="body" color={colors.textMuted} numberOfLines={1} style={styles.colLast}>
        {last ?? '—'}
      </AppText>
      <AppText variant="body" color={due ? colors.text : colors.textMuted} style={styles.colDue}>
        {due ? formatShortDate(due) : '—'}
      </AppText>
      <AppText variant="amount" color={balanceColor(person.balance, colors)} style={styles.colAmount}>
        {person.balance === 0 ? t('settledShort') : formatMoney(person.balance, { sign: 'always' })}
      </AppText>
    </Pressable>
  );
}

function DetailPanel({ person, movements, today }: { person: Person; movements: Movement[]; today: string }) {
  const progress = useMemo(() => settlementProgress(movements, person.id), [movements, person.id]);
  const due = upcomingDueDates(movements, person.id, person.balance, today)[0];
  const firstName = person.name.split(' ')[0];
  const theyOwe = person.balance > 0;
  const colors = useColors();
  const styles = useStyles();

  return (
    <View style={[styles.panel, styles.detail]} accessibilityLabel={t('detailA11y', { name: person.name })}>
      <View style={styles.detailHeader}>
        <Avatar name={person.name} size={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="heading" numberOfLines={1}>
            {person.name}
          </AppText>
          <Link href={{ pathname: '/persona/[id]', params: { id: person.id } }}>
            <AppText variant="captionStrong" color={colors.accentText}>
              {t('openProfile')}
            </AppText>
          </Link>
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <AppText variant="caption" color={colors.textMuted}>
          {person.balance === 0 ? t('allSettled') : theyOwe ? t('theyOwe') : t('youOwe')}
        </AppText>
        <AppText variant="amountLarge" color={balanceColor(person.balance, colors)}>
          {formatMoney(Math.abs(person.balance))}
        </AppText>
      </View>

      {progress && (progress.returned > 0 || due) ? (
        <View style={{ gap: space.sm }}>
          <ProgressBar ratio={progress.ratio} />
          <View style={styles.progressLabels}>
            <AppText variant="small" color={colors.textMuted}>
              {t('returned', { amount: formatMoney(progress.returned) })}
            </AppText>
            {due ? (
              <AppText variant="small" color={colors.textMuted}>
                {t('dueOn', { date: formatShortDate(due) })}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={{ gap: space.md }}>
        {movements.length > 0 ? (
          <ListGroup>
            {movements.slice(0, 8).map((m) => (
              <MovementRow key={m.id} movement={m} onPress={() => openMovement(m)} />
            ))}
          </ListGroup>
        ) : null}
        {movements.length > 8 ? (
          <Link href={{ pathname: '/persona/[id]', params: { id: person.id } }}>
            <AppText variant="captionStrong" color={colors.accentText}>
              {t('seeAllEntries', { count: movements.length })}
            </AppText>
          </Link>
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        {person.balance !== 0 ? (
          <Button
            label={theyOwe ? t('collectFrom', { name: firstName }) : t('payTo', { name: firstName })}
            icon="payment"
            onPress={() => router.push({ pathname: '/pagament/[id]', params: { id: person.id } })}
          />
        ) : null}
        <Button
          label={t('addEntry')}
          variant="secondary"
          icon="add"
          onPress={() => router.push({ pathname: '/nou', params: { contactId: person.id } })}
        />
      </View>
    </View>
  );
}

function EmptyTable() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <AppText variant="heading">{t('emptyTitle')}</AppText>
      <AppText variant="caption" color={colors.textMuted} style={{ textAlign: 'center' }}>
        {t('emptyMessage')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  walletSwitcher: { maxWidth: 420 },
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 40, paddingTop: 28, paddingBottom: 40, gap: space.xxl, maxWidth: 1400, width: '100%', alignSelf: 'center' },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, justifyContent: 'space-between', alignItems: 'center' },
  search: {
    flexGrow: 1,
    flexBasis: 260,
    maxWidth: 420,
    height: 44,
    borderRadius: radius.md - 2,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  searchInput: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.bodyMedium, fontSize: 15, height: '100%' },
  toolbarActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  hero: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: space.xxl,
    padding: space.xxl,
    borderRadius: radius.xxl,
    backgroundColor: colors.hero,
    borderWidth: 1,
    borderColor: colors.heroBorder,
  },
  heroNet: { flexGrow: 1.4, flexBasis: 320, gap: space.md },
  heroSplit: { flexGrow: 1, flexBasis: 320, flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  heroSplitItem: { flexGrow: 1, flexBasis: 140, gap: space.xs },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl, alignItems: 'flex-start' },
  panel: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tablePanel: { flexGrow: 3, flexBasis: 480, minWidth: 0, paddingVertical: space.sm },
  panelTitle: { marginHorizontal: space.xl, marginTop: space.md, marginBottom: space.sm },
  tr: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl },
  thead: { paddingVertical: 10 },
  row: { paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  colName: { flex: 3, minWidth: 0 },
  nameCell: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  colLast: { flex: 3, minWidth: 0 },
  colDue: { flex: 1.4 },
  colAmount: { flex: 1.6, textAlign: 'right' },
  noResults: { paddingHorizontal: space.xl, paddingVertical: space.lg },
  detail: { flexGrow: 2, flexBasis: 320, minWidth: 300, maxWidth: 460, padding: space.xl, gap: space.xl },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: 48, paddingHorizontal: space.xl },
}));
