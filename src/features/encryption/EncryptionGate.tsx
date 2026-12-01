import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useEncryptionStatus } from '@/crypto/encryption';
import { useSession } from '@/features/account/session';

import { EncryptionPanel } from './EncryptionPanel';

/**
 * Covers the whole app while the account is encrypted and this device lacks the key: until the
 * recovery code is entered the app would look empty, and nothing done meanwhile could sync.
 * Rendered by the root layout above the navigator.
 */
export function EncryptionGate() {
  const session = useSession();
  const status = useEncryptionStatus(session?.user.id);
  // Showing a new code after "I lost the code": the status is already 'off' by then.
  const [inFlow, setInFlow] = useState(false);
  const gate = useMemo(() => ({ onFlow: setInFlow }), []);
  const locked = status === 'locked';
  const visible = locked || inFlow;

  useEffect(() => {
    // Sheets are native modals drawn above this view: close them (and anything pushed).
    if (locked && router.canDismiss()) router.dismissAll();
  }, [locked]);

  if (!visible) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <EncryptionPanel gate={gate} />
    </View>
  );
}
