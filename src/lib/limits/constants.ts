/**
 * The three limits, mirrored from `supabase/migrations/20261001000000_list_limits.sql`, where the
 * database enforces them. Keep the two equal by hand, the way `MAX_ROWS` and `config.toml` are: the
 * database is the authority, and these exist only so the app can warn before the tap and say what a
 * refusal meant.
 *
 * Their own module rather than beside `MAX_ROWS` in `listsApi.ts`: every list suite mocks
 * `listsApi` at the module boundary, so a screen reading a limit from there would read the mock's
 * copy — and a sentence asserted against its own copy proves nothing.
 */
export const MAX_OWNED_LISTS = 100;
export const MAX_LISTS = 1000;
export const MAX_ITEMS = 1000;

/** The SQLSTATE each limit raises — one per limit, so the code alone says which was hit. */
export const LIMIT_CODES = {
  ownedLists: 'LM001',
  lists: 'LM002',
  items: 'LM003',
} as const;
