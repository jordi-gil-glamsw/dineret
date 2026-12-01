import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { ProgressBar } from '@/components/BalanceBar';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { MovementRow, openMovement } from '@/components/MovementRow';
import { RuleRow } from '@/components/RuleRow';
import { EmptyState, ListGroup, Screen, SectionHeader } from '@/components/Screen';
import { WalletSwitcher } from '@/components/WalletSwitcher';
import { balanceOf, settlementProgress, sortNewestFirst } from '@/domain/balances';
import { formatFieldDate, formatShortDate, todayISO } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { formatPhone } from '@/domain/phone';
import { isRuleActive } from '@/domain/recurring';
import { upcomingDueDates } from '@/domain/reminders';
import type { Movement, RecurringRule } from '@/domain/types';
import { inWallet } from '@/domain/wallets';
import { t } from '@/i18n/messages/person';
import { t as tr } from '@/i18n/messages/recurring';
import { confirm, shareText } from '@/lib/dialogs';
import {
  deleteContact,
  deleteMovement,
  skipOccurrence,
  stopRule,
  useContact,
  useMovements,
  useRecurringRules,
  useWalletView,
} from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

function buildShareMessage(name: string, balance: number, movements: Movement[]): string {
  const firstName = name.split(' ')[0];
  const amount = formatMoney(balance, { sign: 'never' });
  const head =
    balance > 0
      ? t('shareOwedToMe', { name: firstName, amount })
      : t('shareIOwe', { name: firstName, amount });
  const lines = sortNewestFirst(movements)
    .slice(0, 10)
    .map((m) => {
      const verb = m.kind === 'payment' ? t('sharePayment') : '';
      return `• ${formatShortDate(m.date)} · ${m.concept}${verb}: ${formatMoney(m.amountCents)}`;
    });
  return [head, ...lines].join('\n');
}

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const contact = useContact(id);
  const allMovements = useMovements();
  const allRules = useRecurringRules();
  const view = useWalletView();
  const colors = useColors();
  const styles = useStyles();

  const movements = useMemo(() => allMovements.filter((m) => m.contactId === id), [allMovements, id]);
  const balance = useMemo(() => balanceOf(allMovements, id), [allMovements, id]);
  const progress = useMemo(() => settlementProgress(allMovements, id), [allMovements, id]);
  const nextDue = useMemo(
    () => (id ? upcomingDueDates(movements, id, balance, todayISO())[0] : undefined),
    [movements, id, balance],
  );

  const today = todayISO();
  // Rules still going, of the wallet being viewed (stopped ones only live on in their debts).
  const rules = useMemo(
    () => allRules.filter((r) => r.contactId === id && inWallet(view, r) && isRuleActive(r, today)),
    [allRules, id, view, today],
  );

  if (!contact) {
    return (
      <Screen topInset={false}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState title={t('notFound')} message={t('notFoundMessage')} />
      </Screen>
    );
  }

  const label = balance > 0 ? t('owesYou') : balance < 0 ? t('youOwe') : t('settled');

  const onDeleteMovement = async (m: Movement) => {
    if (m.ruleId) {
      // A recurring debt: only this date goes away, the rule goes on.
      const title = tr('deleteOccurrenceTitle', { date: formatFieldDate(m.date) });
      if (await confirm(title, `«${m.concept}» · ${formatMoney(m.amountCents)}\n${tr('deleteOccurrenceMessage')}`, tr('deleteAction'), true)) {
        skipOccurrence(m.ruleId, m.date);
      }
      return;
    }
    if (await confirm(t('deleteMovementTitle'), `«${m.concept}» · ${formatMoney(m.amountCents)}`, t('deleteAction'), true)) {
      deleteMovement(m.id);
    }
  };

  const onStopRule = async (r: RecurringRule) => {
    if (await confirm(tr('stopTitle', { concept: r.concept }), tr('stopMessage'), tr('stop'), true)) stopRule(r.id);
  };

  const onDeleteContact = async () => {
    if (await confirm(t('deleteContactTitle', { name: contact.name }), t('deleteContactMessage'), t('deleteAction'), true)) {
      router.back();
      deleteContact(contact.id);
    }
  };

  return (
    <Screen topInset={false}>
      <Stack.Screen
        options={{
          title: contact.name,
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/contacte/[id]', params: { id: contact.id } })}
              accessibilityRole="button"
              accessibilityLabel={t('editName', { name: contact.name })}
              hitSlop={8}
              // Native headers add their own margin; the web header does not.
              style={Platform.OS === 'web' ? { paddingHorizontal: space.lg } : undefined}>
              <AppText variant="bodyStrong" color={colors.accentText}>
                {t('edit')}
              </AppText>
            </Pressable>
          ),
        }}
      />

      <WalletSwitcher />

      {/* Hero card: tinted with the brand lime in both modes. */}
      <View style={styles.hero}>
        <View style={styles.heroHead}>
          <Avatar name={contact.name} size={48} />
          <View style={styles.heroLabels}>
            <AppText variant="captionStrong" color={colors.heroMuted}>
              {label}
            </AppText>
            {contact.phone ? (
              <AppText variant="small" color={colors.heroMuted} selectable>
                {formatPhone(contact.phone)}
              </AppText>
            ) : null}
          </View>
        </View>
        <AppText
          variant="hero"
          color={balance > 0 ? colors.heroOwedToMe : balance < 0 ? colors.heroIOwe : colors.heroText}>
          {formatMoney(balance, { sign: 'never' })}
        </AppText>
        {progress ? (
          <View style={{ gap: space.sm }}>
            <ProgressBar ratio={progress.ratio} onHero />
            <View style={styles.progressLabels}>
              <AppText variant="small" color={colors.heroMuted}>
                {t('returned', { amount: formatMoney(progress.returned) })}
              </AppText>
              <AppText variant="small" color={colors.heroMuted}>
                {t('total', { amount: formatMoney(progress.total) })}
              </AppText>
            </View>
          </View>
        ) : null}
        {nextDue ? (
          <View style={styles.due}>
            <Icon name="calendar" size={16} color={colors.heroMuted} />
            <AppText variant="small" color={colors.heroMuted}>
              {t('dueDate', { date: formatShortDate(nextDue) })}
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label={balance > 0 ? t('collect') : t('pay')}
          icon="check"
          stacked
          disabled={balance === 0}
          style={styles.action}
          onPress={() => router.push({ pathname: '/pagament/[id]', params: { id: contact.id } })}
        />
        <Button
          label={t('add')}
          icon="add"
          stacked
          variant="secondary"
          style={styles.action}
          onPress={() => router.push({ pathname: '/nou', params: { contactId: contact.id } })}
        />
        <Button
          label={t('share')}
          icon="share"
          stacked
          variant="secondary"
          disabled={balance === 0}
          style={styles.action}
          onPress={() => shareText(buildShareMessage(contact.name, balance, movements))}
        />
      </View>

      {rules.length > 0 ? (
        <>
          <SectionHeader title={tr('section')} />
          <ListGroup>
            {rules.map((r) => (
              <RuleRow
                key={r.id}
                rule={r}
                today={today}
                onPress={() => router.push({ pathname: '/recurrent/[id]', params: { id: r.id } })}
                onStop={() => onStopRule(r)}
              />
            ))}
          </ListGroup>
        </>
      ) : null}

      <SectionHeader title={t('movements')} />
      {movements.length === 0 ? (
        <EmptyState title={t('noMovements')} message={t('noMovementsMessage')} />
      ) : (
        <View>
          <ListGroup>
            {sortNewestFirst(movements).map((m) => (
              <MovementRow
                key={m.id}
                movement={m}
                onPress={() => openMovement(m)}
                // Debts from a group expense are deleted from the expense itself.
                onLongPress={m.expenseId ? undefined : () => onDeleteMovement(m)}
              />
            ))}
          </ListGroup>
          <AppText variant="small" color={colors.textFaint} style={{ marginTop: space.sm }}>
            {t('hint')}
          </AppText>
        </View>
      )}

      <Button label={t('deleteContact', { name: contact.name })} variant="danger" icon="trash" onPress={onDeleteContact} style={{ marginTop: space.xl }} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  hero: {
    padding: space.xl + 2,
    borderRadius: radius.xxl,
    backgroundColor: colors.hero,
    borderWidth: 1,
    borderColor: colors.heroBorder,
    gap: 14,
  },
  heroHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroLabels: { alignItems: 'flex-end', gap: 2 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  due: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1, paddingHorizontal: space.xs },
}));
