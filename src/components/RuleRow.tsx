import { Pressable, StyleSheet, View } from 'react-native';

import { formatShortDate } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { nextOccurrenceDates } from '@/domain/recurring';
import type { RecurringRule } from '@/domain/types';
import { t } from '@/i18n/messages/recurring';
import { useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { describeSchedule } from './RecurrenceFields';

type Props = {
  rule: RecurringRule;
  today: string;
  /** Opens the rule's edit sheet. */
  onPress: () => void;
  onStop: () => void;
};

/** A recurring rule in a person's detail: what it adds, how often, the next date, and "Atura". */
export function RuleRow({ rule, today, onPress, onStop }: Props) {
  const colors = useColors();
  const next = nextOccurrenceDates(rule, today, 1)[0];
  const owed = rule.direction === 'owed';
  const line = [describeSchedule(rule), next ? t('next', { date: formatShortDate(next) }) : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('ruleA11y', { concept: rule.concept })}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
        <View style={[styles.icon, { backgroundColor: owed ? colors.owedToMeSoft : colors.iOweSoft }]}>
          <Icon name="repeat" size={18} color={owed ? colors.owedToMe : colors.iOwe} />
        </View>
        <View style={styles.middle}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {rule.concept}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={2}>
            {line}
          </AppText>
        </View>
        <AppText variant="amount" color={owed ? colors.owedToMe : colors.iOwe}>
          {formatMoney(owed ? rule.amountCents : -rule.amountCents, { sign: 'always', currency: false })}
        </AppText>
      </Pressable>
      <Pressable
        onPress={onStop}
        accessibilityRole="button"
        accessibilityLabel={t('stopA11y', { concept: rule.concept })}
        hitSlop={8}
        style={({ pressed }) => [styles.stop, { borderColor: colors.border }, pressed && { opacity: 0.7 }]}>
        <AppText variant="captionStrong" color={colors.danger}>
          {t('stop')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md + 2 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 40, height: 40, borderRadius: radius.md - 1, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, gap: 1 },
  stop: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2 },
});
