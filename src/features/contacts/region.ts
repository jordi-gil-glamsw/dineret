import { getLocales } from 'expo-localization';

import { callingCodeForRegion } from '@/domain/phone';

/** Country calling code for numbers typed or picked without one: the device's region. */
export function deviceCallingCode(): string {
  const region = getLocales().find((l) => l.regionCode)?.regionCode;
  return callingCodeForRegion(region);
}
