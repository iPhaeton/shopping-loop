import type { BlockedUser } from '../../../lib/notificationsApi/types';

export type Props = {
  person: BlockedUser;
  unblocking: ReadonlySet<string>;
  unblock: (person: BlockedUser) => Promise<void>;
};
