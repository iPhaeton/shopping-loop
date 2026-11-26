-- A nudge from a change to `items` names the row as well as the list (task 48).
--
-- Until now one tick on a 400-item list made every member's app re-read every loaded page of that
-- list, both streams, from page 1 — the writer's own echo included. With `itemId` in the message the
-- app re-reads just the rows a burst named, in one `items?id=in.(…)` request, and falls back to the
-- whole list whenever a burst carries anything else for it.
--
-- Everything else about the nudge is as `20260909000000_realtime.sql` set it up and explains: a hint
-- to re-read, never a delta. `itemId` keeps that promise — it chooses *which* rows the client reads,
-- and that read is still checked by row-level security. Neither side has to ship first: an app that
-- predates this ignores the extra key, and this step's app, against a database without it, gets no
-- `itemId` and re-reads the list as before.
--
-- Only the function changes. Its triggers, the receive policy and the grants stay as they were, and
-- `list_invitations` and `email_invitations` keep reusing it unchanged.

-- `security definer` for both of the reasons `list_members_of` is: it has to read *other people's*
-- membership rows, which the "read your own memberships" policy hides, and `authenticated` cannot
-- insert into `realtime.messages` however the receive policy is written.
--
-- `realtime.send` is a plain insert into `realtime.messages`, so a nudge is transactional: a write
-- that rolls back sends nothing. It also swallows its own failures — its body wraps the insert in
-- `exception when others then raise warning` — so a broadcast that cannot be written never aborts the
-- user's write. That failure direction is the right one, and it is one more reason the client must
-- treat a message as a hint to re-read rather than as the thing that makes a change real.
create or replace function public.notify_list_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_list uuid;
  departed uuid;
  member uuid;
  payload jsonb;
begin
  -- One branch per table shape, because there is no column all three share: `lists` names the list
  -- as `id`, the other two as `list_id`. Reading `old` explicitly on a DELETE rather than
  -- `coalesce(new.list_id, old.list_id)` — the latter does work (measured on PostgreSQL 17: `NEW` in
  -- a row-level DELETE trigger reads as null rather than raising), but a coalesce over a record that
  -- is null by definition reads like a fallback for something that could go either way, and this
  -- cannot.
  if tg_op = 'DELETE' then
    target_list := old.list_id;
  elsif tg_table_name = 'lists' then
    target_list := new.id;
  else
    target_list := new.list_id;
  end if;

  -- The one person the read below cannot find: someone who has just stopped being a member, and who
  -- is still looking at the list. They have to be told once, and never again.
  if tg_table_name = 'list_members' and tg_op = 'DELETE' then departed := old.user_id; end if;

  payload := jsonb_build_object('listId', target_list, 'source', tg_table_name, 'op', tg_op);

  -- `itemId` names the row an `items` change touched, so the client can re-read that row alone
  -- instead of every loaded page of the list. It is a choice of what to re-read, never a value: the
  -- client trusts nothing about the row from this message, and the read it makes is RLS-checked like
  -- any other — which matters, since the receive policy is topic-only and anyone on the topic gets
  -- the payload as is. A row id is something every member could already read.
  --
  -- In its own `if`, like the `lists` branch above, because no other table's row has an `id` to
  -- read: `list_members` has none at all. `items` fires on insert and update only, so `new` is set.
  if tg_table_name = 'items' then
    payload := payload || jsonb_build_object('itemId', new.id);
  end if;

  -- Served by the primary key. `list_members`'s PK is `(list_id, user_id)`, so `where list_id = ?` is
  -- a prefix scan — this is the one read in the system that wants the PK rather than the
  -- `(user_id, created_at)` index the read path was built around. Worth knowing before anyone
  -- "tidies" either of them.
  for member in
    select m.user_id from public.list_members m where m.list_id = target_list
    union
    select departed where departed is not null
  loop
    perform realtime.send(payload, 'list/changed', 'user:' || member::text, true);
  end loop;

  return null;
end;
$$;
