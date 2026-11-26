/**
 * PostgREST's `max_rows`, mirrored from `supabase/config.toml` (`[api] max_rows`) so the cap is
 * visible in the code that hits it. Keep the two equal by hand: the config value is a **silent**
 * ceiling — a request for more rows, top-level or embedded, comes back with exactly this many, no
 * error, no header — so nothing here can discover it at runtime. Every explicit limit below is
 * `<= MAX_ROWS` by construction, and both paged reads assert it rather than trust the caller.
 */
export const MAX_ROWS = 1000;

/**
 * Rows per page, from a budget of 100 kB per request: 100,000 B ÷ 239 B for the worst realistic
 * row (uuid, three timestamps, a 40-character title, as PostgREST serialises them) is 418, rounded
 * down. Typical rows are ~183 B, so a full page is ~73 kB. The budget assumes titles of ~40
 * characters or fewer — the column has no length check, so this is a promise about how the app is
 * used, not a guarantee the schema enforces. Bounded above by `MAX_ROWS` by construction.
 */
export const PAGE_SIZE = 400;

/**
 * Lists per page — the user's number (task 23). A list row is a name, a role and three
 * identifiers, far smaller than an item row, so this is nowhere near the item budget above; it is
 * about how many rows the Lists screen is worth drawing before a scroll asks for more. Bounded above
 * by `MAX_ROWS`, and asserted, exactly as `PAGE_SIZE` is.
 */
export const LIST_PAGE_SIZE = 100;

/**
 * The most rows of one list a burst of realtime nudges may name and still be re-read row by row
 * (task 48, D3); past it the provider re-reads the whole list instead. The assistant's batch tools
 * write up to 50 titles per call (`MAX_TITLES` in `supabase/functions/chat/tools/items/constants.ts`),
 * so one batch add stays a row read. It also bounds the request: 50 uuids in one `in (…)` are about
 * 1.9 kB of URL, well under the gateway's 8 kB request line. `fetchItemsByIds` asserts it.
 */
export const MAX_NUDGED_ITEMS = 50;

export const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at';

/**
 * Both list reads select this. `created_at` is the membership's — when you joined the list — and
 * is what lists are ordered and paged by; the list's own timestamps are not read at all.
 */
export const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
