import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { FieldGroup, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { ListGroup } from '@/components/Screen';
import { SheetHeader } from '@/components/SheetHeader';
import { formatPhone } from '@/domain/phone';
import { ContactPickerButton } from '@/features/contacts/ContactPickerButton';
import type { PickedContact } from '@/features/contacts/pickContact';
import { getLocaleTag } from '@/i18n/core';
import { t } from '@/i18n/messages/editGroup';
import { confirm } from '@/lib/dialogs';
import { addContact, addGroup, deleteGroup, updateGroup, useAllExpenses, useContacts, useGroup } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, sheetMaxWidth, space, touchTarget } from '@/theme/tokens';

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Create a group (no id) or edit one (?id=): name and members. */
export default function EditGroupSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const group = useGroup(id);
  const contacts = useContacts();
  const expenseCount = useAllExpenses().filter((e) => e.groupId === id).length;
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();

  const [name, setName] = useState(group?.name ?? '');
  const [members, setMembers] = useState<string[]>(group?.memberIds ?? []);
  /** People typed in here that don't exist yet; created on save. */
  const [newPeople, setNewPeople] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  /** Phones picked from the address book, by lowercase name; set on save. */
  const [phones, setPhones] = useState<Record<string, string>>({});

  const sorted = useMemo(() => [...contacts].sort((a, b) => a.name.localeCompare(b.name, getLocaleTag())), [contacts]);

  if (id && !group) {
    return (
      <View style={[styles.root, styles.content]}>
        <SheetHeader title={t('title')} onCancel={() => router.back()} />
        <AppText variant="body" color={colors.textMuted}>
          {t('notFound')}
        </AppText>
      </View>
    );
  }

  const memberCount = members.length + newPeople.length;
  const canSave = name.trim().length > 0 && memberCount > 0;

  const toggle = (contactId: string) =>
    setMembers((m) => (m.includes(contactId) ? m.filter((x) => x !== contactId) : [...m, contactId]));

  const phoneOf = (personName: string): string | undefined => phones[personName.trim().toLowerCase()];

  const addPerson = (trimmed: string) => {
    const existing = contacts.find((c) => sameName(c.name, trimmed));
    if (existing) {
      if (!members.includes(existing.id)) setMembers((m) => [...m, existing.id]);
    } else if (!newPeople.some((n) => sameName(n, trimmed))) {
      setNewPeople((p) => [...p, trimmed]);
    }
  };

  const addNewPerson = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    addPerson(trimmed);
    setNewName('');
  };

  const onPick = ({ name: picked, phone }: PickedContact) => {
    if (phone) setPhones((p) => ({ ...p, [picked.toLowerCase()]: phone }));
    addPerson(picked);
  };

  const save = () => {
    if (!canSave) return;
    // Known people picked from the address book get the phone if they had none.
    for (const c of contacts) {
      const phone = phoneOf(c.name);
      if (phone && members.includes(c.id)) addContact(c.name, phone);
    }
    const memberIds = [...members, ...newPeople.map((n) => addContact(n, phoneOf(n)).id)];
    if (group) updateGroup(group.id, { name, memberIds });
    else {
      const created = addGroup(name, memberIds);
      router.back();
      router.push({ pathname: '/grup/[id]', params: { id: created.id } });
      return;
    }
    router.back();
  };

  const onDelete = async () => {
    if (!group) return;
    const message =
      expenseCount > 0
        ? t('deleteWithExpenses', { count: expenseCount })
        : t('deleteKeepsPeople');
    if (await confirm(t('deleteTitle', { name: group.name }), message, t('deleteConfirm'), true)) {
      // Close this sheet and the group's screen behind it.
      router.dismissAll();
      deleteGroup(group.id);
    }
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <SheetHeader title={group ? t('editTitle') : t('newTitle')} onCancel={() => router.back()} onConfirm={save} confirmDisabled={!canSave} />

      <FieldGroup>
        <TextField
          label={t('name')}
          value={name}
          onChangeText={setName}
          placeholder={t('namePlaceholder')}
          autoCapitalize="sentences"
          autoFocus={!group}
          last
        />
      </FieldGroup>

      <View style={{ gap: space.sm }}>
        <AppText variant="captionStrong" color={colors.textMuted}>
          {t('peopleWithYou', { count: memberCount + 1 })}
        </AppText>

        <View style={styles.addRow}>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder={t('addPlaceholder')}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t('newPersonA11y')}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={addNewPerson}
            style={styles.addInput}
          />
          <Pressable
            onPress={addNewPerson}
            disabled={!newName.trim()}
            accessibilityRole="button"
            accessibilityLabel={t('add')}
            style={[styles.addButton, !newName.trim() && { opacity: 0.4 }]}>
            <Icon name="personAdd" size={18} color={colors.onAccent} />
          </Pressable>
        </View>
        <ContactPickerButton onPick={onPick} />

        {newPeople.length > 0 || sorted.length > 0 ? (
          <ListGroup>
            {newPeople.map((n) => {
              const phone = phoneOf(n);
              return (
                <MemberRow
                  key={`new:${n}`}
                  name={n}
                  selected
                  subtitle={phone ? `${t('newTag')} · ${formatPhone(phone)}` : t('newTag')}
                  onPress={() => setNewPeople((p) => p.filter((x) => x !== n))}
                />
              );
            })}
            {sorted.map((c) => (
              <MemberRow key={c.id} name={c.name} selected={members.includes(c.id)} onPress={() => toggle(c.id)} />
            ))}
          </ListGroup>
        ) : null}
        {sorted.length === 0 && newPeople.length === 0 ? (
          <AppText variant="small" color={colors.textMuted}>
            {t('emptyHint')}
          </AppText>
        ) : null}
      </View>

      <Button label={group ? t('save') : t('create')} onPress={save} disabled={!canSave} />
      {group ? <Button label={t('delete')} variant="danger" icon="trash" onPress={onDelete} /> : null}
    </ScrollView>
  );
}

function MemberRow({ name, selected, subtitle, onPress }: { name: string; selected: boolean; subtitle?: string; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={name}
      style={({ pressed }) => [styles.member, pressed && { opacity: 0.75 }]}>
      <Avatar name={name} size={32} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {name}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color={colors.accentText}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.check, selected && styles.checkOn]}>{selected ? <Icon name="check" size={14} color={colors.onAccent} /> : null}</View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.sm, width: '100%', maxWidth: sheetMaxWidth, alignSelf: 'center' },
  addRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  addInput: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    color: colors.text,
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
  },
  addButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget + 12 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
}));
