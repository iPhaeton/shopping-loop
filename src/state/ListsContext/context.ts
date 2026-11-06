import { createContext } from 'react';

import type { ListsContextValue } from './types';

export const ListsContext = createContext<ListsContextValue | null>(null);
