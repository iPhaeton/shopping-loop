-- Item notes (task 49 step 1): a second, smaller line of text under an item's title, written in the
-- pencil's editor beside the title and read by the assistant only through tools of its own.
--
-- A note is one nullable column on `items`. `null` means the item has none, and a blank note is never
-- stored: the database refuses one, and every writer sends `null` instead. It stops at 1,000
-- characters, counted in code points as `items_title_length` counts titles
-- (20261109000000_name_length.sql). The app's field will stop at the same number, so a note queued
-- offline is never refused when it syncs.
--
-- Accepted costs of that limit. A page of 400 items, every one with a full note, is ~400 kB in Latin
-- script and ~800 kB in Cyrillic, against a 100 kB page budget (`PAGE_SIZE` in
-- src/lib/listsApi/constants.ts); a row whose note runs past ~2 kB is compressed or moved out of line
-- by Postgres; the phone's cached lists grow with notes. All accepted, as realistic notes are short.
--
-- Nothing else changes. No policy: the select policy already covers whole rows, so a member reads a
-- note as they read a title. No grant: clients still hold no UPDATE on `items`, so a note is written
-- through `set_item_note` below, as a title is through `rename_item`. No trigger: `notify_on_item_change`
-- fires on any update of `items`, and since 20261126000000_nudge_item_id.sql its message names the row,
-- so every member's phone re-reads it, note included. No index on `note`: see `find_items_by_note`.
--
-- The app selects named columns (`ITEM_COLUMNS`), as does the chat function, so neither reads `note`
-- until a later step asks for it: a shipped app keeps working against this schema unchanged.

alter table public.items add column note text;

-- Written as name_length.sql writes `items_title_length`: Postgres has no `add constraint if not
-- exists`, so each statement drops the check if present and adds it again. What a refusal looks like:
-- 23514, which PostgREST answers with 400, so `verdictFor` in src/lib/listsApi drops a queued write
-- rather than retrying it.
alter table public.items drop constraint if exists items_note_length,
  add constraint items_note_length check (char_length(note) <= 1000);
alter table public.items drop constraint if exists items_note_not_blank,
  add constraint items_note_not_blank check (note is null or length(trim(note)) > 0);

-- ---------------------------------------------------------------------------------------------
-- Writing a note
-- ---------------------------------------------------------------------------------------------

-- Setting or clearing an item's note. Writers and owners, exactly the people who may rename it;
-- readers see a note but cannot change it.
--
-- `rename_item` with `note` in place of `title`, copied from its newest definition
-- (20260920000000_session_revocation.sql); 20260911000000_rename_item.sql explains it. Why an RPC and
-- not a column grant: re-granting UPDATE on one column of `items` would reopen the `writers update
-- items` policy, kept unreachable so that only the database's clock stamps `done_at`; and a `PATCH`
-- filtered to zero rows answers 204, which cannot tell a refused write from one that landed on
-- something in the bin.
--
-- The three-way zero-row split is copied **in the same order**, because the order is a security
-- decision rather than a style: the permission check comes before the last tombstone branch, so a
-- stranger holding an item id is refused and never learns that a row they cannot see is in the bin.
--
-- The `session_still_valid()` guard comes first, as in every write RPC: a device signed out
-- elsewhere still holds a valid access token until it expires
-- (ai/kb/entries/session-still-valid-guards-writes.md).
create function public.set_item_note(p_item_id uuid, p_note text)
returns public.write_outcome
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated int;
begin
  if not public.session_still_valid() then
    raise exception using errcode = '42501', message = 'this device has been signed out';
  end if;

  -- No `trim`, as with `rename_item`: the client sends the note the row should have, and `null`
  -- clears it. The table's own checks refuse a blank or an over-long note with 23514.
  update public.items
     set note = p_note
   where id = p_item_id
     and deleted_at is null
     and not exists (
       select 1 from public.lists l where l.id = items.list_id and l.deleted_at is not null
     )
     and exists (
       select 1 from public.list_members m
        where m.list_id = items.list_id
          and m.user_id = (select auth.uid())
          and m.role >= 'writer'
     );
  get diagnostics updated = row_count;

  if updated = 1 then return 'applied'; end if;

  -- Cause 1: purged out from under a write queued for longer than the bin holds. Nothing to refuse
  -- and nothing to restore, so the client drops it quietly.
  if not exists (select 1 from public.items i where i.id = p_item_id) then
    return 'target_deleted';
  end if;

  -- Cause 2: a genuine permission refusal, tested *before* the tombstone check on purpose.
  if not exists (
    select 1 from public.items i
      join public.list_members m on m.list_id = i.list_id
     where i.id = p_item_id and m.user_id = (select auth.uid()) and m.role >= 'writer'
  ) then
    raise exception using errcode = '42501', message = 'not allowed to change this item';
  end if;

  -- Cause 3: the caller may write here, but the item or its list is in the bin.
  return 'target_deleted';
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Finding items by their notes
-- ---------------------------------------------------------------------------------------------

