# Step 1 — implementation log: item notes, the database

2026-11-27. Worktree `.claude/worktrees/49`, branch `worktree-49` (from `feat/ai-chat-voice` at 7ae34c4).
Not committed. Local only.

## What changed

| file | change |
|---|---|
| `supabase/migrations/20261127000000_item_notes.sql` (new) | `items.note text` (nullable, no default); `items_note_length check (char_length(note) <= 1000)` and `items_note_not_blank check (note is null or length(trim(note)) > 0)` in name_length.sql's drop-if-exists/add form; `set_item_note(uuid, text) returns write_outcome`; `find_items_by_note(text, uuid, timestamptz, uuid, integer)`; revoke from `public, anon`, grant to `authenticated`, `notify pgrst` |
| `ai/tasks/49-item-notes/step-1-checks.sql` (new) | the psql checks: one transaction, rolled back, its own fixture; 77 checks |
| `ai/tasks/49-item-notes/note-search-bench/run-function.sh` (new) | `run.sh`'s cold/warm method against the built `find_items_by_note`; refuses to run while an index on `note` exists |

`run.sh`, `seed.sql`, `cleanup.sql` and `results-2026-11-27.md` are unchanged: `run.sh` stays the
record of what the 2026-11-27 results measured.

**`set_item_note`** is `rename_item`'s newest body (20260920000000_session_revocation.sql) with
`set note = p_note`: the `session_still_valid()` guard first, the same `where` (live item, live list,
`role >= 'writer'`), then purged → `target_deleted`, no writer membership → 42501, else
`target_deleted`. No `trim`. Comments carry rename_item.sql's reasons.

**`find_items_by_note`** is `bench_find_items_by_note` plus what the description adds: `list_id` in
the result, the three 22023 refusals, literal-text escaping, the keyset and `p_limit`. One
`return query execute $q$ … $q$ using …`, with the values `$1` pattern (escaped `\` then `%` then `_`,
wrapped in `%`), `$2` `(select auth.uid())`, `$3` list, `$4`/`$5` cursor, `$6` limit. Filters:
`note is not null`, `note ilike $1 escape '\'`, `deleted_at is null`, `list_id in (list_members ⋈
live lists where user_id = $2 and ($3 is null or list_id = $3))`, `($4 is null or (created_at, id) >
($4, $5))`; `order by created_at, id limit $6`. No session guard. The comment gives the three reasons the
description asks for.

## Decisions taken beyond the description

1. **A null `p_query` or `p_limit` is refused with 22023**, the same as an out-of-range one, rather
   than finding nothing (`char_length(null)` would let a null through every check). Messages:
   `'search text must be 3 to 100 characters'`, `'limit must be between 1 and 100'`,
   `'a cursor needs both its created_at and its id'`.
2. **The checks build their own accounts.** No local list had a reader, so `step-1-checks.sql` inserts
   five accounts into `auth.users` and one `auth.sessions` row each, inside the transaction it rolls
   back. A hand-inserted session row is what `session_still_valid()` looks up, so a write passes the
   guard without an OTP sign-in. `postgres` holds INSERT on both tables locally.
   `handle_new_user` makes the `public.users` rows.
3. **The bench script is a new file**, `run-function.sh`, not an edit of `run.sh`. The seed's index
   is left out by filtering, so `seed.sql` stays byte for byte as measured:
   `sed '/items_note_trgm_idx/d' seed.sql | psql … -f -`. That drops both the `create index` and the
   final size query's column naming the index.
4. **Each `revoke` and `grant` sits on one line**, past 100 characters for `find_items_by_note`.
   `supabase-default-grants-defeat-revokes`' `verify:` reads every `revoke execute` line alone and
   fails one that wraps `from public, anon` onto the next. This was found by `kb:audit`, and fixed
   after the local apply. The change is whitespace only, so the applied functions are the same.

## Problems hit (harness only)

- `public.items.id` has no default (the app mints ids), so the fixture's 101 paging rows need
  `gen_random_uuid()`.
- `realtime.messages.id` is a random `uuid`, so it does not give insertion order. The nudge check
  snapshots every message id before the call and reads the messages not in that snapshot.
- The worktree isolation check refuses a Bash call that both `export`s `PATH` and runs `git`. Run git on
  its own; prefix npm with `PATH=…/node/v24.11.0/bin:$PATH` inline.
- `psql` is not on the shell's `PATH`: `/opt/homebrew/bin/psql`.

## Verification

- **Applied locally** with `psql -1 -v ON_ERROR_STOP=1 -f <migration> -c "insert into
  supabase_migrations.schema_migrations (version, name, statements) values ('20261127000000',
  'item_notes', '{}')"`. The AI-chat rows were not touched.
