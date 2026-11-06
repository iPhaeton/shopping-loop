import { useContext } from 'react';

import { SortContext } from './context';
import type { SortContextValue } from './types';

export function useSorts(): SortContextValue {
  const value = useContext(SortContext);
  if (!value) throw new Error('useSorts must be used inside a <SortProvider>');
  return value;
}
