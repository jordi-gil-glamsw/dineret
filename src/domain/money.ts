/** Money helpers. All amounts are integer cents; formatting follows Catalan/Spanish conventions. */

const MINUS = '−'; // typographic minus sign

/**
 * Parses user input into cents. Accepts "32,40", "32.40", "1.250,50", "1250", "32,4 €".
 * Returns null when the input is not a valid non-negative amount with at most 2 decimals.
 */
export function parseAmount(input: string): number | null {
  let s = input.replace(/[€\s ]/g, '');
  if (!s) return null;

  if (s.includes(',')) {
    // Comma is the decimal separator; dots are thousands separators.
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.250" → thousands separator only.
    s = s.replace(/\./g, '');
  }

  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;

  const [intPart, decPart = ''] = s.split('.');
  const cents = Number(intPart) * 100 + Number((decPart + '00').slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}

/**
 * Parses an amount from a spreadsheet or another app into signed cents.
 * Accepts either convention ("1.234,56" and "1,234.56"), a sign ("-3,00", "+5", "−5"),
 * and a euro symbol or code before or after the number ("€ 12", "12 €", "12 EUR").
 * Returns null for garbage and for ambiguous input: a single separator followed by exactly three
 * digits ("1.234" / "1,234" could be a thousand or one and a bit), more than 2 decimals,
 * or badly placed thousands separators.
 */
export function parseImportAmount(input: string): number | null {
  let s = input.trim().replace(/[\s\u00a0\u202f]/g, '');
  s = s.replace(/^(€|eur)/i, '').replace(/(€|eur)$/i, '');
  let negative = false;
  const sign = /^[-+−]/.exec(s);
  if (sign) {
    negative = sign[0] !== '+';
    s = s.slice(1);
    // The currency may also come after the sign: "-€12".
    s = s.replace(/^(€|eur)/i, '');
  }
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let intPart: string;
  let decPart: string | null = null;
  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: the last one is the decimal separator, the other groups thousands.
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    const at = s.lastIndexOf(decimal);
    intPart = s.slice(0, at);
    decPart = s.slice(at + 1);
    if (decPart.includes(thousands) || !validGrouping(intPart, thousands)) return null;
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2) {
      // "1.234.567": only thousands separators.
      if (!validGrouping(s, sep)) return null;
      intPart = s;
    } else {
      const [before, after] = parts;
      if (after.length === 3) return null; // ambiguous
      intPart = before;
      decPart = after;
    }
  } else {
    intPart = s;
  }
  intPart = intPart.replace(/[.,]/g, '');
  if (!/^\d+$/.test(intPart) || (decPart !== null && !/^\d{1,2}$/.test(decPart))) return null;

  const cents = Number(intPart) * 100 + Number(((decPart ?? '') + '00').slice(0, 2));
  if (!Number.isSafeInteger(cents)) return null;
  return negative && cents !== 0 ? -cents : cents;
}

/** "1.234.567" with sep "." → true; "12.34", "1234.567" → false. A plain "123" is fine. */
function validGrouping(s: string, sep: string): boolean {
  if (!s.includes(sep)) return /^\d+$/.test(s);
  const escaped = sep === '.' ? '\\.' : sep;
  return new RegExp(`^\\d{1,3}(${escaped}\\d{3})+$`).test(s);
}

export type FormatOptions = {
  /** 'auto': minus only for negatives; 'always': also "+" for positives; 'never': absolute value. */
  sign?: 'auto' | 'always' | 'never';
  /** Append " €". Defaults to true. */
  currency?: boolean;
  /** Drop ",00" for whole amounts. */
  compact?: boolean;
};

export function formatMoney(cents: number, options: FormatOptions = {}): string {
  const { sign = 'auto', currency = true, compact = false } = options;
  const abs = Math.abs(cents);
  const intPart = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decPart = (abs % 100).toString().padStart(2, '0');

  let prefix = '';
  if (sign !== 'never' && cents < 0) prefix = MINUS;
  else if (sign === 'always' && cents > 0) prefix = '+';

  const number = compact && decPart === '00' ? intPart : `${intPart},${decPart}`;
  return `${prefix}${number}${currency ? ' €' : ''}`;
}

/** Formats cents for an editable input field, e.g. 3240 → "32,40". */
export function centsToInput(cents: number): string {
  return formatMoney(cents, { sign: 'never', currency: false });
}
