/**
 * The three list limits, mirrored from `supabase/migrations/20261001000000_list_limits.sql`, where the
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

/**
 * The longest list name, item title or user name, mirrored from
 * `supabase/migrations/20261109000000_name_length.sql` and kept equal by hand. Every field that
 * writes one stops here, so a write queued offline is never refused when it syncs.
 *
 * The database counts code points and React Native's `maxLength` UTF-16 units, where an emoji is
 * two, so the field is never looser than the database. A component imports nothing from `lib/`, so
 * `ItemRow` is handed this as a prop. The chat's tools keep their own copy (`MAX_NAME` in
 * `supabase/functions/chat/tools/tool/constants.ts`), checked once handles are swapped for names.
 */
export const MAX_NAME_LENGTH = 100;
