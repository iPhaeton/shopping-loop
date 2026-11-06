import type { Role } from '../../state/types';

export type InvitationStatus = 'pending' | 'accepted' | 'declined';

/** Where the next page starts: the last row read, in the order shown (newest first). */
export type NotificationCursor = { createdAt: string; id: string };

export type Common = {
  id: string;
  createdAt: string;
  readAt: string | null;
  actorId: string;
  actorName: string;
  listId: string;
  listName: string;
};

/**
 * One row of the screen, by `kind`. An invitation carries its own state, read through the join and
 * never copied into the notification: `status`, and `available` — the list is live and the inviter
 * still owns it — which means something only while `status` is `pending`. The two answers go to the
 * inviter and carry nothing more.
 */
export type Notification =
  | (Common & {
      kind: 'list_invitation';
      invitationId: string;
      role: Role;
      status: InvitationStatus;
      available: boolean;
    })
  | (Common & { kind: 'invitation_accepted' })
  | (Common & { kind: 'invitation_declined' });

/** Someone this account blocked, newest block first. */
export type BlockedUser = { userId: string; name: string; blockedAt: string };

/** Where the next page of blocked people starts: the last row read. */
export type BlockedCursor = { blockedAt: string; userId: string };

export type NotificationRow = {
  id: string;
  kind: string;
  created_at: string;
  read_at: string | null;
  actor_id: string;
  actor_name: string;
  list_id: string;
  list_name: string;
  invitation_id: string | null;
  role: Role | null;
  status: InvitationStatus | null;
  available: boolean | null;
};
