import { Pressable } from 'react-native';

import { makeStyles, useColors } from '@/theme/theme';
import { radius, space, touchTarget } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** Selectable pill (filters, payment method, quick amounts). */
export function Chip({ label, selected, onPress }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.selected : styles.idle,
        pressed && { opacity: 0.75 },
      ]}>
      <AppText variant="captionStrong" color={selected ? colors.bg : colors.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  chip: {
    minHeight: touchTarget - 4,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    justifyContent: 'center',
    borderWidth: 1,
  },
  idle: { borderColor: colors.border, backgroundColor: colors.surface },
  selected: { borderColor: colors.text, backgroundColor: colors.text },
}));
