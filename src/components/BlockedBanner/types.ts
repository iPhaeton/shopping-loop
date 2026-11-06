import type { Blocked } from '../../state/restorePlan/types';
import type { List } from '../../state/types';

export type Props = {
  blocked: Blocked;
  lists: List[];
  onRestore: () => void;
  onDiscard: () => void;
};
