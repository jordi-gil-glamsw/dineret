import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { DueDateField } from '@/components/DueDateField';
import { FieldGroup, FieldRow, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { describeMovement } from '@/components/MovementRow';
import { describeSchedule } from '@/components/RecurrenceFields';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { WalletField } from '@/components/WalletField';
import { signedEffect } from '@/domain/balances';
import { formatFieldDate, todayISO } from '@/domain/dates';
import { centsToInput, formatMoney, parseAmount } from '@/domain/money';
import { PAYMENT_METHOD_LABELS, WALLET_LABELS, type Contact, type Movement, type PaymentMethod, type Wallet } from '@/domain/types';
import { walletField, walletOf } from '@/domain/wallets';
import { ReceiptField } from '@/features/receipts/ReceiptField';
import { t as tc } from '@/i18n/messages/components';
import { t } from '@/i18n/messages/movement';
import { t as tn } from '@/i18n/messages/newMovement';
import { t as tr } from '@/i18n/messages/recurring';
import { confirm } from '@/lib/dialogs';
import { deleteMovement, skipOccurrence, updateMovement, useContact, useMovement, useRecurringRule, useSettings } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, space, sheetMaxWidth } from '@/theme/tokens';

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

/** Edit sheet for an existing debt or payment. */
export default function EditMovementSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const movement = useMovement(id);
  const contact = useContact(movement?.contactId);
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();

  if (!movement || !contact) {
    return (
      <View style={[styles.root, styles.content, { paddingBottom: insets.bottom }]}>
        <SheetHeader title={t('title')} onCancel={() => router.back()} />
        <AppText variant="body" color={colors.textMuted}>
          {t('notFound')}
        </AppText>
      </View>
    );
  }
  // A debt from a recurring rule isn't stored: it can't be edited on its own (edit the rule).
  if (movement.ruleId) return <OccurrenceView movement={movement} contact={contact} ruleId={movement.ruleId} />;
  // Keyed by id so the form state starts from this movement.
  return <EditForm key={movement.id} movement={movement} contact={contact} />;
}

