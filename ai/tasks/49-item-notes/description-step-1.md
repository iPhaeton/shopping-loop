# Step 1 — Item notes: the database

User requests (2026-11-26), verbatim, in order. This whole task comes from them:

1. "I want to introduce a new feature: the users should be able to add notes to the items in the
   lists. Suggest a way to do that." The suggestion: a note as a second, smaller line under the
   item's title, edited in the pencil's editor with the title; one nullable column; a write that
   copies `rename_item`.
2. "1. The note under the item should be collapsable. When collapsed, it shows 1 or 2 lines of the
   note. 2. The note should have a limit on the number of characters. Suggest one. 3. How is the
   performance affected if the note becomes a part of an items and is loaded with the item every
   time?" The answers:
   - collapsed at two lines, with a chevron only when the note is longer;
   - 500 characters suggested;
   - notes loaded with the items are cheap at realistic sizes. The worst case is bounded by the
     limit, and the assistant is the expensive reader, so it should get notes only on demand.
3. "Create two tasks: […] 2. Notes: - notes are collapsible and show 2 rows when collapsed - notes
   are stores as an additionnal column in items - the assistant gets a tool to download the notes
   only when needed". The other task is task 48: change messages name the item, and pull-to-refresh.
4. Answers given before these descriptions were written:
   - a. assistant: "Read and write (Recommended)". The assistant reads notes, and also adds and
     changes them, keeping task 36's rule that it can do everything the app can;
   - b. limit: "1,000";
   - c. search covering notes: the owner first asked how search works now, and whether a trigram
     index is worth it. The answer: search runs on the phone over at most 1,000 rows already
     downloaded, so a database index would not help. Then: "In task 49 - yes, the search should be
     implemented".
5. "Is trigram index worth it for the search done by the assistant tool?", then "An index on the
   notes, not on titles". The answer: the assistant had no database search over notes, and a search
   inside one list scans at most ~1 MB of notes, so an index would not help.
6. "There shoudl be a tool that can find items by the text in the notes." Asked whether it searches
   one list or all lists, the owner answered: "One list or all lists. Add the trigram index on the
   notes."

## Decisions — settled, not open

D1–D3, D6–D8 and D11 come from the requests. D4, D5, D9 and D10 are the suggestion's, not
confirmed one by one.

| # | decision |
|---|---|
| D1 | **A note is a nullable `text` column `note` on `public.items`** (request 3). `null` means no note. A blank note is never stored: the database refuses one, and every writer sends `null` instead. |
| D2 | **At most 1,000 characters**, counted in code points as `items_title_length` counts them (request 4b). |
| D3 | **Folded, a note shows at most 2 lines** under the title (request 3). The control to unfold it appears only when the note runs past 2 lines. Tapping the note unfolds and folds it. The unfolded set lives for one visit to the list screen: it is not saved, not synced, and every visit starts folded. |
| D4 | **Edited in the pencil's editor**: the title field, a multi-line note field under it, and one Save. Save sends a rename only if the title changed, and a note write only if the note changed. Adding an item stays one field. A note is added afterwards. |
| D5 | **Writers and owners edit a note; readers see it.** A binned item shows its note but cannot be edited, as with rename. |
| D6 | **The assistant gets notes only through a tool, when needed** (request 3). `list_items` says only whether an item has a note. |
| D7 | **The assistant also writes notes** (request 4a), through a tool modelled on `rename_item`. |
| D8 | **Search in a list matches a row's title or its note** (request 4c). A row matched only by its note shows the note unfolded while the query matches. No server change and no index: search runs on the phone over the list's rows, and a query completes the list first (up to `COMPLETION_CAP` 2,000 rows; a list holds at most 1,000 items). The assistant's `list_items` `query` still matches titles only (step 4). |
| D9 | **Realtime needs nothing.** `notify_on_item_change` fires on any update of `items`. With task 48, the change message names the item, and the phone re-reads that row, note included. Task 48 is best landed first, but neither depends on the other. |
| D10 | **Accepted costs of 1,000 characters.** A page of 400 items, every one with a full note: ~400 kB in Latin script and ~800 kB in Cyrillic, against today's 100 kB page budget (`PAGE_SIZE` in [listsApi/constants.ts](../../../src/lib/listsApi/constants.ts)). A row whose note exceeds ~2 kB (1,000 Cyrillic letters plus the rest of the row) is compressed or moved out of line by Postgres. The phone's one cached blob grows with notes. All are accepted, as realistic notes are short. Step 3 measures one realistic page. |
| D11 | **The assistant can find items by the text in their notes, in one list or in all of the caller's lists** (request 6), with a tool of its own (step 4). It returns item handles, never note text. **A trigram index on `items.note` backs it** (request 6), built in this step's migration. Its search needs at least 3 characters, the trigram floor ([trigram-index-needs-three-characters](../../kb/entries/trigram-index-needs-three-characters.md)). |

## The steps

