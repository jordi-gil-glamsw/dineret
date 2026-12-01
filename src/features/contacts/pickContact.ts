// Native (iOS/Android): pick one person from the phone's address book with the system picker.
//
// The legacy picker (expo-contacts/legacy) is used on purpose: on iOS it returns the chosen
// contact's data straight from CNContactPickerViewController, which needs no access to the
// address book (no permission prompt). The newer Contact.presentPicker() only returns an id
// and reading its name or phones needs full access. Android has no such picker in
// expo-contacts: reading the chosen contact needs READ_CONTACTS, asked for right before.
import { presentContactPickerAsync, requestPermissionsAsync } from 'expo-contacts/legacy';
import { Platform } from 'react-native';

import { pickPhone } from '@/domain/phone';

import { deviceCallingCode } from './region';

/** The address book exists (hidden on web). */
export const canPickContact = true;

export type PickedContact = {
  name: string;
  /** Normalized (see domain/phone.ts); missing when the contact has no usable number. */
  phone?: string;
};

export type PickContactResult = PickedContact | { error: 'permission' } | null;

/** Same limit as the contacts.name column. */
const MAX_NAME = 100;

/** Opens the system contact picker; null if cancelled or the chosen contact has no name. */
export async function pickContact(): Promise<PickContactResult> {
  if (Platform.OS === 'android') {
    const permission = await requestPermissionsAsync();
    if (!permission.granted) return { error: 'permission' };
  }
  const contact = await presentContactPickerAsync();
  if (!contact) return null;
  const name = (contact.name || [contact.firstName, contact.lastName].filter(Boolean).join(' ') || contact.company || '')
    .trim()
    .slice(0, MAX_NAME);
  if (!name) return null;
  const phone = pickPhone(contact.phoneNumbers, deviceCallingCode());
  return phone ? { name, phone } : { name };
}
