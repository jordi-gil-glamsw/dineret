import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PersonRow } from '@/components/PersonRow';
import { EmptyState, ListGroup, Screen } from '@/components/Screen';
import { WalletSwitcher } from '@/components/WalletSwitcher';
import { t } from '@/i18n/messages/people';
import { useContactsWithBalance } from '@/store/store';
import { makeStyles, useColors } from '@/theme/theme';
import { fonts, radius, space, touchTarget } from '@/theme/tokens';

type Filter = 'all' | 'owed' | 'owe' | 'settled';

const FILTERS = [
  { value: 'all', label: 'filterAll' },
  { value: 'owed', label: 'filterOwed' },
  { value: 'owe', label: 'filterOwe' },
  { value: 'settled', label: 'filterSettled' },
] as const satisfies readonly { value: Filter; label: string }[];

function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export default function PeopleScreen() {
  const people = useContactsWithBalance();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const colors = useColors();
  const styles = useStyles();

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return people.filter((p) => {
      if (q && !normalize(p.name).includes(q)) return false;
      if (filter === 'owed') return p.balance > 0;
      if (filter === 'owe') return p.balance < 0;
      if (filter === 'settled') return p.balance === 0;
      return true;
    });
  }, [people, query, filter]);

  return (
    <Screen
      title={t('title')}
      titleAccessory={
        <Pressable
          onPress={() => router.push('/nou')}
          accessibilityRole="button"
          accessibilityLabel={t('addA11y')}
          style={styles.addButton}>
          <Icon name="add" size={20} color={colors.onAccent} />
        </Pressable>
      }>
      <WalletSwitcher />

      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('search')}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={t('search')}
          style={styles.searchInput}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((f) => (
          <Chip key={f.value} label={t(f.label)} selected={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </ScrollView>

      {visible.length === 0 ? (
        <EmptyState
          title={people.length === 0 ? t('emptyTitle') : t('noResultsTitle')}
          message={
            people.length === 0
              ? t('emptyMessage')
              : t('noResultsMessage')
          }
        />
      ) : (
        <ListGroup>
          {visible.map((p) => (
            <PersonRow key={p.id} id={p.id} name={p.name} balance={p.balance} />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  addButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: space.md,
  },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.bodyMedium, fontSize: 15, paddingVertical: 10 },
  filters: { gap: space.sm },
}));
