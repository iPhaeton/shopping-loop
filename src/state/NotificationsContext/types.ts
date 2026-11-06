import type { ReactNode } from 'react';

export type NotificationsContextValue = {
  /** How many notifications are unread — `null` until the first answer, so a cold start offline
   * shows no dot rather than a guess. */
  unread: number | null;
  /** Reads the count again — after the Notifications screen marks a page read, say. */
  refreshUnread: () => Promise<void>;
};

export type Props = { children: ReactNode };
