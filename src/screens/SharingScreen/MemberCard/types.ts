import type { Result } from '../../../lib/listsApi/types';
import type { Member } from '../../../lib/membersApi/types';

export type Props = {
  member: Member;
  /** The signed-in account, whose own row reads differently. */
  userId: string;
  listId: string;
  manageable: boolean;
  soleOwner: boolean;
  pending: boolean;
  run: (call: () => Promise<Result>) => Promise<boolean>;
  confirmingLeave: boolean;
  setConfirmingLeave: (confirming: boolean) => void;
  confirmingRemoveUserId: string | null;
  setConfirmingRemoveUserId: (userId: string | null) => void;
};
