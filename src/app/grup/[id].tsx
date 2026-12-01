import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { MovementRow } from '@/components/MovementRow';
import { EmptyState, ListGroup, Screen, SectionHeader } from '@/components/Screen';
import { WalletSwitcher } from '@/components/WalletSwitcher';
import { sortNewestFirst } from '@/domain/balances';
import { formatShortDate } from '@/domain/dates';
import { expenseShares, groupBalances, groupNet, groupShareMessage, ME, myNetEffect } from '@/domain/groups';
import { formatMoney } from '@/domain/money';
import { canCrossSettle } from '@/domain/settlement';
import type { GroupExpense } from '@/domain/types';
import { getLocaleTag } from '@/i18n/core';
import { t } from '@/i18n/messages/group';
import { t as ts } from '@/i18n/messages/settlement';
import { shareText } from '@/lib/dialogs';
import { useBalances, useContacts, useExpenses, useGroup, useMovements } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { balanceColor, radius, space } from '@/theme/tokens';

function ExpenseRow({ expense, payerName, net }: { expense: GroupExpense; payerName: string; net: number }) {
  const colors = useColors();
  const styles = useStyles();
  const people = expense.participantIds.length + (expense.includesMe ? 1 : 0);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/despesa', params: { id: expense.id } })}
      accessibilityRole="button"
      accessibilityHint={t('openExpenseHint')}
      style={({ pressed }) => [styles.expense, pressed && { opacity: 0.7 }]}>
      <View style={styles.expenseIcon}>
        <Icon name="receipt" size={18} color={colors.textMuted} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {expense.concept}
        </AppText>
        <AppText variant="small" color={colors.textMuted} numberOfLines={1}>
          {t('expenseMeta', { date: formatShortDate(expense.date), amount: formatMoney(expense.amountCents), payer: payerName, count: people })}
          {expense.split === 'exact' ? t('byAmounts') : ''}
        </AppText>
      </View>
      <AppText variant="amount" color={balanceColor(net, colors)}>
        {formatMoney(net, { sign: 'always', currency: false })}
      </AppText>
    </Pressable>
  );
}

type Member = { id: string; name: string; total: number; fromGroup: number };

