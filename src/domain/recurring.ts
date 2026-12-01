/**
 * Recurring debts: the dates a rule repeats on and the debts it creates. Pure functions
 * (no React, no storage) so they can be unit tested.
 *
 * Occurrences are derived, never stored, like the debts of a group expense (domain/groups.ts):
 * only the rule syncs. Their ids are deterministic (`<rule>:<date>`), so two devices always
 * agree on them, and removing a single one means adding its date to `skipped`.
 */
import type { DebtMovement, Frequency, Id, RecurringRule } from './types.ts';

/** Safety net against a damaged rule (e.g. a start date centuries ago): ~100 years of weeks. */
const MAX_OCCURRENCES = 5300;
const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

type Schedule = Pick<RecurringRule, 'frequency' | 'startDate'>;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const iso = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

/** Days in a month (1-12). */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * The n-th occurrence (0 = startDate). Always counted from the start date, never from the
 * previous occurrence: a rule on the 31st falls on the last day of shorter months and comes
 * back to the 31st afterwards; Feb 29 falls on Feb 28 in non-leap years.
 */
export function occurrenceDate(rule: Schedule, n: number): string {
  const [y, m, d] = rule.startDate.split('-').map(Number);
  switch (rule.frequency) {
    case 'weekly': {
      // UTC arithmetic: no daylight-saving surprises.
      const at = new Date(Date.UTC(y, m - 1, d) + n * 7 * DAY_MS);
      return iso(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate());
    }
    case 'monthly': {
      const months = m - 1 + n;
      const year = y + Math.floor(months / 12);
      const month = (months % 12) + 1;
      return iso(year, month, Math.min(d, daysInMonth(year, month)));
    }
    case 'yearly':
      return iso(y + n, m, Math.min(d, daysInMonth(y + n, m)));
  }
}

/** Calls `visit` with each occurrence date in order (skipped ones included) until it returns false. */
function eachDate(rule: RecurringRule, visit: (date: string) => boolean): void {
  if (!ISO_DATE.test(rule.startDate)) return;
  for (let n = 0; n < MAX_OCCURRENCES; n++) {
    const date = occurrenceDate(rule, n);
    if (rule.endDate && date > rule.endDate) return;
    if (!visit(date)) return;
  }
}

/** Dates of the occurrences from the start up to `until` (inclusive), without the skipped ones. */
export function occurrenceDates(rule: RecurringRule, until: string): string[] {
  const skipped = new Set(rule.skipped);
  const dates: string[] = [];
  eachDate(rule, (date) => {
    if (date > until) return false;
    if (!skipped.has(date)) dates.push(date);
    return true;
  });
  return dates;
}

/** The next `count` occurrence dates strictly after `after` (skipped ones left out). */
export function nextOccurrenceDates(rule: RecurringRule, after: string, count: number): string[] {
  const skipped = new Set(rule.skipped);
  const dates: string[] = [];
  if (count <= 0) return dates;
  eachDate(rule, (date) => {
    if (date > after && !skipped.has(date)) dates.push(date);
    return dates.length < count;
  });
  return dates;
}

/** Still going: it will create at least one more debt after today. */
export function isRuleActive(rule: RecurringRule, today: string): boolean {
  return nextOccurrenceDates(rule, today, 1).length > 0;
}

/** Deterministic id of the debt a rule creates on `date`. */
export const occurrenceId = (ruleId: Id, date: string) => `${ruleId}:${date}`;

/**
 * The debts a rule has created so far: one per occurrence from startDate up to `today`
 * (inclusive) and up to endDate, minus the skipped ones. A rule starting in the future has none.
 */
export function ruleOccurrences(rule: RecurringRule, today: string): DebtMovement[] {
  return occurrenceDates(rule, today).map((date) => ({
    id: occurrenceId(rule.id, date),
    contactId: rule.contactId,
    kind: 'debt',
    direction: rule.direction,
    amountCents: rule.amountCents,
    concept: rule.concept,
    date,
    createdAt: rule.createdAt,
    ruleId: rule.id,
    ...(rule.note ? { note: rule.note } : {}),
    ...(rule.wallet && rule.wallet !== 'personal' ? { wallet: rule.wallet } : {}),
  }));
}

export const FREQUENCIES: readonly Frequency[] = ['weekly', 'monthly', 'yearly'];
