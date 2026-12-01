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
