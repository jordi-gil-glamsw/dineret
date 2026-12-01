import { addDays, formatShortDate, formatWeekday } from '@/domain/dates';
import { FREQUENCIES } from '@/domain/recurring';
import type { Frequency, RecurringRule } from '@/domain/types';
import { t } from '@/i18n/messages/recurring';

import { Chip } from './Chip';
import { DateField } from './DateField';

const FREQUENCY_LABEL: Record<Frequency, () => string> = {
  weekly: () => t('weekly'),
  monthly: () => t('monthly'),
  yearly: () => t('yearly'),
};

/** "Cada setmana, el dijous", "Cada mes, el dia 1", "Cada any, el 22 nov." */
export function describeSchedule(rule: Pick<RecurringRule, 'frequency' | 'startDate'>): string {
  switch (rule.frequency) {
    case 'weekly':
      return t('scheduleWeekly', { weekday: formatWeekday(rule.startDate) });
    case 'monthly': {
      const day = Number(rule.startDate.slice(8, 10));
      return t(day > 28 ? 'scheduleMonthlyEnd' : 'scheduleMonthly', { day });
    }
    case 'yearly':
      return t('scheduleYearly', { date: formatShortDate(rule.startDate) });
  }
}

/** Week · Month · Year, as chips (for a FieldRow). */
export function FrequencyField({ value, onChange }: { value: Frequency; onChange: (f: Frequency) => void }) {
  return (
    <>
      {FREQUENCIES.map((f) => (
        <Chip key={f} label={FREQUENCY_LABEL[f]()} selected={value === f} onPress={() => onChange(f)} />
      ))}
    </>
  );
}

type EndProps = {
  /** ISO date, or undefined for "no end". */
  value: string | undefined;
  onChange: (iso: string | undefined) => void;
  /** Earliest allowed end (the start date). */
  minimum: string;
};

/** "Sense final" · "Fins a…" with a date picker (for a FieldRow). */
export function EndDateField({ value, onChange, minimum }: EndProps) {
  return (
    <>
      <Chip
        label={t('noEnd')}
        selected={value === undefined}
        onPress={() => onChange(undefined)}
      />
      <Chip
        label={t('untilDate')}
        selected={value !== undefined}
        onPress={() => {
          if (value === undefined) onChange(addDays(minimum, 365));
        }}
      />
      {value !== undefined ? (
        <DateField value={value} onChange={onChange} minimum={minimum} accessibilityLabel={t('endDateA11y')} />
      ) : null}
    </>
  );
}
