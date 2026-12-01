import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { parseCsv, type CsvTable } from '@/domain/csv';
import {
  buildImportRecords,
  planCsvImport,
  recognizeAppExport,
  type ColumnMapping,
  type ImportRow,
  type RowError,
} from '@/domain/csvImport';
import { PAYMENT_METHOD_LABELS } from '@/domain/types';
import { t } from '@/i18n/messages/importCsv';
import { t as tn } from '@/i18n/messages/newMovement';
import { t as tp } from '@/i18n/messages/payment';
import { notify } from '@/lib/dialogs';
import { pickTextFile } from '@/lib/pickFile';
import { importRecords, newId, useAllMovements, useContacts } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, sheetMaxWidth, space } from '@/theme/tokens';

type Step = 'pick' | 'map' | 'preview';
type Draft = Partial<Omit<ColumnMapping, 'amountMode'>> & { amountMode: ColumnMapping['amountMode'] };
type Field = 'date' | 'person' | 'amount' | 'concept' | 'type' | 'method';

const SHOWN_ERRORS = 30;

/** Concept for rows that leave it empty: the same defaults as the forms. */
function defaultConcept(row: Pick<ImportRow, 'kind' | 'direction' | 'method'>): string {
  if (row.kind === 'debt') return row.direction === 'owed' ? tn('defaultConceptOwed') : tn('defaultConceptOwe');
  const method = PAYMENT_METHOD_LABELS[row.method ?? 'altres'];
  return row.direction === 'in' ? tp('conceptReceived', { method }) : tp('conceptMade', { method });
}

function errorReason(error: RowError): string {
  switch (error) {
    case 'date':
      return t('errDate');
    case 'person':
      return t('errPerson');
    case 'amount':
      return t('errAmount');
    case 'zero':
      return t('errZero');
    case 'negative':
      return t('errNegative');
    case 'type':
      return t('errType');
  }
}

function completeMapping(d: Draft): ColumnMapping | null {
  if (d.date === undefined || d.person === undefined || d.amount === undefined) return null;
  if (d.amountMode === 'type' && d.type === undefined) return null;
  return { ...d, date: d.date, person: d.person, amount: d.amount };
}

