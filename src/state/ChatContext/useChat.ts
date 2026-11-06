import { useContext } from 'react';

import { ChatContext } from './context';
import type { ChatContextValue } from './types';

export function useChat(): ChatContextValue {
  const value = useContext(ChatContext);
  if (!value) throw new Error('useChat must be used inside a <ChatProvider>');
  return value;
}
