export const LIST_ID = {
  type: 'string',
  format: 'uuid',
  description: 'A list id from a tool result or the context.',
} as const;
export const USER_ID = { type: 'string', format: 'uuid', description: 'A person id from a tool result.' } as const;
export const ROLE = {
  type: 'string',
  enum: ['reader', 'writer', 'owner'],
  description: 'reader sees the list; writer also changes its items; owner also renames, bins and shares it.',
} as const;

/** `UserAutocomplete`'s floor: a shorter search cannot use the name index. */
export const MIN_QUERY = 3;

/** Name searches one turn may make. A cost cap, not a guard. */
export const MAX_SEARCHES = 5;
