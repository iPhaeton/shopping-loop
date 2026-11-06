import type { BlockedUser } from '../../lib/notificationsApi/types';

/** A stable empty array while the first page loads, so the `FlatList`'s `data` never allocates one. */
export const NONE: BlockedUser[] = [];
