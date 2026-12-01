import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { signedEffect } from '@/domain/balances';
import { formatShortDate } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { PAYMENT_METHOD_LABELS, type Movement } from '@/domain/types';
import { t } from '@/i18n/messages/components';
import { useColors } from '@/theme/theme';
import { radius, space, type Palette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

/** Human description of what the movement means, e.g. "et deu", "li has pagat". */
export function describeMovement(m: Movement): string {
  if (m.kind === 'debt') return m.direction === 'owed' ? t('owesYou') : t('youOwe');
  return `${m.direction === 'in' ? t('paidYou') : t('youPaid')} · ${PAYMENT_METHOD_LABELS[m.method]}`;
}

/**
 * Opens the edit sheet: the movement itself, or the group expense it comes from. A recurring
 * occurrence opens the movement sheet too, which shows it read-only and links to its rule.
 */
export function openMovement(m: Movement): void {
  if (m.expenseId) router.push({ pathname: '/despesa', params: { id: m.expenseId } });
  else router.push({ pathname: '/moviment/[id]', params: { id: m.id } });
}

/** Icon, its colour and tile, and the amount colour. Payments get the lime tile. */
function visuals(m: Movement, colors: Palette): { icon: IconName; fg: string; tile: string; amount: string } {
  if (m.kind === 'payment') return { icon: 'check', fg: colors.onAccent, tile: colors.accent, amount: colors.text };
  return m.direction === 'owed'
    ? { icon: 'owedToMe', fg: colors.owedToMe, tile: colors.owedToMeSoft, amount: colors.owedToMe }
    : { icon: 'iOwe', fg: colors.iOwe, tile: colors.iOweSoft, amount: colors.iOwe };
}

type Props = {
  movement: Movement;
  /** Shown instead of the date line (e.g. the person's name in the activity feed). */
  subtitle?: string;
  /** Usually opens the edit sheet. */
  onPress?: () => void;
  onLongPress?: () => void;
};

export function MovementRow({ movement, subtitle, onPress, onLongPress }: Props) {
  const colors = useColors();
  const { icon, fg, tile, amount } = visuals(movement, colors);
  const effect = signedEffect(movement);
  const line = subtitle ?? `${formatShortDate(movement.date)} · ${describeMovement(movement)}`;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? t('openMovementHint') : onLongPress ? t('longPressDeleteHint') : undefined}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={[styles.icon, { backgroundColor: tile }]}>
        <Icon name={icon} size={18} color={fg} />
      </View>
      <View style={styles.middle}>
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.concept}>
          {movement.concept}
        </AppText>
        <View style={styles.lineRow}>
          {movement.expenseId ? <Icon name="group" size={12} color={colors.textMuted} /> : null}
          {movement.ruleId ? <Icon name="repeat" size={12} color={colors.textMuted} /> : null}
          {movement.receipt ? <Icon name="photo" size={12} color={colors.textMuted} /> : null}
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={{ flexShrink: 1 }}>
            {line}
          </AppText>
        </View>
        {movement.note ? (
          <AppText variant="small" color={colors.textFaint} numberOfLines={1} style={styles.note}>
            {movement.note}
          </AppText>
        ) : null}
      </View>
      <AppText variant="amount" color={amount}>
        {formatMoney(effect, { sign: 'always', currency: false })}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md + 2 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md - 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1, gap: 1 },
  concept: { fontSize: 16 },
  note: { fontStyle: 'italic' },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
