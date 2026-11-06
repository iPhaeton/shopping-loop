import { useContext } from 'react';

import { ThemeContext } from './context';
import type { ThemeContextValue } from './types';

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
