import { HANDLE_PATTERN } from '../handles/constants.ts';

export const MAX_TITLES = 50;
export const MAX_IDS = 200;

export const ITEM_ID = { type: 'string', pattern: HANDLE_PATTERN.I } as const;

export const LIST_ID = {
  type: 'string',
  pattern: HANDLE_PATTERN.L,
  description: 'A list handle from a tool result or the context.',
} as const;
