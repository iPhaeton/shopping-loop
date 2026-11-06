import type { Notification } from '../../../lib/notificationsApi/types';
import type { NotificationsScreenProps } from '../../../navigation/types';
import type { List } from '../../../state/types';
import type { Answer } from '../types';

export type Props = {
  notification: Notification;
  /** The ids that were unread when this visit first loaded them. */
  dots: ReadonlySet<string>;
  inFlight: { id: string; answer: Answer } | null;
  /** The card whose Block confirm is open, by notification id. */
  confirmingBlockId: string | null;
  setConfirmingBlockId: (id: string | null) => void;
  answer: (n: Extract<Notification, { kind: 'list_invitation' }>, choice: Answer) => Promise<void>;
  lists: List[];
  /** The screen's render time, so every card's age is measured from the same moment. */
  now: number;
  navigation: NotificationsScreenProps['navigation'];
};
