import { StyleSheet } from 'react-native';

import type { Palette } from '../../theme/types';
import { useTheme } from './useTheme';

/**
 * The one way a component styles itself against the theme. Called at module scope in place of
 * `StyleSheet.create`, it returns a hook; the component calls that hook at render.
 *
 *     const useStyles = themedStyles((colors) => ({ row: { backgroundColor: colors.surface } }));
 *     …
 *     const styles = useStyles();
 *
 * Styles are built once per palette and kept, so a render costs a map lookup.
 */
export function themedStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (colors: Palette) => T & StyleSheet.NamedStyles<any>
): () => T {
  const cache = new Map<Palette, T>();

  return function useStyles() {
    const { colors } = useTheme();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create(factory(colors));
      cache.set(colors, styles);
    }
    return styles;
  };
}