function MemberRow({ member, groupId }: { member: Member; groupId: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { id, name, total, fromGroup } = member;
  const label = fromGroup > 0 ? t('memberOwesYou') : fromGroup < 0 ? t('memberYouOwe') : t('memberSettled');
  // Two sibling pressables (not nested): the row opens the person, the pill settles.
  return (
    <View style={styles.member}>
      <Pressable
        onPress={() => router.push({ pathname: '/persona/[id]', params: { id } })}
        accessibilityRole="button"
        accessibilityLabel={t('memberA11y', { name, status: label, amount: formatMoney(fromGroup, { sign: 'never' }) })}
        style={({ pressed }) => [styles.memberMain, pressed && { opacity: 0.75 }]}>
        <Avatar name={name} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="small" color={colors.textMuted} numberOfLines={1}>
            {t('totalBalance', { amount: formatMoney(total, { sign: 'always' }) })}
          </AppText>
        </View>
      </Pressable>
      <View style={styles.memberRight}>
        <AppText variant="amount" color={balanceColor(fromGroup, colors)}>
          {fromGroup === 0 ? '0,00' : formatMoney(fromGroup, { sign: 'always', currency: false })}
        </AppText>
        {fromGroup !== 0 ? (
          <Pressable
            onPress={() => router.push({ pathname: '/pagament/[id]', params: { id, grup: groupId } })}
            accessibilityRole="button"
            accessibilityLabel={t('settleA11y', { name })}
            hitSlop={6}
            style={({ pressed }) => [styles.settle, pressed && { opacity: 0.7 }]}>
            <Icon name="check" size={12} color={colors.onAccent} />
            <AppText variant="small" color={colors.onAccent} style={{ fontWeight: '600' }}>
              {t('settle')}
            </AppText>
          </Pressable>
        ) : (
          <AppText variant="small" color={colors.textMuted}>
            {t('memberSettled')}
          </AppText>
        )}
      </View>
    </View>
  );
}

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  const contacts = useContacts();
  const allExpenses = useExpenses();
  const movements = useMovements();
  const balances = useBalances();
  const colors = useColors();
  const styles = useStyles();

  const names = useMemo(() => new Map(contacts.map((c) => [c.id, c.name])), [contacts]);
  const exists = useMemo(() => (cid: string) => names.has(cid), [names]);
  const expenses = useMemo(
    () =>
      allExpenses
        .filter((e) => e.groupId === id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [allExpenses, id],
  );
  const payments = useMemo(() => movements.filter((m) => m.kind === 'payment' && m.groupId === id), [movements, id]);
  const fromGroup = useMemo(() => groupBalances(expenses, payments, exists), [expenses, payments, exists]);
  const stats = useMemo(() => {
    let total = 0;
    let mine = 0;
    for (const e of expenses) {
      total += e.amountCents;
      mine += expenseShares(e).get(ME) ?? 0;
    }
    return { total, mine, net: groupNet(fromGroup) };
  }, [expenses, fromGroup]);

  if (!group) {
    return (
      <Screen topInset={false}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState title={t('notFoundTitle')} message={t('notFoundMessage')} />
      </Screen>
    );
  }

  // Members, plus anyone still pending from the group who is no longer a member.
  const memberIds = [...new Set([...group.memberIds, ...[...fromGroup].filter(([, v]) => v !== 0).map(([cid]) => cid)])];
  const members: Member[] = memberIds
    .filter((m) => names.has(m))
    .map((m) => ({ id: m, name: names.get(m)!, total: balances.get(m) ?? 0, fromGroup: fromGroup.get(m) ?? 0 }))
    .sort((a, b) => Math.abs(b.fromGroup) - Math.abs(a.fromGroup) || a.name.localeCompare(b.name, getLocaleTag()));

  const payerName = (e: GroupExpense) => (e.paidBy === null ? t('youPaid') : t('paidBy', { name: (names.get(e.paidBy) ?? '—').split(' ')[0] }));
  const share = () => shareText(groupShareMessage(group.name, expenses, fromGroup, (cid) => names.get(cid)));

  return (
    <Screen topInset={false}>
      <Stack.Screen
        options={{
          title: group.name,
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/editar-grup', params: { id: group.id } })}
              accessibilityRole="button"
              accessibilityLabel={t('editA11y', { name: group.name })}
              hitSlop={8}
              style={Platform.OS === 'web' ? { paddingHorizontal: space.lg } : undefined}>
              <AppText variant="bodyStrong" color={colors.accentText}>
                {t('edit')}
              </AppText>
            </Pressable>
          ),
        }}
      />

      <WalletSwitcher />

      {/* Hero card: tinted with the brand lime, like the home's net balance. */}
      <View style={styles.card}>
        <AppText
          variant="captionStrong"
          color={stats.net > 0 ? colors.heroOwedToMe : stats.net < 0 ? colors.heroIOwe : colors.heroMuted}>
          {stats.net > 0 ? t('heroOwedToMe') : stats.net < 0 ? t('heroIOwe') : t('heroSettled')}
        </AppText>
        <AppText variant="amountLarge" color={colors.heroText} style={{ fontSize: 46, lineHeight: 52 }}>
          {formatMoney(stats.net, { sign: 'never' })}
        </AppText>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <AppText variant="small" color={colors.heroMuted}>
              {t('totalSpent')}
            </AppText>
            <AppText variant="bodyStrong" color={colors.heroText}>
              {formatMoney(stats.total)}
            </AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="small" color={colors.heroMuted}>
              {t('yourShare')}
            </AppText>
            <AppText variant="bodyStrong" color={colors.heroText}>
              {formatMoney(stats.mine)}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('newExpense')}
          icon="add"
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/despesa', params: { grup: group.id } })}
        />
        <Button label={t('share')} icon="share" variant="secondary" style={{ flex: 1 }} onPress={share} />
      </View>

      {/* Only worth it when someone owes me and I owe someone else: otherwise "Liquida" per person is enough. */}
      {canCrossSettle(fromGroup) ? (
        <Button
          label={ts('entry')}
          icon="payment"
          variant="secondary"
          accessibilityHint={ts('entryHint')}
          onPress={() => router.push({ pathname: '/liquidacio/[id]', params: { id: group.id } })}
        />
      ) : null}

      <SectionHeader title={t('people')} />
      {members.length > 0 ? (
        <ListGroup>
          {members.map((m) => (
            <MemberRow key={m.id} member={m} groupId={group.id} />
          ))}
        </ListGroup>
      ) : null}
      <AppText variant="small" color={colors.textFaint}>
        {t('peopleHint')}
      </AppText>

      <SectionHeader title={t('expenses')} />
      {expenses.length === 0 ? (
        <EmptyState title={t('emptyTitle')} message={t('emptyMessage')} />
      ) : (
        <ListGroup>
          {expenses.map((e) => (
            <ExpenseRow key={e.id} expense={e} payerName={payerName(e)} net={myNetEffect(e, exists)} />
          ))}
        </ListGroup>
      )}

      {payments.length > 0 ? (
        <>
          <SectionHeader title={t('payments')} />
          <ListGroup>
            {sortNewestFirst(payments).map((m) => (
              <MovementRow
                key={m.id}
                movement={m}
                subtitle={`${formatShortDate(m.date)} · ${names.get(m.contactId) ?? '—'}`}
                onPress={() => router.push({ pathname: '/moviment/[id]', params: { id: m.id } })}
              />
            ))}
          </ListGroup>
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    padding: space.xl,
    borderRadius: radius.xxl,
    backgroundColor: colors.hero,
    borderWidth: 1,
    borderColor: colors.heroBorder,
    gap: space.sm,
  },
  stats: { flexDirection: 'row', gap: space.lg, marginTop: space.sm },
  stat: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', gap: space.sm },
  expense: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  expenseIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  memberMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  memberRight: { alignItems: 'flex-end', gap: 4 },
  settle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
}));