/** Read-only view of a debt derived from a recurring rule: links to the rule, or removes this one date. */
function OccurrenceView({ movement, contact, ruleId }: { movement: Movement; contact: Contact; ruleId: string }) {
  const rule = useRecurringRule(ruleId);
  const { wallets } = useSettings();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const owed = movement.kind === 'debt' && movement.direction === 'owed';
  const amountColor = owed ? colors.owedToMe : colors.iOwe;

  const remove = async () => {
    const title = tr('deleteOccurrenceTitle', { date: formatFieldDate(movement.date) });
    if (await confirm(title, tr('deleteOccurrenceMessage'), tr('deleteAction'), true)) {
      skipOccurrence(ruleId, movement.date);
      router.back();
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
      <SheetHeader title={tr('occurrenceTitle')} onCancel={() => router.back()} />

      <View style={styles.badge}>
        <Icon name="repeat" size={14} color={colors.textMuted} />
        <AppText variant="captionStrong" color={colors.textMuted}>
          {tr('recurringLabel')}
        </AppText>
      </View>

      <View style={styles.amountRow}>
        <AppText variant="amountLarge" color={amountColor}>
          {formatMoney(signedEffect(movement), { sign: 'always' })}
        </AppText>
      </View>
      <AppText variant="caption" color={colors.textMuted} style={styles.center}>
        {`${contact.name} · ${describeMovement(movement)}`}
      </AppText>

      <FieldGroup>
        <FieldRow label={tn('concept')}>
          <AppText variant="body">{movement.concept}</AppText>
        </FieldRow>
        {movement.note ? (
          <FieldRow label={tn('note')}>
            <AppText variant="body">{movement.note}</AppText>
          </FieldRow>
        ) : null}
        {wallets ? (
          <FieldRow label={tc('wallet')}>
            <AppText variant="body">{WALLET_LABELS[walletOf(movement)]}</AppText>
          </FieldRow>
        ) : null}
        <FieldRow label={tn('date')} last={!rule}>
          <AppText variant="body">{formatFieldDate(movement.date)}</AppText>
        </FieldRow>
        {rule ? (
          <FieldRow label={tr('repeats')} last>
            <AppText variant="body" style={{ flexShrink: 1 }}>
              {describeSchedule(rule)}
            </AppText>
          </FieldRow>
        ) : null}
      </FieldGroup>

      <AppText variant="small" color={colors.textMuted}>
        {tr('occurrenceHint')}
      </AppText>

      <View style={{ gap: space.sm }}>
        {rule ? (
          <Button
            label={tr('editRule')}
            icon="repeat"
            onPress={() => router.push({ pathname: '/recurrent/[id]', params: { id: rule.id } })}
          />
        ) : null}
        <Button label={tr('deleteOccurrence')} variant="danger" icon="trash" onPress={remove} />
      </View>
    </ScrollView>
  );
}

function EditForm({ movement, contact }: { movement: Movement; contact: Contact }) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const isDebt = movement.kind === 'debt';
  const today = todayISO();

  const [amountText, setAmountText] = useState(centsToInput(movement.amountCents));
  const [concept, setConcept] = useState(movement.concept);
  const [note, setNote] = useState(movement.note ?? '');
  const [receipt, setReceipt] = useState<string | undefined>(movement.receipt);
  const [date, setDate] = useState(movement.date);
  const [direction, setDirection] = useState<'owed' | 'owe'>(movement.kind === 'debt' ? movement.direction : 'owed');
  const [dueDate, setDueDate] = useState<string | undefined>(movement.kind === 'debt' ? movement.dueDate : undefined);
  const [method, setMethod] = useState<PaymentMethod>(movement.kind === 'payment' ? movement.method : 'bizum');
  const [wallet, setWallet] = useState<Wallet>(walletOf(movement));

  const amount = parseAmount(amountText);
  const canSave = amount !== null && amount > 0 && concept.trim().length > 0;
  const firstName = contact.name.split(' ')[0];

  const save = () => {
    if (!canSave || amount === null) return;
    const base = {
      id: movement.id,
      contactId: movement.contactId,
      createdAt: movement.createdAt,
      amountCents: amount,
      concept: concept.trim(),
      date,
      ...(receipt ? { receipt } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(movement.groupId ? { groupId: movement.groupId } : {}),
      ...walletField(wallet),
    };
    updateMovement(
      movement.kind === 'debt'
        ? { ...base, kind: 'debt', direction, ...(dueDate ? { dueDate } : {}) }
        : { ...base, kind: 'payment', direction: movement.direction, method },
    );
    router.back();
  };

  const remove = async () => {
    const message = isDebt ? t('deleteDebtMessage') : t('deletePaymentMessage');
    if (await confirm(t('deleteTitle'), message, t('deleteConfirm'), true)) {
      deleteMovement(movement.id);
      router.back();
    }
  };

  const amountColor = !isDebt ? colors.text : direction === 'owed' ? colors.owedToMe : colors.iOwe;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader
        title={isDebt ? t('editDebt') : t('editPayment')}
        onCancel={() => router.back()}
        onConfirm={save}
        confirmDisabled={!canSave}
      />

      {isDebt ? (
        <SegmentedControl
          accessibilityLabel={t('directionA11y')}
          value={direction}
          onChange={setDirection}
          options={[
            { value: 'owed', label: t('owesMe', { name: firstName }) },
            { value: 'owe', label: t('iOwe', { name: firstName }) },
          ]}
        />
      ) : (
        <AppText variant="caption" color={colors.textMuted} style={styles.center}>
          {movement.direction === 'in' ? t('paymentFrom', { name: contact.name }) : t('paymentTo', { name: contact.name })}
        </AppText>
      )}

      <View style={styles.amountRow}>
        <TextInput
          value={amountText}
          onChangeText={setAmountText}
          placeholder="0,00"
          placeholderTextColor={colors.textFaint}
          keyboardType="decimal-pad"
          accessibilityLabel={tn('amountA11y')}
          selectTextOnFocus
          style={[styles.amountInput, { color: amountColor }]}
        />
        <AppText variant="amountLarge" color={amountColor}>
          €
        </AppText>
      </View>
      {amountText.length > 0 && amount === null ? (
        <AppText variant="small" color={colors.danger} style={styles.center}>
          {tn('invalidAmount', { example: '32,40' })}
        </AppText>
      ) : null}

      <FieldGroup>
        <TextField label={tn('concept')} value={concept} onChangeText={setConcept} placeholder={tn('conceptPlaceholder')} />
        <TextField label={tn('note')} value={note} onChangeText={setNote} placeholder={tn('optional')} multiline />
        <FieldRow label={tn('date')} last={!isDebt}>
          <DateField value={date} onChange={setDate} maximum={today} accessibilityLabel={t('dateA11y')} />
        </FieldRow>
        {isDebt ? (
          <FieldRow label={tn('dueDate')} last>
            <DueDateField value={dueDate} onChange={setDueDate} minimum={date} />
          </FieldRow>
        ) : null}
      </FieldGroup>

      {!isDebt ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="captionStrong" color={colors.textMuted}>
            {t('method')}
          </AppText>
          <View style={styles.methods}>
            {METHODS.map((m) => (
              <Chip key={m} label={PAYMENT_METHOD_LABELS[m]} selected={method === m} onPress={() => setMethod(m)} />
            ))}
          </View>
        </View>
      ) : null}

      <WalletField value={wallet} onChange={setWallet} />

      <ReceiptField value={receipt} onChange={setReceipt} />

      <View style={{ gap: space.sm }}>
        <Button label={t('save')} onPress={save} disabled={!canSave} />
        <Button label={t('delete')} variant="danger" icon="trash" onPress={remove} />
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  // Centered column on wide (web) windows; full width on phones.
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  center: { textAlign: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: space.sm },
  amountInput: {
    fontFamily: fonts.display,
    fontSize: 52,
    minWidth: 120,
    maxWidth: 280, // web inputs have a wide intrinsic width; enough for 12.345,67
    textAlign: 'center',
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
}));
