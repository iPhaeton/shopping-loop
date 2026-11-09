import { HANDLE_PATTERN } from '../handles/constants.ts';

export const KINDS: readonly string[] = ['list_invitation', 'invitation_accepted', 'invitation_declined'];

export const ANSWERS = ['accept', 'decline', 'block'] as const;

export const INVITATION_ID = {
  type: 'string',
  pattern: HANDLE_PATTERN.V,
  description: 'An invitation handle from list_notifications.',
} as const;

export const USER_ID = {
  type: 'string',
  pattern: HANDLE_PATTERN.P,
  description: 'A person handle from list_blocked_people.',
} as const;
