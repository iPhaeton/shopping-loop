import type { ReactNode } from 'react';

import type { ThemePreference } from '../../lib/themePreference/types';
import type { Palette, ThemeName } from '../../theme/types';

export type ThemeContextValue = {
  /** The palette on screen now — under Auto, whichever the sun says. */
  name: ThemeName;
  /** What native surfaces are told — the status bar, the keyboard, system dialogs. */
  scheme: 'light' | 'dark';
  colors: Palette;
  /** What the person chose on this device. */
  preference: ThemePreference;
  /** Under Auto, when it next switches — `Night from 19:12`; otherwise `null`. */
  nextChange: string | null;
  /** Applies at once and persists. */
  setPreference: (preference: ThemePreference) => void;
};

export type Props = { children: ReactNode };
