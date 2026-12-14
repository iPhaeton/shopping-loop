---
id: rls-blocks-like-index-conditions
title: Under RLS a PostgREST like/ilike never uses a trigram index — only a security definer PL/pgSQL search can
type: gotcha
status: current
tags: [supabase, postgres, rls, pg_trgm, performance, search]
sources: [ai/tasks/49-item-notes/note-search-bench/results-2026-11-27.md, ai/tasks/49-item-notes/implementation-log-step-1.md, 1bf030c, ai/tasks/49-item-notes/implementation-log-step-4.md, ae909e2, supabase/migrations/20261127000000_item_notes.sql, ai/tasks/49-item-notes/note-search-bench/run.sh, supabase/migrations/20261008000000_invitations.sql, supabase/functions/chat/tools/db/index.ts]
last_verified: 2026-12-11
verify: sed -n '/^create function public.search_users_by_name(p_query text, p_list_id/,/^\$\$;/p' supabase/migrations/20261008000000_invitations.sql | grep -q 'security definer' && grep -q "ilike(column, whole)" supabase/functions/chat/tools/db/index.ts && test "$(sed -n '/^create function public.find_items_by_note(/,/^\$\$;/p' supabase/migrations/*.sql | grep -cE '^(language plpgsql|security definer|  return query execute \$q\$)$')" = 3 && ! grep -rhiE '^create (unique )?index' supabase/migrations | grep -qw note && ! grep -rqE "ilike\('note'" supabase/functions/chat src && grep -q "db.rpc('find_items_by_note'" supabase/functions/chat/tools/db/index.ts && grep -qx '    p_query: query,' supabase/functions/chat/tools/db/index.ts
related: [trigram-index-needs-three-characters, read-rooted-at-list-members, list-data-scoped-by-rls, supabase-local-stack]
indexed: false
---

Measured 2026-11-27 on the local stack with 1M items, 200k of them with a note (task 49's bench,
before step 1 built anything; the `items.note` index in it was a bench, not shipped). General: not
about trigrams alone. What was built from it is the last section.

**A `like`/`ilike` from the query as `authenticated` never becomes an index condition on a table
whose RLS policy applies.** `textlike` (`~~`) and `texticlike` (`~~*`) are not leakproof
(`pg_proc.proleakproof = f`; `texteq`, `uuid_eq` are `t`). The policy's qual runs at a lower security
level, so the planner will not push a non-leakproof qual beneath it. Any PostgREST `ilike`, at any
table size, is a `Seq Scan` with the policy's SubPlan and the `ilike` as filters. Forcing
`enable_seqscan = off` used the trigram index only for its partial predicate (`Recheck Cond: (note IS
NOT NULL)`, no `Index Cond`): all 199,579 note rows fetched and filtered, 608 ms. `.eq('list_id', …)`
still uses `items_list_id_created_at_idx`, since `uuid =` is leakproof.

- The `users` trigram index works only because `search_users_by_name` is `security definer`, owned by
  `postgres`, which has `rolbypassrls = t` locally (`authenticated` has `f`).
- The chat function's `ilike` reads on `items.title` and `lists.name` (since task 56 `searched()`, twice:
  one read for the exact matches, one for the loose; [db/index.ts](../../../supabase/functions/chat/tools/db/index.ts)) can never be served by an index
  as written.

**A `language sql` definer function is no way out.** It plans its body without the parameter values:
`note ~~* (('%' || $1) || '%')` is estimated at 5,000 rows. With the trigram index and a caller on
1,000 lists searching a common word (20,669 of 1M rows) it chose a nested loop over the caller's 982
live lists, re-reading the trigram index each time in a `BitmapAnd`: 2,707 ms warm, against ~100 ms
with no index. `search_users_by_name` is this shape; it is fine only for a name list that small.

**PL/pgSQL `return query execute $q$…$q$ using …` plans each call with its values** (the pattern, the
caller's `auth.uid()`) and chose the right plan every time measured: rare word over 1,000 lists,
trigram bitmap then semi join on `list_members_pkey`, 5 ms; common word, trigram bitmap then hash semi
join, 170 ms; Cyrillic `свеж`, 62 ms (trigrams extract under this database's ICU `en_US.UTF-8`); a
caller on 5 lists, the list index, 0.4 ms.

**What a trigram index on `items.note` costs and buys** (1M items, 200k notes): 24 MB, built in 3.9 s.
It pays only for a rare word over many lists, run outside RLS: ~95 → ~1 ms warm, ~130 → ~45 ms cold.
For a common word it makes a cold search worse, ~145 → ~750 ms (~20k scattered heap rows fetched a
block at a time, against one sequential read of 100 MB). One-list and few-list callers never need it.
Without it, a whole-table seq scan is ~50–95 ms warm, ~65–160 ms cold at 1M rows, and grows with every
user's items, not the caller's. Nothing measured neared the 8 s `statement_timeout`. Full table of
timings: the results file in `sources`.

To `EXPLAIN` a definer function's inner plan, use `auto_explain` nested statements
([supabase-local-stack](supabase-local-stack.md)).

**What was built (task 49): `find_items_by_note`, the PL/pgSQL shape, no index on `note`**
([item_notes migration](../../../supabase/migrations/20261127000000_item_notes.sql)): `security
definer`, `return query execute … using`, checking membership itself
([list-data-scoped-by-rls](list-data-scoped-by-rls.md)). At 1M items (step 1's `run-function.sh`,
runs 2–3): one list or 5 lists 15–33 ms cold, 0.6–1.0 ms warm; across 1,000 lists 138–192 ms cold,
94–108 ms warm; the first cold read after a fresh seed reached ~400 ms once. An index can come later
by a migration alone, since each call is planned afresh.

- **The chat reaches notes by text only through that RPC** (`findItemsByNote` in
  [db/index.ts](../../../supabase/functions/chat/tools/db/index.ts)), never an `ilike`. The query goes
  as typed, untrimmed, and not through `likePattern`: the function escapes `\`, `%` and `_` itself, so
  a pattern built by the client would be escaped twice.
- Do not "tidy" it into a PostgREST `ilike('note', …)` beside the title and name searches: that one
  would read every user's notes on each search across lists.
