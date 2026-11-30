import { StyleSheet, Text, type TextProps } from 'react-native';

import { useColors } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

const variants = StyleSheet.create({
  hero: { fontFamily: fonts.display, fontSize: 56, lineHeight: 60, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  amountLarge: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  amount: { fontFamily: fonts.display, fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  largeTitle: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8 },
  title: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
  bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.7, textTransform: 'uppercase' },
});

export type TextVariant = keyof typeof variants;

type Props = TextProps & {
  variant?: TextVariant;
  color?: string;
};

/** All app text goes through this component so typography stays consistent. Respects the user's font scaling. */
export function AppText({ variant = 'body', color, style, ...rest }: Props) {
  const colors = useColors();
  return <Text {...rest} style={[variants[variant], { color: color ?? colors.text }, style]} maxFontSizeMultiplier={1.6} />;
}
