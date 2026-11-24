import type { Result } from '../../../lib/listsApi/types';
import type { PendingInvitation } from '../../../lib/membersApi/types';

export type Props = {
  invitation: Extract<PendingInvitation, { kind: 'address' }>;
  /** When `Invited …` is measured from: the screen's, so it moves on at the next read. */
  now: number;
  /** The screen's hint colour, picked against the land the hint lies on. */
  hintColor: string;
  pending: boolean;
  run: (call: () => Promise<Result>) => Promise<boolean>;
  confirmingWithdrawId: string | null;
  setConfirmingWithdrawId: (invitationId: string | null) => void;
};
