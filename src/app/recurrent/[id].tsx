import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { FieldGroup, FieldRow, TextField } from '@/components/Field';
import { EndDateField, FrequencyField } from '@/components/RecurrenceFields';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { WalletField } from '@/components/WalletField';
import { todayISO } from '@/domain/dates';
import { centsToInput, parseAmount } from '@/domain/money';
import { isRuleActive, occurrenceDates } from '@/domain/recurring';
import type { Contact, Frequency, RecurringRule, Wallet } from '@/domain/types';
import { walletField, walletOf } from '@/domain/wallets';
import { t as tm } from '@/i18n/messages/movement';
import { t as tn } from '@/i18n/messages/newMovement';
import { t } from '@/i18n/messages/recurring';
import { confirm } from '@/lib/dialogs';
import { deleteRule, stopRule, updateRule, useContact, useRecurringRule } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, space, sheetMaxWidth } from '@/theme/tokens';

/** Edit sheet for a recurring debt rule: changes every debt it creates. Also stops or deletes it. */
export default function RuleSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rule = useRecurringRule(id);
  const contact = useContact(rule?.contactId);
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();

  if (!rule || !contact) {
    return (
      <View style={[styles.root, styles.content, { paddingBottom: insets.bottom }]}>
        <SheetHeader title={t('editTitle')} onCancel={() => router.back()} />
        <AppText variant="body" color={colors.textMuted}>
          {t('notFound')}
        </AppText>
      </View>
    );
  }
  // Keyed by id so the form state starts from this rule.
  return <RuleForm key={rule.id} rule={rule} contact={contact} />;
}

function RuleForm({ rule, contact }: { rule: RecurringRule; contact: Contact }) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const today = todayISO();

  const [direction, setDirection] = useState(rule.direction);
  const [amountText, setAmountText] = useState(centsToInput(rule.amountCents));
  const [concept, setConcept] = useState(rule.concept);
  const [note, setNote] = useState(rule.note ?? '');
  const [startDate, setStartDate] = useState(rule.startDate);
  const [frequency, setFrequency] = useState<Frequency>(rule.frequency);
  const [endDate, setEndDate] = useState<string | undefined>(rule.endDate);
  const [wallet, setWallet] = useState<Wallet>(walletOf(rule));

  const amount = parseAmount(amountText);
  const endOk = endDate === undefined || endDate >= startDate;
  const canSave = amount !== null && amount > 0 && concept.trim().length > 0 && endOk;
  const active = isRuleActive(rule, today);
  const firstName = contact.name.split(' ')[0];

  const save = () => {
    if (!canSave || amount === null) return;
    const next: RecurringRule = {
      id: rule.id,
      contactId: rule.contactId,
      createdAt: rule.createdAt,
      // Skipped dates only match the occurrences of the same schedule; harmless otherwise.
      skipped: rule.skipped,
      direction,
      amountCents: amount,
      concept: concept.trim(),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...walletField(wallet),
      frequency,
      startDate,
      ...(endDate ? { endDate } : {}),
    };
    updateRule(next);
    router.back();
  };

  const stop = async () => {
    if (await confirm(t('stopTitle', { concept: rule.concept }), t('stopMessage'), t('stop'), true)) {
      stopRule(rule.id);
      router.back();
    }
  };

  const remove = async () => {
    const count = occurrenceDates(rule, today).length;
    const message = count === 0 ? t('deleteRuleMessageNone') : t('deleteRuleMessage', { count });
    if (await confirm(t('deleteRuleTitle', { concept: rule.concept }), message, t('deleteAction'), true)) {
      deleteRule(rule.id);
      router.back();
    }
  };

  const amountColor = direction === 'owed' ? colors.owedToMe : colors.iOwe;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={t('editTitle')} onCancel={() => router.back()} onConfirm={save} confirmDisabled={!canSave} />

      <SegmentedControl
        accessibilityLabel={tm('directionA11y')}
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'owed', label: tm('owesMe', { name: firstName }) },
          { value: 'owe', label: tm('iOwe', { name: firstName }) },
        ]}
      />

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
      {active ? null : (
        <AppText variant="caption" color={colors.textMuted} style={styles.center}>
          {t('stopped')}
        </AppText>
      )}

      <FieldGroup>
        <TextField label={tn('concept')} value={concept} onChangeText={setConcept} placeholder={tn('conceptPlaceholder')} />
        <TextField label={tn('note')} value={note} onChangeText={setNote} placeholder={tn('optional')} multiline />
        <FieldRow label={t('starts')}>
          <DateField value={startDate} onChange={setStartDate} accessibilityLabel={t('startDateA11y')} />
        </FieldRow>
        <FieldRow label={t('every')}>
          <FrequencyField value={frequency} onChange={setFrequency} />
        </FieldRow>
        <FieldRow label={t('ends')} last>
          <EndDateField value={endDate} onChange={setEndDate} minimum={startDate} />
        </FieldRow>
      </FieldGroup>
      <AppText variant="small" color={colors.textMuted}>
        {t('editHint')}
      </AppText>

      <WalletField value={wallet} onChange={setWallet} />

      <View style={{ gap: space.sm }}>
        <Button label={t('save')} onPress={save} disabled={!canSave} />
        {active ? <Button label={t('stopRule')} variant="secondary" icon="close" onPress={stop} /> : null}
        <Button label={t('deleteRule')} variant="danger" icon="trash" onPress={remove} />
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
}));
