-- List names, item titles and user names stop at 100 characters (task 36 step 7a, the chat design's
-- point 10: backlog/chat-refactoring.md). Until now the database refused only a blank one (and a
-- user name under 3 characters), so a name of any length could land. Names travel inside the chat's
-- conversation, which the phone keeps and sends back with every request under a 1 MB cap, so one
-- long enough could push a conversation past it.
--
-- `char_length` counts code points. The app's fields stop at the same number
-- (`MAX_NAME_LENGTH` in src/lib/limits/constants.ts, kept equal by hand), so a write queued offline
-- is never refused when it syncs. React Native's `maxLength` counts UTF-16 units, where an emoji is
-- two, so the app is never looser than this.
--
-- No backfill. Adding a check scans every existing row, and the longest locally was 17 characters
-- (2026-11-09); step 10 reads staging's before applying it there.
--
-- What a refusal looks like: 23514, which PostgREST answers with 400, so `verdictFor` in
-- src/lib/listsApi drops a queued write rather than retrying it. `set_name`'s handler catches only
-- `unique_violation`, so its 23514 passes through unchanged. A check fires before the primary key and
-- `on conflict`, so a resend whose original landed before this migration with a longer name would be
-- refused rather than reported applied; none exists.
--
-- The chat eval lifts these three for its run (scripts/chat-eval/fixture.mjs, `NAME_LENGTH_CHECKS`):
-- its hostile cases plant text longer than this, and the owner keeps them as they are. A change here
-- changes that copy too.
--
-- Safe to run when the checks are already there: Postgres has no `add constraint if not exists`,
-- so each table drops its check if present and adds it again in one statement (a drop runs before
-- an add). Whatever was there, the definition that remains is this one; re-adding it rescans the
-- table, as the first add does.
alter table public.lists drop constraint if exists lists_name_length,
  add constraint lists_name_length check (char_length(name) <= 100);
alter table public.items drop constraint if exists items_title_length,
  add constraint items_title_length check (char_length(title) <= 100);
-- A `NULL` name passes: an account has none until it sets one (20260921000000_user_names.sql).
alter table public.users drop constraint if exists users_name_length,
  add constraint users_name_length check (char_length(name) <= 100);

notify pgrst, 'reload schema';
