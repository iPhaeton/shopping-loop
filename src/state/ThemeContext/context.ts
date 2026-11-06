import { createContext } from 'react';

import { day } from '../../theme';
import type { ThemeContextValue } from './types';

/**
 * The default is the day palette, not an error for a missing provider: component and screen suites
 * render without `ThemeProvider`, and this is what lets them do so untouched — and never wait on
 * font loading. In the app, `ThemeProvider` sits above everything that reads this.
 */
export const ThemeContext = createContext<ThemeContextValue>({
  name: 'day',
  scheme: 'light',
  colors: day,
  preference: 'day',
  nextChange: null,
  setPreference: () => {},
});
