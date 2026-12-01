import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { FieldGroup, FieldRow, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { WalletField } from '@/components/WalletField';
import { todayISO } from '@/domain/dates';
import { exactDifference, expenseMovements, expenseProblem, expenseShareMessage, expenseShares, ME } from '@/domain/groups';
import { centsToInput, formatMoney, parseAmount } from '@/domain/money';
import type { GroupExpense, Wallet } from '@/domain/types';
import { defaultWallet, walletField, walletOf } from '@/domain/wallets';
import { t } from '@/i18n/messages/expense';
import { t as tn } from '@/i18n/messages/newMovement';
import { confirm, shareText } from '@/lib/dialogs';
import { addExpense, deleteExpense, updateExpense, useContacts, useExpense, useGroup, useWalletView } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, sheetMaxWidth, space, touchTarget } from '@/theme/tokens';

type Split = 'equal' | 'exact';

const PROBLEMS = {
  amount: null, // the amount field shows its own hint
  nobody: 'problemNobody',
  sum: null, // shown with the exact amounts
  notMine: 'problemNotMine',
} as const;

/** New group expense (?grup=) or edit one (?id=). Split in equal parts or by exact amounts. */
export default function ExpenseSheet() {
  const params = useLocalSearchParams<{ grup?: string; id?: string }>();
  const existing = useExpense(params.id);
  const group = useGroup(existing?.groupId ?? params.grup);
  const contacts = useContacts();
  const view = useWalletView();
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const today = todayISO();

  const names = useMemo(() => new Map(contacts.map((c) => [c.id, c.name])), [contacts]);
  /** Everyone who can take part: the group's members plus anyone already in this expense. */
  const pool = useMemo(() => {
    const ids = [...(group?.memberIds ?? []), ...(existing?.participantIds ?? []), ...(existing?.paidBy ? [existing.paidBy] : [])];
    return [...new Set(ids)].filter((cid) => names.has(cid));
  }, [group, existing, names]);

  const [amountText, setAmountText] = useState(existing ? centsToInput(existing.amountCents) : '');
  const [concept, setConcept] = useState(existing?.concept ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(existing?.date ?? today);
  const [paidBy, setPaidBy] = useState<string | null>(existing?.paidBy ?? null);
  const [selected, setSelected] = useState<string[]>(() =>
    existing ? [...(existing.includesMe ? [ME] : []), ...existing.participantIds] : [ME, ...(group?.memberIds ?? [])],
  );
  const [split, setSplit] = useState<Split>(existing?.split ?? 'equal');
  const [wallet, setWallet] = useState<Wallet>(existing ? walletOf(existing) : defaultWallet(view));
  const [exactText, setExactText] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(existing?.shares ?? {}).map(([k, v]) => [k, centsToInput(v)])),
  );

  if (!group || (params.id && !existing)) {
    return (
      <View style={[styles.root, styles.content]}>
        <SheetHeader title={t('title')} onCancel={() => router.back()} />
        <AppText variant="body" color={colors.textMuted}>
          {t('notFound')}
        </AppText>
      </View>
    );
  }

  const amount = parseAmount(amountText) ?? 0;
  const includesMe = selected.includes(ME);
  const participantIds = selected.filter((s) => s !== ME && names.has(s));
  const people = [...(includesMe ? [ME] : []), ...participantIds];
  const exactShares = Object.fromEntries(people.map((p) => [p, parseAmount(exactText[p] ?? '') ?? 0]));
  const draft = {
    amountCents: amount,
    paidBy,
    includesMe,
    participantIds,
    ...(split === 'exact' ? { split: 'exact' as const, shares: exactShares } : {}),
  };
  const problem = expenseProblem(draft);
  const problemKey = problem ? PROBLEMS[problem] : null;
  const canSave = problem === null;
  const shares = expenseShares(draft);
  const difference = split === 'exact' ? exactDifference(draft) : 0;
  const preview: GroupExpense = {
    ...draft,
    id: existing?.id ?? '',
    groupId: group.id,
    concept: concept.trim() || t('defaultConcept'),
    date,
    createdAt: existing?.createdAt ?? '',
  };
  const debts = expenseMovements(preview, (cid) => names.has(cid));
  const owedToMe = debts.filter((d) => d.direction === 'owed').reduce((s, d) => s + d.amountCents, 0);
  const iOwe = debts.filter((d) => d.direction === 'owe').reduce((s, d) => s + d.amountCents, 0);

  const toggle = (who: string) => setSelected((s) => (s.includes(who) ? s.filter((x) => x !== who) : [...s, who]));
  const label = (who: string | null) => (who === null || who === ME ? t('you') : (names.get(who) ?? '—'));

  const changeSplit = (next: Split) => {
    if (next === 'exact') {
      // Start from the equal parts, so only the differences need typing.
      const equal = expenseShares({ ...draft, split: 'equal' });
      setExactText((prev) => ({
        ...Object.fromEntries([...equal].map(([p, cents]) => [p, amount > 0 ? centsToInput(cents) : ''])),
        ...Object.fromEntries(Object.entries(prev).filter(([, v]) => v.trim() !== '')),
      }));
    }
    setSplit(next);
  };

  const save = () => {
    if (!canSave) return;
    const fields = {
      groupId: group.id,
      concept: concept.trim() || t('defaultConcept'),
      amountCents: amount,
      date,
      paidBy,
      participantIds,
      includesMe,
      ...(split === 'exact' ? { split: 'exact' as const, shares: exactShares } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...walletField(wallet),
    };
    if (existing) {
      const { note: _note, split: _split, shares: _shares, wallet: _wallet, ...rest } = existing;
      updateExpense({ ...rest, ...fields });
    } else addExpense(fields);
    router.back();
  };

  const onShare = () => {
    const expense = canSave ? { ...preview, ...(note.trim() ? { note: note.trim() } : {}) } : existing;
    if (expense) shareText(expenseShareMessage(expense, (cid) => names.get(cid)));
  };

  const onDelete = async () => {
    if (!existing) return;
    if (await confirm(t('deleteTitle'), t('deleteMessage', { concept: existing.concept, amount: formatMoney(existing.amountCents) }), t('deleteConfirm'), true)) {
      router.back();
      deleteExpense(existing.id);
    }
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={existing ? t('editTitle') : t('newTitle')} onCancel={() => router.back()} onConfirm={save} confirmDisabled={!canSave} />

      <View style={styles.amountBox}>
        <AppText variant="caption" color={colors.textMuted}>
          {t('howMuch', { group: group.name })}
        </AppText>
        <View style={styles.amountRow}>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            placeholder="0,00"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            accessibilityLabel={t('amountA11y')}
            autoFocus={!existing}
            style={styles.amountInput}
          />
          <AppText variant="amountLarge">€</AppText>
        </View>
        {amountText.length > 0 && parseAmount(amountText) === null ? (
          <AppText variant="small" color={colors.danger}>
            {tn('invalidAmount', { example: '96,50' })}
          </AppText>
        ) : null}
      </View>

      <FieldGroup>
        <TextField label={tn('concept')} value={concept} onChangeText={setConcept} placeholder={t('conceptPlaceholder')} />
        <TextField label={tn('note')} value={note} onChangeText={setNote} placeholder={tn('optional')} multiline />
        <FieldRow label={tn('date')} last>
          <DateField value={date} onChange={setDate} maximum={today} accessibilityLabel={t('dateA11y')} />
        </FieldRow>
      </FieldGroup>

      <WalletField value={wallet} onChange={setWallet} />

      <View style={{ gap: space.sm }}>
        <AppText variant="captionStrong" color={colors.textMuted}>
          {t('whoPaid')}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.payers} keyboardShouldPersistTaps="handled">
          {[null, ...pool].map((who) => {
            const isSelected = paidBy === who;
            return (
              <Pressable
                key={who ?? ME}
                onPress={() => setPaidBy(who)}
                accessibilityRole="radio"
                accessibilityLabel={label(who)}
                accessibilityState={{ selected: isSelected }}
                style={[styles.payer, isSelected && styles.payerSelected]}>
                <Avatar name={label(who)} size={32} />
                <AppText variant="small" numberOfLines={1} style={{ maxWidth: 64 }}>
                  {who === null ? t('you') : label(who).split(' ')[0]}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ gap: space.sm }}>
        <AppText variant="captionStrong" color={colors.textMuted}>
          {t('whoWasThere')}
        </AppText>
        <SegmentedControl
          accessibilityLabel={t('splitA11y')}
          value={split}
          onChange={changeSplit}
          options={[
            { value: 'equal', label: t('splitEqual') },
            { value: 'exact', label: t('splitExact') },
          ]}
        />
        <View style={styles.list}>
          {[ME, ...pool].map((who, i, all) => {
            const on = selected.includes(who);
            const share = on ? (shares.get(who) ?? 0) : 0;
            return (
              <View key={who} style={[styles.member, i < all.length - 1 && styles.divider]}>
                <Pressable
                  onPress={() => toggle(who)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${label(who)}${on && amount > 0 ? `, ${formatMoney(share)}` : ''}`}
                  style={styles.memberToggle}>
                  <View style={[styles.check, on && styles.checkOn]}>{on ? <Icon name="check" size={14} color={colors.onAccent} /> : null}</View>
                  <AppText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }} color={on ? colors.text : colors.textMuted}>
                    {label(who)}
                  </AppText>
                </Pressable>
                {on && split === 'exact' ? (
                  <View style={styles.exactBox}>
                    <TextInput
                      value={exactText[who] ?? ''}
                      onChangeText={(text) => setExactText((x) => ({ ...x, [who]: text }))}
                      placeholder="0,00"
                      placeholderTextColor={colors.textFaint}
                      keyboardType="decimal-pad"
                      selectTextOnFocus
                      accessibilityLabel={t('personAmountA11y', { name: label(who) })}
                      style={styles.exactInput}
                    />
                    <AppText variant="body" color={colors.textMuted}>
                      €
                    </AppText>
                  </View>
                ) : (
                  <AppText variant="body" color={on ? colors.text : colors.textFaint}>
                    {on && amount > 0 ? formatMoney(share) : '—'}
                  </AppText>
                )}
              </View>
            );
          })}
        </View>
        {split === 'exact' && amount > 0 && difference !== 0 ? (
          <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
            {difference < 0
              ? t('missing', { difference: formatMoney(-difference), amount: formatMoney(amount) })
              : t('excess', { difference: formatMoney(difference), amount: formatMoney(amount) })}
          </AppText>
        ) : null}
      </View>

      {problemKey ? (
        <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
          {t(problemKey)}
        </AppText>
      ) : canSave ? (
        <View style={styles.summary}>
          {owedToMe > 0 ? (
            <AppText variant="bodyStrong" color={colors.owedToMe}>
              {t('owedToMe', { amount: formatMoney(owedToMe), count: debts.length })}
            </AppText>
          ) : null}
          {iOwe > 0 && paidBy ? (
            <AppText variant="bodyStrong" color={colors.iOwe}>
              {t('iOwe', { amount: formatMoney(iOwe), name: label(paidBy) })}
            </AppText>
          ) : null}
          <AppText variant="small" color={colors.textMuted}>
            {split === 'equal' && shares.size > 1 && amount % shares.size !== 0
              ? t('leftoverCents')
              : t('seeBalance')}
          </AppText>
        </View>
      ) : null}

      <Button label={existing ? t('save') : t('add')} onPress={save} disabled={!canSave} />
      {canSave || existing ? (
        <Button label={t('share')} icon="share" variant="secondary" onPress={onShare} />
      ) : null}
      {existing ? <Button label={t('delete')} variant="danger" icon="trash" onPress={onDelete} /> : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  amountBox: { alignItems: 'center', gap: space.xs },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  amountInput: {
    fontFamily: fonts.display,
    fontSize: 52,
    minWidth: 120,
    maxWidth: 280,
    textAlign: 'center',
    paddingVertical: 0,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  payers: { gap: space.sm },
  payer: {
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
  payerSelected: { borderColor: colors.accentText, borderWidth: 2 },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingRight: space.lg, minHeight: touchTarget + 8 },
  memberToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, minHeight: touchTarget + 8 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  exactBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
  },
  exactInput: {
    width: 76,
    textAlign: 'right',
    color: colors.text,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    paddingVertical: 8,
    fontVariant: ['tabular-nums'],
  },
  summary: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
}));
