import type { ANSWERS } from './constants.ts';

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
  role: string | null;
  status: string | null;
  available: boolean | null;
};

/** A row of `my_blocked_users`. */
export type BlockedRow = { user_id: string; name: string; blocked_at: string };

export type Answer = (typeof ANSWERS)[number];
