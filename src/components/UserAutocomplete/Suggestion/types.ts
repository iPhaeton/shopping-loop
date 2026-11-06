import type { UserSuggestion } from '../../../lib/membersApi/types';

export type Props = {
  user: UserSuggestion;
  index: number;
  disabled: boolean;
  onSelect: (user: UserSuggestion) => void;
};
