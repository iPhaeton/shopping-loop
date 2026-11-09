import { HANDLE_PATTERN } from '../handles/constants.ts';

export const SENT = { status: 'sent_to_device' } as const;

export const DIRECTION = ['asc', 'desc'] as const;

export const SCREENS = ['Lists', 'ListDetail', 'Sharing', 'Account', 'Notifications', 'BlockedPeople'] as const;
export const NEEDS_LIST: readonly string[] = ['ListDetail', 'Sharing'];

export const LIST_HANDLE = { type: 'string', pattern: HANDLE_PATTERN.L } as const;
