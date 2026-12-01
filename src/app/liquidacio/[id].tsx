import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ListGroup } from '@/components/Screen';
import { SheetHeader } from '@/components/SheetHeader';
import { WalletField } from '@/components/WalletField';
import { todayISO } from '@/domain/dates';
import { groupBalances, ME } from '@/domain/groups';
import { formatMoney } from '@/domain/money';
import {
  isDirect,
  settlementPlan,
  settlementShareMessage,
  transferConcept,
  transferLine,
  transferPayments,
  type Transfer,
} from '@/domain/settlement';
import { PAYMENT_METHOD_LABELS, type Id, type PaymentMethod, type Wallet, type WalletView } from '@/domain/types';
import { inWallet } from '@/domain/wallets';
import { t as tc } from '@/i18n/messages/common';
import { t } from '@/i18n/messages/settlement';
import { confirm, shareText } from '@/lib/dialogs';
import { addMovement, useAllExpenses, useAllMovements, useContacts, useGroup, useSettings, useWalletView } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, space, sheetMaxWidth } from '@/theme/tokens';

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

function TransferRow({ transfer, nameOf, onDone }: { transfer: Transfer; nameOf: (id: Id) => string; onDone: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const first = (id: Id) => nameOf(id).split(' ')[0];
  const title =
    transfer.to === ME
      ? t('paysYou', { from: first(transfer.from) })
      : transfer.from === ME
        ? t('youPay', { to: first(transfer.to) })
        : t('pays', { from: first(transfer.from), to: first(transfer.to) });
  const avatar = (id: Id) => <Avatar name={id === ME ? t('you') : nameOf(id)} size={30} />;
  return (
    <View style={styles.row}>
      <View style={styles.avatars}>
        {avatar(transfer.from)}
        <AppText variant="small" color={colors.textMuted} importantForAccessibility="no" accessibilityElementsHidden>
          →
        </AppText>
        {avatar(transfer.to)}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="amount">{formatMoney(transfer.amountCents)}</AppText>
        {isDirect(transfer) ? (
          <AppText variant="small" color={colors.textMuted}>
            {t('directHint', { from: first(transfer.from), to: first(transfer.to) })}
          </AppText>
        ) : null}
      </View>
      <Pressable
        onPress={onDone}
        accessibilityRole="button"
        accessibilityLabel={t('doneA11y', { line: transferLine(transfer, nameOf) })}
        hitSlop={6}
        style={({ pressed }) => [styles.done, pressed && { opacity: 0.7 }]}>
        <Icon name="check" size={12} color={colors.onAccent} />
        <AppText variant="small" color={colors.onAccent} style={{ fontWeight: '600' }}>
          {t('done')}
        </AppText>
      </Pressable>
    </View>
  );
}

/** Proposes who pays whom to settle a group with fewer payments, and records each one. */
export default function SettlementSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const group = useGroup(id);
  const allMovements = useAllMovements();
  const allExpenses = useAllExpenses();
  const contacts = useContacts();
  const { wallets } = useSettings();
  const view = useWalletView();
  const colors = useColors();
  const styles = useStyles();

  const names = useMemo(() => new Map(contacts.map((c) => [c.id, c.name])), [contacts]);
  const nameOf = (cid: Id) => names.get(cid) ?? '—';

  /** What's pending with each person from this group in one wallet, or in both (as in the payment sheet). */
  const balancesIn = (scope: WalletView) => {
    const payments = allMovements.filter((m) => m.kind === 'payment' && m.groupId === id && inWallet(scope, m));
    const own = allExpenses.filter((e) => e.groupId === id && inWallet(scope, e));
    return groupBalances(own, payments, (cid) => names.has(cid));
  };
  const hasPending = (b: Map<Id, number>) => [...b.values()].some((v) => v !== 0);
  // Viewing both wallets: start on the one that has something pending. A plan never mixes
  // wallets, so each payment it records stays in the wallet its debts belong to.
  const [wallet, setWallet] = useState<Wallet>(() =>
    view !== 'all' ? view : !hasPending(balancesIn('personal')) && hasPending(balancesIn('familia')) ? 'familia' : 'personal',
  );
  const [method, setMethod] = useState<PaymentMethod>('bizum');

  const scope: WalletView = wallets ? wallet : 'all';
  const balances = balancesIn(scope);
  const plan = settlementPlan(balances);
  const before = [...balances.values()].filter((v) => v !== 0).length;

  if (!group || plan.length === 0) {
    return (
      <View style={[styles.root, styles.content]}>
        <SheetHeader title={t('title')} onCancel={() => router.back()} cancelLabel={tc('close')} />
        {group ? <WalletField value={wallet} onChange={setWallet} /> : null}
        <AppText variant="body" color={colors.textMuted}>
          {wallets && group ? t('nothingPendingInWallet') : t('nothingPending')}
        </AppText>
      </View>
    );
  }

  const record = async (tr: Transfer) => {
    const message = isDirect(tr)
      ? t('confirmDirect', { amount: formatMoney(tr.amountCents), from: nameOf(tr.from).split(' ')[0], to: nameOf(tr.to).split(' ')[0] })
      : t('confirmSingle', { amount: formatMoney(tr.amountCents) });
    if (!(await confirm(transferLine(tr, nameOf), message, t('done')))) return;
    const payments = transferPayments(tr, {
      groupId: group.id,
      method,
      date: todayISO(),
      concept: transferConcept(group.name, tr, nameOf),
      ...(wallets ? { wallet } : {}),
    });
    payments.forEach((p) => addMovement(p));
    // The plan is recomputed from the new balances on the next render; the last transfer
    // leaves everyone settled, so close the sheet.
    if (plan.length === 1) router.back();
  };

  const share = () => shareText(settlementShareMessage(group.name, plan, nameOf));

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
      <SheetHeader title={t('title')} onCancel={() => router.back()} cancelLabel={tc('close')} />

      <WalletField value={wallet} onChange={setWallet} />

      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {group.name}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {t('intro')} {t('savings', { count: plan.length, before })}
        </AppText>
      </View>

      <View style={{ gap: space.sm }}>
        <AppText variant="captionStrong" color={colors.textMuted}>
          {t('howPaid')}
        </AppText>
        <View style={styles.methods}>
          {METHODS.map((m) => (
            <Chip key={m} label={PAYMENT_METHOD_LABELS[m]} selected={method === m} onPress={() => setMethod(m)} />
          ))}
        </View>
      </View>

      <ListGroup>
        {plan.map((tr) => (
          <TransferRow key={`${tr.from}>${tr.to}`} transfer={tr} nameOf={nameOf} onDone={() => record(tr)} />
        ))}
      </ListGroup>

      <Button label={t('share')} icon="share" variant="secondary" onPress={share} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  // Centered column on wide (web) windows; full width on phones.
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  avatars: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
}));
