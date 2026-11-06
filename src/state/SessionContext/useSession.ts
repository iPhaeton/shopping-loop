import { useContext } from 'react';

import { SessionContext } from './context';
import type { SessionContextValue } from './types';

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside a <SessionProvider>');
  return value;
}
