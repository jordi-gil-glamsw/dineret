import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { DueDateField } from '@/components/DueDateField';
import { FieldGroup, FieldRow, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { EndDateField, FrequencyField } from '@/components/RecurrenceFields';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { WalletField } from '@/components/WalletField';
import { todayISO } from '@/domain/dates';
import { parseAmount } from '@/domain/money';
import { formatPhone } from '@/domain/phone';
import type { Frequency, Wallet } from '@/domain/types';
import { defaultWallet, walletField } from '@/domain/wallets';
import { ContactPickerButton } from '@/features/contacts/ContactPickerButton';
import type { PickedContact } from '@/features/contacts/pickContact';
import { ReceiptField } from '@/features/receipts/ReceiptField';
import { t } from '@/i18n/messages/newMovement';
import { t as tr } from '@/i18n/messages/recurring';
import { addContact, addMovement, addRule, useContactsWithBalance, useWalletView } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space, sheetMaxWidth } from '@/theme/tokens';

type Direction = 'owed' | 'owe';

export default function NewMovementSheet() {
  const params = useLocalSearchParams<{ direction?: Direction; contactId?: string }>();
  const insets = useSafeAreaInsets();
  const people = useContactsWithBalance();
  const view = useWalletView();
  const colors = useColors();
  const styles = useStyles();

  const [direction, setDirection] = useState<Direction>(params.direction === 'owe' ? 'owe' : 'owed');
  const [amountText, setAmountText] = useState('');
  const [contactId, setContactId] = useState<string | undefined>(params.contactId);
  const [creatingNew, setCreatingNew] = useState(!params.contactId && people.length === 0);
  const [newName, setNewName] = useState('');
  /** Phone of the person picked from the address book (new, or an existing one by name). */
  const [picked, setPicked] = useState<{ phone?: string; contactId?: string } | null>(null);
  const [concept, setConcept] = useState('');
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState<string | undefined>(undefined);
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState<string | undefined>(undefined);
  const [wallet, setWallet] = useState<Wallet>(defaultWallet(view));
  // Recurring: saves a rule instead of a movement (its debts are derived, see domain/recurring.ts).
  const [repeats, setRepeats] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [endDate, setEndDate] = useState<string | undefined>(undefined);

  const amount = parseAmount(amountText);
  const hasPerson = creatingNew ? newName.trim().length > 0 : Boolean(contactId);
  const endOk = !repeats || endDate === undefined || endDate >= date;
  const canSave = amount !== null && amount > 0 && hasPerson && endOk;

  const save = () => {
    if (!canSave || amount === null) return;
    const phone = picked?.phone;
    let id: string;
    if (creatingNew) id = addContact(newName, phone).id;
    else {
      id = contactId!;
      // Picked from the address book and already known by name: it gets the phone if it had none.
      const known = people.find((p) => p.id === id);
      if (known && phone && picked?.contactId === id) addContact(known.name, phone);
    }
    const finalConcept = concept.trim() || (direction === 'owed' ? t('defaultConceptOwed') : t('defaultConceptOwe'));
    if (repeats) {
      addRule({
        contactId: id,
        direction,
        amountCents: amount,
        concept: finalConcept,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...walletField(wallet),
        frequency,
        startDate: date,
        ...(endDate ? { endDate } : {}),
      });
      router.back();
      return;
    }
    addMovement({
      kind: 'debt',
      direction,
      contactId: id,
      amountCents: amount,
      concept: finalConcept,
      date,
      ...(receipt ? { receipt } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      dueDate,
      ...walletField(wallet),
    });
    router.back();
  };

  const onPick = (p: PickedContact) => {
    const known = people.find((c) => c.name.trim().toLowerCase() === p.name.toLowerCase());
    if (known) {
      setCreatingNew(false);
      setContactId(known.id);
      // A phone they already have is kept (edit it from their screen).
      setPicked({ phone: known.phone ? undefined : p.phone, contactId: known.id });
    } else {
      setCreatingNew(true);
      setContactId(undefined);
      setNewName(p.name);
      setPicked({ phone: p.phone });
    }
  };

  const amountColor = direction === 'owed' ? colors.owedToMe : colors.iOwe;

  const toggleRepeats = (on: boolean) => {
    setRepeats(on);
    // A one-off debt can't be dated in the future; a rule can start later.
    if (!on && date > today) setDate(today);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={t('title')} onCancel={() => router.back()} onConfirm={save} confirmDisabled={!canSave} />

      <SegmentedControl
        accessibilityLabel={t('typeA11y')}
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'owed', label: t('owedOption') },
          { value: 'owe', label: t('oweOption') },
        ]}
      />

      <View style={styles.amountBox}>
        <AppText variant="caption" color={colors.textMuted}>
          {direction === 'owed' ? t('howMuchOwed') : t('howMuchOwe')}
        </AppText>
        <View style={styles.amountRow}>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            placeholder="0,00"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            accessibilityLabel={t('amountA11y')}
            autoFocus
            style={[styles.amountInput, { color: amountColor }]}
          />
          <AppText variant="amountLarge" color={amountColor}>
            €
          </AppText>
        </View>
        {amountText.length > 0 && amount === null ? (
          <AppText variant="small" color={colors.danger}>
            {t('invalidAmount', { example: '32,40' })}
          </AppText>
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        <AppText variant="captionStrong" color={colors.textMuted}>
          {t('person')}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => {
              setCreatingNew(true);
              setContactId(undefined);
              setPicked(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('newPersonA11y')}
            accessibilityState={{ selected: creatingNew }}
            style={[styles.personTile, styles.newTile, creatingNew && styles.personSelected]}>
            <Icon name="personAdd" size={20} color={creatingNew ? colors.accentText : colors.textMuted} />
            <AppText variant="small" color={colors.textMuted}>
              {t('newPerson')}
            </AppText>
          </Pressable>
          {people.map((p) => {
            const selected = !creatingNew && contactId === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  setCreatingNew(false);
                  setContactId(p.id);
                  setPicked(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={p.name}
                accessibilityState={{ selected }}
                style={[styles.personTile, selected && styles.personSelected]}>
                <Avatar name={p.name} size={32} />
                <AppText variant="small" numberOfLines={1} style={{ maxWidth: 64 }}>
                  {p.name.split(' ')[0]}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        <ContactPickerButton onPick={onPick} />
      </View>

      <FieldGroup>
        {creatingNew ? (
          <TextField label={t('name')} value={newName} onChangeText={setNewName} placeholder={t('namePlaceholder')} autoCapitalize="words" />
        ) : null}
        {picked?.phone ? (
          <FieldRow label={t('phone')}>
            <AppText variant="body">{formatPhone(picked.phone)}</AppText>
          </FieldRow>
        ) : null}
        <TextField label={t('concept')} value={concept} onChangeText={setConcept} placeholder={t('conceptPlaceholder')} />
        <TextField label={t('note')} value={note} onChangeText={setNote} placeholder={t('optional')} multiline />
        <FieldRow label={repeats ? tr('starts') : t('date')}>
          <DateField
            value={date}
            onChange={setDate}
            maximum={repeats ? undefined : today}
            accessibilityLabel={repeats ? tr('startDateA11y') : t('dateA11y')}
          />
        </FieldRow>
        {repeats ? null : (
          <FieldRow label={t('dueDate')}>
            <DueDateField value={dueDate} onChange={setDueDate} minimum={date} />
          </FieldRow>
        )}
        <FieldRow label={tr('repeats')} last={!repeats}>
          <Switch
            value={repeats}
            onValueChange={toggleRepeats}
            accessibilityLabel={tr('repeatsA11y')}
            trackColor={{ true: colors.success, false: colors.surfaceMuted }}
          />
        </FieldRow>
        {repeats ? (
          <>
            <FieldRow label={tr('every')}>
              <FrequencyField value={frequency} onChange={setFrequency} />
            </FieldRow>
            <FieldRow label={tr('ends')} last>
              <EndDateField value={endDate} onChange={setEndDate} minimum={date} />
            </FieldRow>
          </>
        ) : null}
      </FieldGroup>
      {repeats ? (
        <AppText variant="small" color={colors.textMuted}>
          {tr('newHint')}
        </AppText>
      ) : null}

      <WalletField value={wallet} onChange={setWallet} />

      {/* A rule has no photo: each of its debts would share it. */}
      {repeats ? null : <ReceiptField value={receipt} onChange={setReceipt} />}

      <Button label={repeats ? tr('saveRule') : t('save')} onPress={save} disabled={!canSave} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  // Centered column on wide (web) windows; full width on phones.
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  amountBox: { alignItems: 'center', gap: space.xs },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  amountInput: {
    fontFamily: fonts.display,
    fontSize: 52,
    minWidth: 120,
    maxWidth: 280, // web inputs have a wide intrinsic width; enough for 12.345,67
    textAlign: 'center',
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  people: { gap: space.sm },
  personTile: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  newTile: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  personSelected: { borderColor: colors.accentText, borderWidth: 2 },
}));
