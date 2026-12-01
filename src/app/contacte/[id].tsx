import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { FieldGroup, TextField } from '@/components/Field';
import { SheetHeader } from '@/components/SheetHeader';
import { t } from '@/i18n/messages/contact';
import { renameContact, useContact } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { sheetMaxWidth, space } from '@/theme/tokens';

/** Edit a person (for now, their name). */
export default function EditContactSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const contact = useContact(id);
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const [name, setName] = useState(contact?.name ?? '');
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
  const canSave = trimmed.length > 0 && trimmed !== contact.name;

  const save = () => {
    if (!canSave) return;
    const result = renameContact(contact.id, trimmed);
    if (result === 'duplicate') {
      setError(t('duplicate', { name: trimmed }));
      return;
    }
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
          last
        />
      </FieldGroup>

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
