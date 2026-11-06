import { useContext } from 'react';

import { ListsContext } from './context';
import type { ListsContextValue } from './types';

export function useLists(): ListsContextValue {
  const value = useContext(ListsContext);
  if (!value) throw new Error('useLists must be used inside a <ListsProvider>');
  return value;
}
