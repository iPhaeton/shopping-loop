import type { Notification } from '../../lib/notificationsApi/types';

/** As `NotificationsContext` collapses a burst of nudges: marking n rows read sends n of them. */
export const NUDGE_DEBOUNCE_MS = 300;

/** A stable empty array while the first page loads, so the `FlatList`'s `data` never allocates one. */
export const NONE: Notification[] = [];
