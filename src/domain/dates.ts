/** Date helpers working on ISO dates (YYYY-MM-DD) in the device's local time zone. Labels in the app language. */
import { t } from '../i18n/messages/dates.ts';

const names = (key: 'months' | 'monthsShort' | 'weekdays') => t(key).split(',');
const capitalize = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** "22 nov." (ca/es), "22 Nov" (en). */
export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${names('monthsShort')[d.getMonth()]}`;
}

/** Label for a date field: "Avui", "Ahir", "Demà", "22 nov." or "22 nov. 2025" (other years). */
export function formatFieldDate(iso: string, today: string = todayISO()): string {
  if (iso === today) return t('today');
  if (iso === addDays(today, -1)) return t('yesterday');
  if (iso === addDays(today, 1)) return t('tomorrow');
  const short = formatShortDate(iso);
  return iso.slice(0, 4) === today.slice(0, 4) ? short : `${short} ${iso.slice(0, 4)}`;
}

/** "dijous" (ca/es lower case, en "Thursday"). */
export function formatWeekday(iso: string): string {
  return names('weekdays')[parseISODate(iso).getDay()];
}

/** "Avui", "Ahir" or "Dijous, 20 nov." */
export function formatDayHeading(iso: string, today: string = todayISO()): string {
  if (iso === today) return t('today');
  if (iso === addDays(today, -1)) return t('yesterday');
  const d = parseISODate(iso);
  return `${capitalize(names('weekdays')[d.getDay()])}, ${formatShortDate(iso)}`;
}

/** "Novembre 2026" (month is 1-12). */
export function formatMonth(year: number, month: number): string {
  return `${capitalize(names('months')[month - 1])} ${year}`;
}

/** True for a real calendar day written as YYYY-MM-DD (rejects "2026-02-30"). */
export function isISODate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m !== null && isRealDay(Number(m[1]), Number(m[2]), Number(m[3]));
}

function isRealDay(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2999 || m < 1 || m > 12 || d < 1) return false;
  // Day 0 of the next month is the last day of this one (UTC: no time zone surprises).
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Parses a date from a spreadsheet or another app into an ISO date (YYYY-MM-DD).
 * Accepts ISO ("2026-11-05", also with a time after it), and day first: "05/11/2026",
 * "5-11-2026", "5.11.2026". Month-first (US) dates aren't supported. Null when invalid.
 */
export function parseImportDate(input: string): string | null {
  const s = input.trim();
  const pad = (n: number) => String(n).padStart(2, '0');
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
  const dmy = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/.exec(s);
  let y: number, m: number, d: number;
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (dmy) [y, m, d] = [Number(dmy[4]), Number(dmy[3]), Number(dmy[1])];
  else return null;
  return isRealDay(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
}