-- The assistant's search over notes, in one list (`p_list_id`) or in every list the caller is on.
-- It returns the items' `ITEM_COLUMNS` and `list_id`, never the note itself: the assistant reads a
-- note only through a tool that asks for it.
--
-- Why a function and not a PostgREST `ilike`. Under row-level security a `like`/`ilike` never becomes
-- an index condition, because `texticlike` is not leakproof and the select policy runs beneath it. A
-- search across lists through PostgREST would therefore read the whole of `items`, every user's rows,
-- on every call (ai/kb/entries/rls-blocks-like-index-conditions.md). This function runs as its owner,
-- outside RLS, and checks membership itself, so its cost follows the caller's own items.
--
-- Why `execute`. The query runs through `return query execute … using`, so Postgres plans each call
-- with that call's pattern and caller. A `language sql` function is planned without its values:
-- measured at 1M items, that plan took 2.7 s where this one took ~100 ms. Static PL/pgSQL caches its
-- plan and may fall back to a generic one after five calls on a pooled connection. Every value goes in
-- through `using`, never into the query text.
--
-- No index on `note`, by the owner's choice (task 49, after a bench at 1M items:
-- ai/tasks/49-item-notes/note-search-bench/results-2026-11-27.md). A trigram index sped up only a
-- rare word for a caller on many lists, and made a cold search for a common word ~5x slower. One can
-- be added later by a migration alone: this function plans every call afresh, so it would pick the
-- index up with no change here. The 3-character floor is the trigram floor
-- (ai/kb/entries/trigram-index-needs-three-characters.md), kept now so that a later index needs no
-- other change.
--
-- Access, checked here because RLS does not apply: lists the caller is a member of, in any role
-- (readers find items too), that are not in the bin. Rooted at `list_members`, like every list read
-- (ai/kb/entries/read-rooted-at-list-members.md). A `p_list_id` the caller is not on, or a binned
-- list, gives zero rows rather than an error, so an id cannot be used to probe for a list. Binned
-- items are never searched.
--
-- `p_query` is literal text, not a pattern: a typed `\`, `%` or `_` is escaped and matches only
-- itself, as in `search_users_by_name`. Case is folded; accents are not. No `trim`.
--
-- Keyset-paged in `(created_at, id)` order, after `(p_after_created_at, p_after_id)`.
--
-- No `session_still_valid()` guard: this is a read, and reads are deliberately unguarded.
create function public.find_items_by_note(
  p_query text,
  p_list_id uuid default null,
  p_after_created_at timestamptz default null,
  p_after_id uuid default null,
  p_limit integer default 100
)
returns table (
  id uuid,
  list_id uuid,
  title text,
  done_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- The database's own floor and ceiling; the assistant's tool refuses these before sending. A null
  -- is refused too, rather than quietly finding nothing.
  if p_query is null or char_length(p_query) not between 3 and 100 then
    raise exception using errcode = '22023', message = 'search text must be 3 to 100 characters';
  end if;

  if p_limit is null or p_limit not between 1 and 100 then
    raise exception using errcode = '22023', message = 'limit must be between 1 and 100';
  end if;

  if (p_after_created_at is null) <> (p_after_id is null) then
    raise exception using errcode = '22023', message = 'a cursor needs both its created_at and its id';
  end if;

  return query execute $q$
    select i.id, i.list_id, i.title, i.done_at, i.deleted_at, i.created_at
      from public.items i
     where i.note is not null
       and i.note ilike $1 escape '\'
       and i.deleted_at is null
       and i.list_id in (
         select m.list_id
           from public.list_members m
           join public.lists l on l.id = m.list_id
          where m.user_id = $2
            and l.deleted_at is null
            and ($3::uuid is null or m.list_id = $3)
       )
       and ($4::timestamptz is null or (i.created_at, i.id) > ($4, $5::uuid))
     order by i.created_at, i.id
     limit $6
  $q$
  using
    -- Backslash first, so it doesn't interfere with the `%` and `_` escaping that follows it.
    '%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%',
    (select auth.uid()),
    p_list_id,
    p_after_created_at,
    p_after_id,
    p_limit;
end;
$$;

revoke execute on function public.set_item_note(uuid, text) from public, anon;
grant execute on function public.set_item_note(uuid, text) to authenticated;

-- Each revoke stays on one line: ai/kb/entries/supabase-default-grants-defeat-revokes.md greps them.
revoke execute on function public.find_items_by_note(text, uuid, timestamptz, uuid, integer) from public, anon;
grant execute on function public.find_items_by_note(text, uuid, timestamptz, uuid, integer) to authenticated;

-- A new function PostgREST has not re-read the catalogue for is answered with "Could not find the
-- function in the schema cache" rather than with anything about the call.
notify pgrst, 'reload schema';
