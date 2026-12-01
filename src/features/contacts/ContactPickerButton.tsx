import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { Button } from '@/components/Button';
import { t } from '@/i18n/messages/addressBook';
import { notify } from '@/lib/dialogs';

import { canPickContact, pickContact, type PickedContact } from './pickContact';

/** "From contacts" button: opens the system contact picker. Renders nothing on web. */
export function ContactPickerButton({ onPick, style }: { onPick: (contact: PickedContact) => void; style?: StyleProp<ViewStyle> }) {
  const [busy, setBusy] = useState(false);
  if (!canPickContact) return null;

  const open = async () => {
    setBusy(true);
    try {
      const result = await pickContact();
      if (result === null) return;
      if ('error' in result) notify(t('permissionTitle'), t('permissionBody'));
      else onPick(result);
    } catch {
      notify(t('failedTitle'), t('failedBody'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      label={t('fromContacts')}
      accessibilityHint={t('fromContactsHint')}
      icon="contacts"
      variant="secondary"
      disabled={busy}
      onPress={open}
      style={style}
    />
  );
}
