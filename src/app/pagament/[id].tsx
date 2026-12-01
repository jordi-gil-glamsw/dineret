import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { FieldGroup, FieldRow, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SheetHeader } from '@/components/SheetHeader';
import { WalletField } from '@/components/WalletField';
import { balanceOf } from '@/domain/balances';
import { groupBalances } from '@/domain/groups';
import { todayISO } from '@/domain/dates';
import { centsToInput, formatMoney, parseAmount } from '@/domain/money';
import { PAYMENT_METHOD_LABELS, type PaymentMethod, type Wallet, type WalletView } from '@/domain/types';
import { inWallet, walletField } from '@/domain/wallets';
import { ReceiptField } from '@/features/receipts/ReceiptField';
import { t as tn } from '@/i18n/messages/newMovement';
import { t } from '@/i18n/messages/payment';
import { addMovement, useAllExpenses, useAllMovements, useContact, useContacts, useGroup, useSettings, useWalletView } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space, sheetMaxWidth } from '@/theme/tokens';

type Preset = 'all' | 'half' | 'other';
const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

/** Records a payment with a person (?grup=: settles what's pending from that group). */
export default function PaymentSheet() {
  const { id, grup } = useLocalSearchParams<{ id: string; grup?: string }>();
  const insets = useSafeAreaInsets();
  const contact = useContact(id);
  const allMovements = useAllMovements();
  const group = useGroup(grup);
  const allExpenses = useAllExpenses();
  const contacts = useContacts();
  const { wallets } = useSettings();
  const view = useWalletView();
  const colors = useColors();
  const styles = useStyles();

  /** What's pending with this person (or in this group) in one wallet, or in both. */
  const balanceIn = (scope: WalletView) => {
    const movements = allMovements.filter((m) => inWallet(scope, m));
    if (!group) return balanceOf(movements, id);
    const ids = new Set(contacts.map((c) => c.id));
    const payments = movements.filter((m) => m.kind === 'payment' && m.groupId === group.id);
    const own = allExpenses.filter((e) => e.groupId === group.id && inWallet(scope, e));
    return groupBalances(own, payments, (cid) => ids.has(cid)).get(id) ?? 0;
  };
  // Viewing both wallets: start on the one that has something pending.
  const [wallet, setWallet] = useState<Wallet>(() =>
    view !== 'all' ? view : balanceIn('personal') === 0 && balanceIn('familia') !== 0 ? 'familia' : 'personal',
  );
  const scope: WalletView = wallets ? wallet : 'all';
  const balance = balanceIn(scope);
  const outstanding = Math.abs(balance);
  const half = Math.floor(outstanding / 2);

  const [preset, setPreset] = useState<Preset>('all');
  const [otherText, setOtherText] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('bizum');
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState<string | undefined>(undefined);

  const amount = preset === 'all' ? outstanding : preset === 'half' ? half : parseAmount(otherText);
  const valid = amount !== null && amount > 0 && amount <= outstanding;
  const remaining = valid ? outstanding - amount : outstanding;

  if (!contact || balance === 0) {
    return (
      <View style={[styles.root, styles.content]}>
        <SheetHeader title={t('title')} onCancel={() => router.back()} />
        {/* With wallets, the other one may still have something pending. */}
        {contact ? <WalletField value={wallet} onChange={setWallet} /> : null}
        <AppText variant="body" color={colors.textMuted}>
          {wallets && contact
            ? t('nothingPendingInWallet')
            : t('nothingPending')}
        </AppText>
      </View>
    );
  }

  const firstName = contact.name.split(' ')[0];
  const theyPay = balance > 0; // they owe me → they pay me
  const title = theyPay ? t('theyPay', { name: firstName }) : t('youPay', { name: firstName });

  const confirm = () => {
    if (!valid || amount === null) return;
    addMovement({
      kind: 'payment',
      direction: theyPay ? 'in' : 'out',
      contactId: contact.id,
      amountCents: amount,
      method,
      concept: group
        ? t('conceptSettlement', { group: group.name })
        : theyPay
          ? t('conceptReceived', { method: PAYMENT_METHOD_LABELS[method] })
          : t('conceptMade', { method: PAYMENT_METHOD_LABELS[method] }),
      ...(group ? { groupId: group.id } : {}),
      ...(wallets ? walletField(wallet) : {}),
      date,
      ...(receipt ? { receipt } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    router.back();
  };

  const result = !valid
    ? preset === 'other' && amount !== null && amount > outstanding
      ? t('exceedsDebt', { amount: formatMoney(outstanding) })
      : t('enterAmount')
    : remaining === 0
      ? group
        ? t('settledInGroup', { name: firstName })
        : t('settled', { name: firstName })
      : theyPay
        ? t('theyWillStillOwe', { amount: formatMoney(remaining) })
        : t('youWillStillOwe', { amount: formatMoney(remaining) });

  const presets: { value: Preset; title: string; label: string }[] = [
    { value: 'all', title: formatMoney(outstanding, { compact: true }), label: t('presetAll') },
    { value: 'half', title: formatMoney(half, { compact: true }), label: t('presetHalf') },
    { value: 'other', title: '…', label: t('presetOther') },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={t('header')} onCancel={() => router.back()} />

      <WalletField
        value={wallet}
        onChange={(w) => {
          setWallet(w);
          setPreset('all');
        }}
      />

      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {group
            ? t('pendingFromGroup', { group: group.name, amount: formatMoney(outstanding) })
            : t('pendingDebt', { amount: formatMoney(outstanding) })}
        </AppText>
      </View>

      <View style={styles.presets}>
        {presets.map((p) => {
          const selected = preset === p.value;
          return (
            <Pressable
              key={p.value}
              onPress={() => {
                setPreset(p.value);
                if (p.value === 'other' && !otherText) setOtherText(centsToInput(half));
              }}
              accessibilityRole="button"
              accessibilityLabel={p.value === 'other' ? p.label : `${p.label} ${p.title}`}
              accessibilityState={{ selected }}
              style={[styles.preset, selected && styles.presetSelected]}>
              <AppText variant="amount">{p.title}</AppText>
              <AppText variant="small" color={colors.textMuted}>
                {p.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {preset === 'other' ? (
        <View style={styles.otherRow}>
          <TextInput
            value={otherText}
            onChangeText={setOtherText}
            keyboardType="decimal-pad"
            accessibilityLabel={t('amountA11y')}
            autoFocus
            selectTextOnFocus
            style={styles.otherInput}
          />
          <AppText variant="title">€</AppText>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <AppText variant="captionStrong" color={colors.textMuted}>
          {theyPay ? t('howTheyPaid') : t('howYouPay')}
        </AppText>
        <View style={styles.methods}>
          {METHODS.map((m) => (
            <Chip key={m} label={PAYMENT_METHOD_LABELS[m]} selected={method === m} onPress={() => setMethod(m)} />
          ))}
        </View>
      </View>

      <FieldGroup>
        <FieldRow label={tn('date')}>
          <DateField value={date} onChange={setDate} maximum={today} accessibilityLabel={t('dateA11y')} />
        </FieldRow>
        <TextField label={tn('note')} value={note} onChangeText={setNote} placeholder={tn('optional')} multiline last />
      </FieldGroup>

      <ReceiptField value={receipt} onChange={setReceipt} />

      <View style={styles.result} accessibilityLiveRegion="polite">
        <Icon name={valid ? 'check' : 'payment'} size={18} color={valid ? colors.accentText : colors.textMuted} />
        <AppText variant="body" style={{ flex: 1 }}>
          {result}
        </AppText>
      </View>

      <Button
        label={valid && amount !== null ? t('confirmAmount', { amount: formatMoney(amount) }) : t('confirm')}
        onPress={confirm}
        disabled={!valid}
      />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  // Centered column on wide (web) windows; full width on phones.
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  presets: { flexDirection: 'row', gap: space.sm },
  preset: {
    flex: 1,
    minHeight: 68,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  presetSelected: { borderColor: colors.accentText, borderWidth: 2 },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
  },
  otherInput: { flex: 1, color: colors.text, fontFamily: fonts.display, fontSize: 28, paddingVertical: 12 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
}));