| step | delivers |
|---|---|
| 1 (this) | the migration: the column, its two checks, `set_item_note`. Local only. No app change, and the shipped app keeps working (it selects named columns) |
| 2 | mockups of notes on a list, signed off by the owner. No app code |
| 3 | the app: reading, showing, folding and editing notes, offline writes included |
| 4 | the assistant: a note-reading tool, a note-search tool, a note-writing tool, `list_items`' `hasNote` |
| 5 | the privacy pages, and staging |

- Steps 1 and 2 are independent.
- Step 3 needs steps 1 and 2. Step 4 needs step 1. Step 5 needs steps 3 and 4.
- **Production is not part of this task.** Step 5's log ends with the release checklist.

**Scope change.** [scope-boundaries](../../kb/entries/scope-boundaries.md) gains item notes. Step 3
lands that, as users can reach notes from then on, and step 4 adds the assistant's part.

## The migration

One file, `supabase/migrations/<yyyymmdd>000000_item_notes.sql`, dated the day it is written, sorting
after every migration present then (task 48's included, if it has landed). Apply it locally through
`psql` and insert its `schema_migrations` row by hand: `migration up --local` refuses while the
AI-chat branches' rows sit in local ([supabase-local-stack](../../kb/entries/supabase-local-stack.md)).
Never `db reset`.

- `alter table public.items add column note text;`, nullable with no default, so existing rows read
  `null`.
- `items_note_length check (char_length(note) <= 1000)` and
  `items_note_not_blank check (note is null or length(trim(note)) > 0)`. Write them as
  [20261109000000_name_length.sql](../../../supabase/migrations/20261109000000_name_length.sql)
  writes `items_title_length`.
- **`set_item_note(p_item_id uuid, p_note text) returns public.write_outcome`**, copied from
  `rename_item`'s newest definition, in
  [20260920000000_session_revocation.sql](../../../supabase/migrations/20260920000000_session_revocation.sql)
  (first written in [20260911000000_rename_item.sql](../../../supabase/migrations/20260911000000_rename_item.sql),
  whose comments explain it), with `note = p_note` in place of `title = p_title`. The rules carried over:
  - `security definer`, `set search_path = ''`;
  - the three-way zero-row split **in the same order**, permission before the last tombstone
    branch;
  - no `trim`: the client sends the note the row should have, and `null` clears it;
  - the 23514s come from the checks;
  - the `public.session_still_valid()` guard every write RPC carries
    ([session-still-valid-guards-writes](../../kb/entries/session-still-valid-guards-writes.md));
  - revoke from `public, anon`, grant to `authenticated`, `notify pgrst, 'reload schema'`.
- **The trigram index (D11):** `create index items_note_trgm_idx on public.items using gin (note
  gin_trgm_ops) where note is not null;`. `pg_trgm` is already installed
  ([20260922000000_share_by_name.sql](../../../supabase/migrations/20260922000000_share_by_name.sql)).
  On a plain column, not `lower(note)`, because step 4's search is PostgREST's `ilike` on `note`,
  which a `gin_trgm_ops` index serves case-insensitively. Partial, because most items have no
  note. Step 4's query states `note is not null` itself, so the planner never has to prove it.
  Comment the index with who uses it (only the assistant's note search; the app searches on the
  phone) and the 3-character floor.
- **No policy, grant or trigger change.** Clients still hold no UPDATE on `items`
  ([server-stamps-done-at](../../kb/entries/server-stamps-done-at.md)), and reading `note` needs
  nothing new: the select policy covers whole rows.

## Tests (psql, against local)

Inside `begin … rollback`, with a real `session_id`
([session-still-valid-guards-writes](../../kb/entries/session-still-valid-guards-writes.md)):

- a writer's and an owner's `set_item_note` is `applied`, and `null` clears the note;
- a reader gets 42501;
- a stranger holding the id gets 42501, even when the item is binned (the order);
- a binned item, and an item on a binned list, give `target_deleted` to a writer;
- a purged id gives `target_deleted`;
- 1,000 code points of `ł` or an emoji are accepted; 1,001 give 23514; `'  '` gives 23514;
- `explain` of `select id from public.items where note is not null and note ilike '%deli%'` plans on
  `items_note_trgm_idx` once enough rows have notes (`set enable_seqscan = off` on a small local
  table proves the index is usable; step 4 measures at scale);
- one `list/changed` reaches each member (with `itemId` if task 48 has landed);
- `pg_proc.proacl` shows `authenticated` only.

## After this step

Write `implementation-log-step-1.md`, ending in **KB candidates**: the table below, corrected to
what was done.

## KB impact

| entry | change |
|---|---|
| server-stamps-done-at | `set_item_note` is one more item write through a definer RPC, for the same reason as `rename_item` (clients hold no UPDATE on `items`) |
| session-still-valid-guards-writes | the count of write RPCs that check `auth.sessions` (nineteen today) goes up by one |
| trigram-index-needs-three-characters | a second trigram index, `items_note_trgm_idx`, with the same 3-character floor |
