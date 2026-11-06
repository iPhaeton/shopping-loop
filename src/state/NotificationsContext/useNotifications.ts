import { useContext } from 'react';

import { NotificationsContext } from './context';
import type { NotificationsContextValue } from './types';

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error('useNotifications must be used inside a <NotificationsProvider>');
  return value;
}
