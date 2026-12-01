/**
 * Phone numbers of the people the user tracks.
 *
 * Stored format: international number as digits only, country calling code included and no
 * leading "+" or "00" (E.164 without the plus), e.g. "34612345678". That is exactly what
 * https://wa.me/<number> expects, and it compares equal whatever way it was typed.
 */

/** E.164 allows up to 15 digits; fewer than 8 can't be a full international number. */
const MIN_DIGITS = 8;
const MAX_DIGITS = 15;

/** Country calling codes for the regions the app is most likely used in (ISO 3166-1 alpha-2). */
const CALLING_CODES: Record<string, string> = {
  ES: '34',
  AD: '376',
  FR: '33',
  PT: '351',
  IT: '39',
  GB: '44',
  IE: '353',
  DE: '49',
  NL: '31',
  BE: '32',
  LU: '352',
  CH: '41',
  AT: '43',
  DK: '45',
  SE: '46',
  NO: '47',
  FI: '358',
  PL: '48',
  RO: '40',
  GR: '30',
  MA: '212',
  US: '1',
  CA: '1',
  MX: '52',
  AR: '54',
  BR: '55',
  CL: '56',
  CO: '57',
  PE: '51',
  VE: '58',
  EC: '593',
  UY: '598',
};

/**
 * Calling codes whose national numbers start with a trunk "0" that is dropped after the
 * country code (e.g. UK 07700 900123 → 44 7700 900123). Italy and Spain keep every digit.
 */
const TRUNK_ZERO = new Set(['33', '44', '353', '49', '31', '32', '41', '43', '358', '40', '212', '54', '55', '51']);

/** Used when the device region is unknown or not in the table. */
export const DEFAULT_CALLING_CODE = '34';

/** Calling code for a device region ("ES", "gb"…), or DEFAULT_CALLING_CODE. */
export function callingCodeForRegion(region: string | null | undefined): string {
  return (region && CALLING_CODES[region.toUpperCase()]) || DEFAULT_CALLING_CODE;
}

/**
 * Normalizes a phone number as typed or as it comes from the address book
 * ("+34 612 34 56 78", "0034-612345678", "612 345 678"…) to the stored format.
 * Numbers without an international prefix get `callingCode` (the device's country).
 * Returns null when it doesn't look like a phone number.
 */
export function normalizePhone(raw: string, callingCode: string = DEFAULT_CALLING_CODE): string | null {
  const text = raw.trim();
  if (!text) return null;
  // Only digits, spaces and the usual separators; anything else (letters, extensions) is rejected.
  if (!/^\+?[\d\s\-(). /]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  let international: string;
  if (text.startsWith('+')) international = digits;
  else if (digits.startsWith('00')) international = digits.slice(2);
  else {
    let national = digits;
    if (callingCode === '1' && national.length === 11 && national.startsWith('1')) national = national.slice(1);
    else if (TRUNK_ZERO.has(callingCode) && national.startsWith('0')) national = national.slice(1);
    international = callingCode + national;
  }
  if (international.startsWith('0')) return null;
  if (international.length < MIN_DIGITS || international.length > MAX_DIGITS) return null;
  return international;
}

/** How a stored number is shown: "+34612345678". */
export function formatPhone(phone: string): string {
  return `+${phone}`;
}

export type PhoneCandidate = { number?: string; label?: string; isPrimary?: boolean };

const MOBILE_LABEL = /mobile|mòbil|movil|móvil|cell|iphone/i;

/**
 * The number to keep from a contact's list: the primary one, then a mobile, then the first.
 * Returns it normalized, or undefined when none is usable.
 */
export function pickPhone(numbers: readonly PhoneCandidate[] | undefined, callingCode: string): string | undefined {
  if (!numbers?.length) return undefined;
  const ranked = [
    ...numbers.filter((n) => n.isPrimary),
    ...numbers.filter((n) => !n.isPrimary && n.label && MOBILE_LABEL.test(n.label)),
    ...numbers,
  ];
  for (const n of ranked) {
    const phone = n.number ? normalizePhone(n.number, callingCode) : null;
    if (phone) return phone;
  }
  return undefined;
}
