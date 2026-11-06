import type { ThemeName } from '../../theme/types';

export type ThemeChange = { name: ThemeName; at: Date };

export type ResolvedTheme = {
  /** The palette to paint now. */
  name: ThemeName;
  /** Auto's next switch, if one comes within a day. Always `null` for a fixed choice. */
  next: ThemeChange | null;
  /** The zone whose city's sun decided it; `null` for the fixed-hours fallback or a fixed choice. */
  timeZone: string | null;
};