- **`step-1-checks.sql`: 77 checks, all pass**, everything rolled back afterwards (local still 68 users,
  no `49000000-…` rows). Run: `/opt/homebrew/bin/psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -X -q -f ai/tasks/49-item-notes/step-1-checks.sql`.
  - Schema: the column is nullable `text` with no default; both check definitions; no index on `note`;
    `pg_get_function_result` is `TABLE(id uuid, list_id uuid, title text, done_at timestamptz,
    deleted_at timestamptz, created_at timestamptz)`; both functions are `security definer` with
    `search_path=""`; `find_items_by_note` is `plpgsql` and `stable`; `proacl` for both is
    `{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}`, the same as `rename_item`.
    An `anon` call gives 42501 `permission denied for function …`.
  - `set_item_note`: owner and writer get `applied`, and `null` clears the note. 42501 for a reader,
    for a stranger (on a live item, a binned item, and an item on a binned list), and for a member who
    has left. `target_deleted` for a writer on a binned item, a writer on an item of a binned list, and
    a purged id (for a writer and for a stranger). A binned item keeps its note. 1,000 × `ł` and
    1,000 × `😀` are accepted. 1,001 of either gives 23514 `items_note_length`; `'  '` and `''` give
    23514 `items_note_not_blank`. `'  padded  '` is stored untrimmed. A deleted session gives 42501
    `this device has been signed out`. One write sends exactly 3 messages, one `list/changed` to each
    member's `user:<uid>`, each with `listId` and `itemId`.
  - `find_items_by_note` (claims with `sub` only): the owner finds the live match in one list, and
    across lists finds both lists' matches but neither the binned item nor the binned list's item. A
    binned list named directly gives zero rows. A reader finds matches across lists and in one list. A
    writer of a binned list sees only the live list. A stranger and a member who left get zero rows,
    with and without the list id, and no error. `DELI` finds `deli`/`Deli`. `świeże`, `ŚWIEŻE`,
    `свежие` and `СВЕЖ` match (case folds under this database's collation); `swieze` does not
    (accents are not folded). `50%` matches `50% off`, not `500 grams`. `e_c` matches `snake_case`,
    not `snakeXcase`. `:\t` matches `C:\temp`, not `C:temp`. `' deli '` is not trimmed. 101 matches,
    in pairs that share a `created_at`, page as 100, returned in `(created_at, id)` order, then 1
    after the cursor, 101 distinct, none from before the cursor. `p_limit` 7, 1 and 100 work. 22023
    for: 2 characters, 101 characters, 101 × `ł`, null, `p_limit` 0/101/null, `created_at` alone, `id`
    alone. 3 × `😀` and 100 × `ł` are valid queries.
- **At scale** (seed without the index: 1,000,004 items, 199,579 notes, `fresh` 20,669, `свеж` 8,072,
  `deli` 131: the same data as the 2026-11-27 bench). Three full runs of `run-function.sh`, cold / warm
  ms, next to the `rpc-noidx` rows of [results-2026-11-27.md](note-search-bench/results-2026-11-27.md):

  | shape | word | rows | run 1 | run 2 | run 3 | 2026-11-27 `rpc-noidx` runs 1–3 |
  |---|---|---|---|---|---|---|
  | one list | fresh | 0 | 398 / 1.7 | 33 / 1.0 | 18 / 0.6 | 9 / 0.5, 12 / 0.5, 13 / 0.6 |
  | 5 lists | fresh | 2 | 41 / 0.7 | 25 / 0.7 | 27 / 0.8 | 28 / 0.7, 14 / 0.8, 17 / 0.7 |
  | 1,000 lists | fresh | 100 | 352 / 103 | 144 / 108 | 157 / 104 | 149 / 104, 146 / 96, 136 / 99 |
  | one list | deli | 0 | 26 / 0.6 | 16 / 0.7 | 15 / 0.6 | 14 / 0.7, 17 / 0.7, 10 / 0.6 |
  | 5 lists | deli | 0 | 20 / 0.8 | 24 / 0.8 | 25 / 0.8 | 14 / 0.8, 17 / 0.8, 18 / 0.7 |
  | 1,000 lists | deli | 3 | 170 / 95 | 138 / 98 | 192 / 94 | 125 / 94, 135 / 94, 131 / 95 |

  Runs 2–3 match `rpc-noidx` within a few ms warm and within ~60 ms cold. Run 1's first two cold
  figures (398, 352 ms) were the first reads after the seed and did not recur. The 2026-11-27 bench
  ran its function forms after `rest`, so it never measured a first read. The worst figure is 0.4 s,
  far from the 8 s `statement_timeout`, so nothing went to the owner. `1,000 lists` + `deli` returns
  3 rows, as the 2026-11-27 `rpc` forms did.
- **Bench removed:** `cleanup.sql` (kept the column, since the `item_notes` migration row exists),
  then `drop extension pg_buffercache` as `supabase_admin`. Local afterwards: 68 users, 36 lists,
  45 memberships, 99 items; `note` column, both checks and both functions present;
  `bench_find_items_by_note` and `pg_buffercache` absent.
- `npm run kb:check`: 0 errors, and its 6 warnings were already there. `npm run rules:check`: 0 to fix.
  `npm test` and `npm run typecheck` were not run, as no TypeScript changed.
- `npm run kb:audit`: 5 errors. Four are task 48's, listed in its step-1 log and still waiting for
  deposit: `first-fetch-replaces-list-state`, `realtime-channel-shared-per-topic`,
  `realtime-is-a-nudge-to-a-per-user-inbox`, `writes-retry-from-an-outbox`. The fifth is this step's,
  `session-still-valid-guards-writes`, whose `verify:` fixes the guarded set at nineteen. Its
  replacement is below, and the whole command with it passes.

## Local database

`20261127000000_item_notes.sql` applied with psql in one transaction, plus its hand-inserted
`schema_migrations` row (`20261127000000`, `item_notes`, `'{}'`). No `db reset`, no
`migration up --local`.

## Staging

Not part of this step (step 5).

## `site/free`

No change. No user can reach notes yet: the app does not read or write them until step 3, and the
privacy pages change in step 5.

## KB entries written or changed

None. The candidates are below, for the owner's `/librarian deposit`.

## KB candidates

| entry | change |
|---|---|
| server-stamps-done-at | `set_item_note` is one more item write through a definer RPC returning `write_outcome`, for the same reason as `rename_item`: clients hold no UPDATE on `items`. Its body is `rename_item`'s with `set note = p_note`, the zero-row split in the same order. **`verify:`** may add `grep -A30 '^create function public.set_item_note' supabase/migrations/20261127000000_item_notes.sql \| grep -q 'set note = p_note' && grep -A2 '^create function public.set_item_note' supabase/migrations/20261127000000_item_notes.sql \| grep -q 'returns public.write_outcome'` |
| session-still-valid-guards-writes | **Twenty** write RPCs, `set_item_note` added (task 49, `20261127000000_item_notes.sql`); 34 guard lines across 12 files. `find_items_by_note` is a read, unguarded like every read. **psql testing:** a session row inserted into `auth.sessions` by `postgres` inside the test's own transaction passes the guard exactly as an OTP-minted one does, since the guard only looks the id up. `ai/tasks/49-item-notes/step-1-checks.sql` builds five accounts that way and rolls them back. **`verify:`** in the awk set's expected string, `public.set_item_done public.set_list_deleted` becomes `public.set_item_done public.set_item_note public.set_list_deleted` |
| rls-blocks-like-index-conditions | Request 8's choice is built: the note search is `find_items_by_note`, a definer PL/pgSQL function using `return query execute`, with no index on `note` (`20261127000000_item_notes.sql`). Built-function figures at 1M items (`run-function.sh`, runs 2–3): one list or 5 lists 15–33 ms cold, 0.6–1.0 ms warm; across 1,000 lists 138–192 ms cold, 94–108 ms warm. The first cold read after a fresh seed reached ~400 ms once. Matches the bench's `rpc-noidx`. **`verify:`** may add `sed -n '/^create function public.find_items_by_note(/,/^\$\$;/p' supabase/migrations/20261127000000_item_notes.sql \| grep -q 'return query execute \$q\$' && ! grep -rqiE 'gin *\(note\|on public\.items.*\(note' supabase/migrations` (fails if the body goes static or an index on `note` lands) |
| list-data-scoped-by-rls | `find_items_by_note` is a definer read that checks membership itself, outside RLS: `list_members` joined to live `lists`, any role, `user_id = auth.uid()`. A list id the caller is not on, or a binned list, gives zero rows, never an error. **`verify:`** may add `sed -n '/^create function public.find_items_by_note(/,/^\$\$;/p' supabase/migrations/20261127000000_item_notes.sql \| grep -q 'where m.user_id = \$2'` |
| trigram-index-needs-three-characters | `find_items_by_note` refuses a query under 3 (or over 100) code points with 22023, with no index behind it, so that a later index needs no other change. It is a second search entry point that keeps the floor. **`verify:`** may add `grep -q 'if p_query is null or char_length(p_query) not between 3 and 100 then' supabase/migrations/20261127000000_item_notes.sql` |
| supabase-default-grants-defeat-revokes | **New gotcha:** its `verify:` reads each `revoke execute` line alone (`grep -rn 'revoke execute' … \| grep -qv 'from public, anon'`), so a revoke wrapped onto two lines fails the audit even though the SQL is right. Keep `revoke execute on function … from public, anon;` on one line, however long |

Every fragment above was run against this step's migration and passes. The rls-blocks fragment was
also run against a copy with `return query execute` rewritten as static SQL, and it fails there.
