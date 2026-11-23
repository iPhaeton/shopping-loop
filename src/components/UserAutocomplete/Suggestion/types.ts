import type { UserSuggestion } from '../../../lib/membersApi/types';
import type { InviteTarget } from '../types';

export type Props = {
  user: UserSuggestion;
  /** Whether a row sits above this one — another name, or the address row (task 47). */
  divided: boolean;
  disabled: boolean;
  onSelect: (target: InviteTarget) => void;
};
