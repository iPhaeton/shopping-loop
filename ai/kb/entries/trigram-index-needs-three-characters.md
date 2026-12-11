---
id: trigram-index-needs-three-characters
title: pg_trgm's GIN index cannot accelerate a query under 3 characters — client and server both floor search_users_by_name there, and find_items_by_note keeps the floor with no index
type: gotcha
status: current
tags: [supabase, postgres, pg_trgm, performance, search]
sources: [ai/tasks/18-share-by-name/implementation-log-step-1.md, ai/tasks/18-share-by-name/implementation-log-step-2.md, ai/tasks/18-share-by-name/seed-1m-users.sql, ai/tasks/18-share-by-name/seed-1m-users-output.txt, supabase/migrations/20260922000000_share_by_name.sql, supabase/migrations/20260923000000_set_name_min_length.sql, src/components/UserAutocomplete/index.tsx, ai/tasks/20-ux/implementation-log-step-5.md, ai/tasks/28-invitations/implementation-log-step-1.md, 47965d5, supabase/migrations/20261008000000_invitations.sql, src/lib/membersApi/index.ts, ai/tasks/47-invite-by-email/implementation-log-step-4.md, ai/tasks/49-item-notes/implementation-log-step-1.md, b887008, supabase/migrations/20261127000000_item_notes.sql]
last_verified: 2026-12-11
verify: grep -q 'const MIN_QUERY_LENGTH = 3;' src/components/UserAutocomplete/constants.ts && grep -q 'using gin (lower(name) gin_trgm_ops)' supabase/migrations/20260922000000_share_by_name.sql && grep -q 'char_length(trimmed) < 3' supabase/migrations/20260923000000_set_name_min_length.sql && grep -q '^drop function public.search_users_by_name(text);' supabase/migrations/20261008000000_invitations.sql && test "$(cat supabase/migrations/*.sql | grep -E '^create (or replace )?function public\.search_users_by_name\(' | tail -1)" = 'create or replace function public.search_users_by_name(p_query text, p_list_id uuid default null)' && grep -q 'order by (lower(u.name) = lower(trim(p_query))) desc, u.name' supabase/migrations/20261211000000_search_users_exact_first.sql && sed -n '/^create function public.search_users_by_name(p_query text, p_list_id/,/^\$\$;/p' supabase/migrations/20261008000000_invitations.sql | grep -q "lower(u.name) like '%' || lower(" && sed -n '/^create function public.find_items_by_note(/,/^\$\$;/p' supabase/migrations/20261127000000_item_notes.sql | grep -A1 'char_length(p_query) not between 3 and 100 then' | grep -q "errcode = '22023'"
related: [scope-boundaries, read-rooted-at-list-members, session-still-valid-guards-writes, supabase-local-stack, rls-blocks-like-index-conditions]
indexed: false
---

A `like '%text%'` pattern needs at least 3 literal characters before `pg_trgm` can extract a
trigram to probe with — the [share-by-name migration](../../../supabase/migrations/20260922000000_share_by_name.sql)'s
`create index ... using gin (lower(name) gin_trgm_ops)` behind `search_users_by_name` only speeds up a query once the caller has
typed that many. This is a property of `pg_trgm` itself, not of this schema, so it does not go away
with any future migration.

Measured against 1,000,000 seeded `public.users` rows
(`ai/tasks/18-share-by-name/seed-1m-users.sql`, raw output in `seed-1m-users-output.txt`): a 3+
character query (`'ann'`, `'Olivia Smith'`) plans as a `Bitmap Index Scan` on the trigram index,
2–230ms depending on match count and cache state — forcing the planner off that index on the same
warm query reproduces a `Parallel Seq Scan` roughly 4.5x slower. A 2-character query (`'an'`) plans
as a `Parallel Seq Scan` over the whole table regardless of cache state — ~270ms at 1M rows,
reproduced twice — because there is no trigram-backed plan to fall back from; none exists.
Through the app (task 20 step 5, a million generated rows loaded), `"Jor"` took ~3.5 s cold and 245 ms
warm, and under build load hit the 8 s `statement_timeout`: the index keeps a warm search fast, not
a cold one ([supabase-local-stack](supabase-local-stack.md)).

**As of step 18's second half this is closed, on both ends.**
[UserAutocomplete](../../../src/components/UserAutocomplete/index.tsx)'s `MIN_QUERY_LENGTH` moved from 2
to 3, so the client no longer fires a search short enough to force the scan. And
[set_name](../../../supabase/migrations/20260923000000_set_name_min_length.sql) now rejects any
name under 3 characters at the database, as a second `if` kept deliberately distinct from the
existing empty-name check (so `''` still gets "please enter a name" rather than "please enter at
least 3 characters"). Before this, a 1- or 2-character name was a contradiction the schema allowed:
a real account that `search_users_by_name` could never reach on an indexed plan. No backfill was
needed: no seeded row was shorter than 3 characters at the time.

**The function now takes a list:** `search_users_by_name(p_query text, p_list_id uuid default null)`
([invitations migration](../../../supabase/migrations/20261008000000_invitations.sql)) replaces the
one-argument one — dropped and recreated, never overloaded, so PostgREST never has two candidates;
the default keeps a `p_query`-only call working. When the caller owns `p_list_id`, its members and
pending invitees are excluded **before** `limit 5`, so the filter never shrinks the five; a list the
caller does not own is ignored, so a list id cannot probe a roster. `UserAutocomplete` passes Sharing's
`listId` through `searchUsers` ([src/lib/membersApi/index.ts](../../../src/lib/membersApi/index.ts)). The filter
is one hashed subplan and costs nothing measurable (`jor` about 8–11 ms warm at 1M users); the
trigram probe is unchanged.

**Whole-name match first (task 56 step 1, 2026-12-11, migration `20261211000000_search_users_exact_first`):**
the function redefines itself with `create or replace`, same signature, and only its `order by` changed:
`(lower(u.name) = lower(trim(p_query))) desc, u.name`, still `limit 5`. Before, the first five names
alphabetically could cut the exact person off (proven locally: "a zqx 1".."a zqx 5" and "ZqX", a search for
"zqx" lost "ZqX"). Names are unique ignoring case, so at most one row sorts first. The app's own people
search calls the same function and gets the order too. Applied locally only; staging and production lack it
(harmless without it: the chat's `find_people` can just miss an exact person the 5-row limit cut off).
The last `create` of the function is now that migration's, not the invitations one.

**The gotcha for a future change is now this: do not lower `MIN_QUERY_LENGTH` below 3, and do not
add a second search entry point that allows a shorter query, without re-reading this entry.** The
email-address row (task 47) is no such entry point: it adds a suggestion without a query, and the name
search behind it, and the "No one found" line, still wait for 3 characters. The
underlying limitation has not moved — only the code's exposure to it has. **`find_items_by_note`
(task 49) is a second entry point that keeps the floor**
([item_notes migration](../../../supabase/migrations/20261127000000_item_notes.sql)): it refuses a
query under 3 or over 100 code points (or `null`) with `22023`, though no index stands behind it —
deliberately, so a trigram index added later needs no other change
([rls-blocks-like-index-conditions](rls-blocks-like-index-conditions.md)). Do not lower it because
"there is no index anyway". `EXPLAIN` the function's
own inline query directly if this needs re-measuring, rather than wrapping the RPC call: `security
definer` plus its `set search_path` clause each independently block inlining, so `explain analyze
select * from search_users_by_name(...)` shows only an opaque `Function Scan`, never the plan
inside it.
