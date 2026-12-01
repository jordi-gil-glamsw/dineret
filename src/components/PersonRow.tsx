import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney } from '@/domain/money';
import { t } from '@/i18n/messages/components';
import { useColors } from '@/theme/theme';
import { balanceColor, space } from '@/theme/tokens';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

type Props = {
  id: string;
  name: string;
  balance: number;
  subtitle?: string;
};

export function balanceLabel(balance: number): string {
  if (balance > 0) return t('balanceOwesYou');
  if (balance < 0) return t('balanceYouOwe');
  return t('balanceSettled');
}

/** A person with their balance. Has no background: place it inside a ListGroup. */
export function PersonRow({ id, name, balance, subtitle }: Props) {
  const colors = useColors();
  const amount = formatMoney(balance, { sign: 'always', currency: false });
  return (
    // Pressable + router.push rather than <Link asChild>: on web, Link's slot drops function styles.
    <Pressable
      onPress={() => router.push({ pathname: '/persona/[id]', params: { id } })}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${balanceLabel(balance)} ${formatMoney(balance, { sign: 'never' })}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Avatar name={name} />
      <View style={styles.middle}>
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
          {name}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <View style={styles.right}>
        <AppText variant="amount" color={balanceColor(balance, colors)}>
          {amount}
        </AppText>
        <AppText variant="small" color={colors.textMuted}>
          {balanceLabel(balance)}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md + 2 },
  middle: { flex: 1, gap: 2 },
  name: { fontSize: 16 },
  right: { alignItems: 'flex-end', gap: 1 },
});
