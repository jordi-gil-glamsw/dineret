import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { FieldGroup, TextField } from '@/components/Field';
import { SheetHeader } from '@/components/SheetHeader';
import { formatPhone, normalizePhone } from '@/domain/phone';
import { deviceCallingCode } from '@/features/contacts/region';
import { t } from '@/i18n/messages/contact';
import { renameContact, setContactPhone, useContact } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { sheetMaxWidth, space } from '@/theme/tokens';

/** Edit a person: name and phone number (optional). */
export default function EditContactSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const contact = useContact(id);
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const [name, setName] = useState(contact?.name ?? '');
  const [phoneText, setPhoneText] = useState(contact?.phone ? formatPhone(contact.phone) : '');
  const [error, setError] = useState<string | null>(null);

  if (!contact) {
    return (
      <View style={[styles.root, styles.content]}>
        <SheetHeader title={t('person')} onCancel={() => router.back()} />
        <AppText variant="body" color={colors.textMuted}>
          {t('gone')}
        </AppText>
      </View>
    );
  }

  const trimmed = name.trim();
  // Empty = no phone; otherwise it must be a valid number (null = invalid).
  const phone = phoneText.trim() ? normalizePhone(phoneText, deviceCallingCode()) : undefined;
  const nameChanged = trimmed !== contact.name;
  const phoneChanged = phone !== null && phone !== contact.phone;
  const canSave = trimmed.length > 0 && phone !== null && (nameChanged || phoneChanged);

  const save = () => {
    if (!canSave) return;
    if (nameChanged && renameContact(contact.id, trimmed) === 'duplicate') {
      setError(t('duplicate', { name: trimmed }));
      return;
    }
    if (phoneChanged) setContactPhone(contact.id, phone);
    router.back();
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={t('title')} onCancel={() => router.back()} onConfirm={save} confirmDisabled={!canSave} />

      <View style={styles.avatar}>
        <Avatar name={trimmed || contact.name} size={64} />
      </View>

      <FieldGroup>
        <TextField
          label={t('name')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder={t('namePlaceholder')}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={save}
          autoFocus
        />
        <TextField
          label={t('phone')}
          value={phoneText}
          onChangeText={(text) => {
            setPhoneText(text);
            setError(null);
          }}
          placeholder={t('phonePlaceholder')}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          returnKeyType="done"
          onSubmitEditing={save}
          last
        />
      </FieldGroup>

      {phone === null ? (
        <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
          {t('invalidPhone')}
        </AppText>
      ) : (
        <AppText variant="small" color={colors.textMuted}>
          {t('phoneHint')}
        </AppText>
      )}

      {contact.phone && phoneText.trim() ? <Button label={t('removePhone')} variant="danger" icon="trash" onPress={() => setPhoneText('')} /> : null}

      {error ? (
        <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  avatar: { alignItems: 'center' },
}));
