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

export type Answer = (typeof ANSWERS)[number];
