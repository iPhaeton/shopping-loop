import { createContext } from 'react';

import type { SortContextValue } from './types';

export const SortContext = createContext<SortContextValue | null>(null);
