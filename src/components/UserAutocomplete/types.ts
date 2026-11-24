import type { UserSuggestion } from '../../lib/membersApi/types';

/**
 * Whom `Invite` goes to: a person a name search found, or an email address typed whole (task 47).
 * The address is trimmed and lowercased, as the database keeps it.
 */
export type InviteTarget = ({ kind: 'person' } & UserSuggestion) | { kind: 'address'; email: string };

export type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSelect: (target: InviteTarget) => void;
  /** What the parent currently holds selected — gates the search and hides the suggestion list once
   * something is picked, without this component duplicating state the parent already owns. */
  selected: InviteTarget | null;
  /** Whether `Invite` is live — the parent's call: somebody picked, and nothing in flight. */
  canInvite: boolean;
  onInvite: () => void;
  /**
   * The list being shared. An owner is then not offered its members, nor anyone already invited to
   * it — the database filters them before picking five (task 28; backlog #23).
   */
  listId?: string;
  disabled?: boolean;
};
