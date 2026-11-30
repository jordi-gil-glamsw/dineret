/** Design tokens for visual direction "Paper i llima": a light (paper) and a dark (ink) palette. */

export type Palette = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  /** Selected segment of a SegmentedControl, over `surfaceMuted`. */
  selectedFill: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Brand lime. A FILL only (buttons, selected pills, progress); text on it uses `onAccent`. */
  accent: string;
  onAccent: string;
  /** Accent used as text or icon colour on `bg`/`surface` (links, ghost buttons): readable in both modes. */
  accentText: string;
  owedToMe: string; // they owe me (blue)
  iOwe: string; // I owe (orange)
  /** Soft backgrounds behind owed/owe icons and selected segments. */
  owedToMeSoft: string;
  iOweSoft: string;
  danger: string;
  success: string;
  scrim: string;
  /**
   * The hero card (net balance, a person's balance): tinted with the brand lime,
   * pale on the light theme, dark olive on the dark theme. Decimals use `heroMuted`.
   */
  hero: string;
  heroBorder: string;
  heroText: string;
  heroMuted: string;
  heroOwedToMe: string;
  heroIOwe: string;
  heroTrack: string;
  /** Fill of a progress bar on the hero card. */
  heroProgress: string;
  /** Avatar background/foreground pairs, picked from the name. */
  avatarTints: readonly (readonly [bg: string, fg: string])[];
};

export const lightColors: Palette = {
  bg: '#F4F2EC',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceMuted: '#E9E6DE',
  border: '#E1DDD3',
  borderStrong: '#C9C4B9',
  selectedFill: '#FFFFFF',
  text: '#18181B',
  textMuted: '#625E57',
  textFaint: '#78746C',
  accent: '#C8F169',
  onAccent: '#18181B',
  accentText: '#18181B',
  owedToMe: '#1D64C8',
  iOwe: '#A94F0A',
  owedToMeSoft: '#E2ECFB',
  iOweSoft: '#FCE8D6',
  danger: '#B3261E',
  success: '#2E7D32',
  scrim: 'rgba(24,24,27,0.45)',
  hero: '#E8F4C4',
  heroBorder: '#D6E8A3',
  heroText: '#18181B',
  heroMuted: '#4F5A33',
  heroOwedToMe: '#1D64C8',
  heroIOwe: '#A94F0A',
  heroTrack: '#D3E5A0',
  heroProgress: '#5E8C12',
  avatarTints: [
    ['#E2ECFB', '#1D4F99'],
    ['#FCE8D6', '#8A3E06'],
    ['#E3F1DA', '#2F6A1F'],
    ['#EEE4F8', '#6A2D8F'],
    ['#FBE3E6', '#8C2434'],
    ['#DDF2EE', '#1C6156'],
  ],
};

export const darkColors: Palette = {
  bg: '#0F1012',
  surface: '#1A1B1F',
  surfaceRaised: '#1F2024',
  surfaceMuted: '#26282D',
  border: '#2B2D33',
  borderStrong: '#44474F',
  selectedFill: '#3A3C43',
  text: '#F3F2EE',
  textMuted: '#A3A19B',
  textFaint: '#8A8882',
  accent: '#C8F169',
  onAccent: '#18181B',
  accentText: '#C8F169',
  owedToMe: '#7DB8FF',
  iOwe: '#FFB067',
  owedToMeSoft: '#1E2B40',
  iOweSoft: '#3A2A1C',
  danger: '#FF8A80',
  success: '#34C759',
  scrim: 'rgba(0,0,0,0.62)',
  hero: '#1C2112',
  heroBorder: '#2D3519',
  heroText: '#F3F2EE',
  heroMuted: '#A9B38C',
  heroOwedToMe: '#7DB8FF',
  heroIOwe: '#FFB067',
  heroTrack: '#2D3519',
  heroProgress: '#C8F169',
  avatarTints: [
    ['#1E2B40', '#9CC6FF'],
    ['#3A2A1C', '#FFC28F'],
    ['#22301D', '#B5E39B'],
    ['#2F2238', '#D8B4F2'],
    ['#3A1F25', '#F5A8B4'],
    ['#183330', '#8FE3CF'],
  ],
};

export type ColorScheme = 'light' | 'dark';

export const palettes: Record<ColorScheme, Palette> = { light: lightColors, dark: darkColors };

/** Font family names as registered by @expo-google-fonts in the root layout. */
export const fonts = {
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  display: 'BricolageGrotesque_600SemiBold',
  displayBold: 'BricolageGrotesque_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, xxl: 28, pill: 999 } as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp). */
export const touchTarget = 44;

/** Max width of form sheets, so they stay readable on desktop browsers. */
export const sheetMaxWidth = 600;

/** Colour for a contact balance (positive = owed to me). */
export function balanceColor(cents: number, colors: Palette): string {
  if (cents > 0) return colors.owedToMe;
  if (cents < 0) return colors.iOwe;
  return colors.textMuted;
}
