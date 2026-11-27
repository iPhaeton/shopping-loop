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
 * row without a note (uuid, three timestamps, a 40-character title, as PostgREST serialises them)
 * is 418, rounded down. Bounded above by `MAX_ROWS` by construction.
 *
 * **Notes (task 49) count against it.** A row with no note still carries `"note":null`, 12 B. Measured
 * on local with `json_agg`, as PostgREST serialises a page, over 400 rows of 4- to 28-character titles
 * a third of them done (task 49 step 3):
 * - before notes, 65.2 kB (163 B a row); with no note on any row, 70.0 kB;
 * - realistic, one row in five with a note of about 50 characters: **74.0 kB**, inside the budget;
 * - every note at the 1,000-character limit (D10's worst case, accepted): 469 kB in Latin script,
 *   787 kB in Cyrillic, two bytes a letter.
 *
 * The budget assumes short titles and short notes. Both are capped (100 and 1,000 characters), but
 * only realistic use keeps a page near 75 kB, so this is a promise about how the app is used.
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

export const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at, note';

/**
 * Both list reads select this. `created_at` is the membership's — when you joined the list — and
 * is what lists are ordered and paged by; the list's own timestamps are not read at all.
 */
export const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