/** Import movements from a CSV file: pick → (map the columns) → preview → import. */
export default function ImportCsvSheet() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const contacts = useContacts();
  const movements = useAllMovements();

  const [step, setStep] = useState<Step>('pick');
  const [table, setTable] = useState<CsvTable | null>(null);
  const [auto, setAuto] = useState(false);
  const [draft, setDraft] = useState<Draft>({ amountMode: 'type' });
  const [message, setMessage] = useState<string | null>(null);

  const mapping = useMemo(() => completeMapping(draft), [draft]);
  const plan = useMemo(
    () => (table && mapping && step === 'preview' ? planCsvImport(table, mapping, { contacts, movements }, defaultConcept) : null),
    [table, mapping, step, contacts, movements],
  );

  const header = table?.rows[0]?.cells ?? [];
  const sample = table?.rows[1]?.cells ?? [];

  const pick = async () => {
    setMessage(null);
    let picked;
    try {
      picked = await pickTextFile('csv');
    } catch {
      setMessage(t('readFailed'));
      return;
    }
    if (!picked) return;
    const parsed = parseCsv(picked.text);
    if (parsed.rows.length < 2) {
      setTable(null);
      setStep('pick');
      setMessage(t('empty'));
      return;
    }
    setTable(parsed);
    const recognized = recognizeAppExport(parsed.rows[0].cells);
    setAuto(recognized !== null);
    if (recognized) {
      setDraft(recognized);
      setStep('preview');
    } else {
      setDraft({ amountMode: 'type' });
      setStep('map');
    }
  };

  const runImport = () => {
    if (!plan || plan.rows.length === 0) return;
    const records = buildImportRecords(plan, newId, new Date().toISOString());
    importRecords(records);
    router.back();
    notify(
      t('importedTitle'),
      [
        t('importedMovements', { count: records.movements.length }),
        ...(records.contacts.length > 0 ? [t('importedPeople', { count: records.contacts.length })] : []),
      ].join('\n'),
    );
  };

  const columnLabel = (i: number) => header[i]?.trim() || `#${i + 1}`;

  const fieldPicker = (field: Field, label: string, optional: boolean) => {
    const value = draft[field];
    const example = value !== undefined ? sample[value]?.trim() : '';
    return (
      <View key={field} style={styles.field}>
        <AppText variant="captionStrong">
          {label}
          {optional ? (
            <AppText variant="caption" color={colors.textMuted}>
              {` ${t('optional')}`}
            </AppText>
          ) : null}
        </AppText>
        <View style={styles.chips}>
          {optional ? (
            <Chip label={t('none')} selected={value === undefined} onPress={() => setDraft({ ...draft, [field]: undefined })} />
          ) : null}
          {header.map((_, i) => (
            <Chip key={i} label={columnLabel(i)} selected={value === i} onPress={() => setDraft({ ...draft, [field]: i })} />
          ))}
        </View>
        {example ? (
          <AppText variant="small" color={colors.textMuted} numberOfLines={1}>
            {example}
          </AppText>
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled">
      <SheetHeader title={t('title')} onCancel={() => router.back()} />

      {step === 'pick' ? (
        <View style={styles.section}>
          <AppText variant="body" color={colors.textMuted}>
            {t('intro')}
          </AppText>
          <Button label={t('pickFile')} icon="import" onPress={pick} />
        </View>
      ) : null}

      {step === 'map' ? (
        <View style={styles.section}>
          <View style={{ gap: space.xs }}>
            <AppText variant="heading" accessibilityRole="header">
              {t('mappingTitle')}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {t('mappingHint')}
            </AppText>
          </View>
          {fieldPicker('date', t('fieldDate'), false)}
          {fieldPicker('person', t('fieldPerson'), false)}
          {fieldPicker('amount', t('fieldAmount'), false)}
          {fieldPicker('concept', t('fieldConcept'), true)}
          <View style={styles.field}>
            <AppText variant="captionStrong">{t('modeLabel')}</AppText>
            <SegmentedControl
              accessibilityLabel={t('modeLabel')}
              value={draft.amountMode}
              onChange={(amountMode) => setDraft({ ...draft, amountMode })}
              options={[
                { value: 'type', label: t('modeType') },
                { value: 'signed', label: t('modeSigned') },
              ]}
            />
            <AppText variant="small" color={colors.textMuted}>
              {draft.amountMode === 'type' ? t('typeHint') : t('signedHint')}
            </AppText>
          </View>
          {draft.amountMode === 'type' ? fieldPicker('type', t('fieldType'), false) : null}
          {draft.amountMode === 'type' ? fieldPicker('method', t('fieldMethod'), true) : null}
          <Button label={t('continue')} onPress={() => setStep('preview')} disabled={!mapping} />
          <Button label={t('chooseAnother')} variant="ghost" onPress={pick} />
        </View>
      ) : null}

      {step === 'preview' && plan ? (
        <View style={styles.section}>
          {auto ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('recognized')}
            </AppText>
          ) : null}

          <View style={styles.card}>
            <AppText variant="bodyStrong">{t('toImport', { count: plan.rows.length })}</AppText>
            {plan.duplicates > 0 ? (
              <AppText variant="body" color={colors.textMuted}>
                {t('duplicates', { count: plan.duplicates })}
              </AppText>
            ) : null}
            {plan.errors.length > 0 ? (
              <AppText variant="body" color={colors.danger}>
                {t('errorRows', { count: plan.errors.length })}
              </AppText>
            ) : null}
          </View>

          {plan.newPeople.length > 0 ? (
            <View style={styles.card}>
              <AppText variant="captionStrong">{t('newPeople', { count: plan.newPeople.length })}</AppText>
              <AppText variant="body">{plan.newPeople.join(', ')}</AppText>
            </View>
          ) : null}

          {plan.errors.length > 0 ? (
            <View style={styles.card}>
              {plan.errors.slice(0, SHOWN_ERRORS).map((e) => (
                <AppText key={e.line} variant="caption" color={colors.textMuted}>
                  {t('rowError', { line: e.line, reason: errorReason(e.error) })}
                </AppText>
              ))}
              {plan.errors.length > SHOWN_ERRORS ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {t('moreErrors', { count: plan.errors.length - SHOWN_ERRORS })}
                </AppText>
              ) : null}
            </View>
          ) : null}

          {plan.rows.length > 0 ? (
            <Button label={t('import', { count: plan.rows.length })} onPress={runImport} />
          ) : (
            <AppText variant="body" color={colors.textMuted}>
              {t('nothingNew')}
            </AppText>
          )}
          <Button label={t('changeMapping')} variant="ghost" onPress={() => setStep('map')} />
          <Button label={t('chooseAnother')} variant="ghost" onPress={pick} />
        </View>
      ) : null}

      {message ? (
        <AppText variant="body" color={colors.danger} accessibilityRole="alert">
          {message}
        </AppText>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  section: { gap: space.lg },
  field: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.xs },
}));
