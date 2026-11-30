import { StyleSheet, useColorScheme } from 'react-native';

import { useSettings } from '@/store/store';

import { palettes, type ColorScheme, type Palette } from './tokens';

/** The scheme the app draws with: the user's choice in Ajustos, or the system's. */
export function useScheme(): ColorScheme {
  const { appearance } = useSettings();
  const system = useColorScheme();
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return system === 'dark' ? 'dark' : 'light';
}

/** The active palette. Read colours from here inside components, never from a module constant. */
export function useColors(): Palette {
  return palettes[useScheme()];
}

/**
 * Themed StyleSheet: `const useStyles = makeStyles((c) => ({ ... }))` at module level,
 * then `const styles = useStyles()` in the component. One sheet per scheme, created once.
 */
/** What StyleSheet.create accepts (RN doesn't export a public name for it). */
type Styles = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<T extends Styles>(factory: (colors: Palette) => T & Styles): () => Readonly<T> {
  const cache: Partial<Record<ColorScheme, Readonly<T>>> = {};
  return function useStyles(): Readonly<T> {
    const scheme = useScheme();
    return (cache[scheme] ??= StyleSheet.create(factory(palettes[scheme])));
  };
}

/** Stable avatar tint for a name, from the active palette. */
export function avatarTint(name: string, colors: Palette): readonly [bg: string, fg: string] {
  let hash = 0;
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return colors.avatarTints[Math.abs(hash) % colors.avatarTints.length];
}
