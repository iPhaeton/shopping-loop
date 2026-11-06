import type { ThemeName } from '../../theme/types';

/** `'auto'` follows the sun (`src/state/resolveTheme/index.ts`); the other two are fixed. */
export type ThemePreference = ThemeName | 'auto';
