-- Task 49 step 1: checks for 20261127000000_item_notes.sql. LOCAL STACK ONLY.
--
--   /opt/homebrew/bin/psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--        -f ai/tasks/49-item-notes/step-1-checks.sql
--
-- One transaction, rolled back: five accounts, each with an `auth.sessions` row (what
-- `session_still_valid()` looks up, so a write RPC passes its guard), three lists and their items are
-- made here and never kept. Every check prints `ok  …`; the first that fails raises `FAIL: …` and
-- ON_ERROR_STOP ends the run, which rolls everything back. A clean run ends with `ROLLBACK` and
-- prints the number of checks passed.
--
-- Roles are switched with `set_config('role', …, true)` and `request.jwt.claims`, as
-- ai/kb/entries/supabase-local-stack.md switches them with `set local`.

\set ON_ERROR_STOP on
set client_min_messages = notice;

begin;

-- ---------------------------------------------------------------------------------------------
-- Fixture (as postgres)
-- ---------------------------------------------------------------------------------------------

select count(set_config('t49.' || k, v, true)) as fixture_keys from (values
  ('owner',            '49000000-0000-4000-8000-0000000000a1'),
  ('writer',           '49000000-0000-4000-8000-0000000000a2'),
  ('reader',           '49000000-0000-4000-8000-0000000000a3'),
  ('stranger',         '49000000-0000-4000-8000-0000000000a4'),
  ('leaver',           '49000000-0000-4000-8000-0000000000a5'),
  ('owner_session',    '49000000-0000-4000-8000-0000000000b1'),
  ('writer_session',   '49000000-0000-4000-8000-0000000000b2'),
  ('reader_session',   '49000000-0000-4000-8000-0000000000b3'),
  ('stranger_session', '49000000-0000-4000-8000-0000000000b4'),
  ('leaver_session',   '49000000-0000-4000-8000-0000000000b5'),
  ('l1',               '49000000-0000-4000-8000-0000000000c1'), -- owner; writer, reader
  ('l2',               '49000000-0000-4000-8000-0000000000c2'), -- owner; reader
  ('l3',               '49000000-0000-4000-8000-0000000000c3'), -- owner; writer; binned
  ('plain',            '49000000-0000-4000-8000-000000000d01'),
  ('deli1',            '49000000-0000-4000-8000-000000000d02'),
  ('pl',               '49000000-0000-4000-8000-000000000d03'),
  ('ru',               '49000000-0000-4000-8000-000000000d04'),
  ('pct',              '49000000-0000-4000-8000-000000000d05'),
  ('us',               '49000000-0000-4000-8000-000000000d06'),
  ('bs',               '49000000-0000-4000-8000-000000000d07'),
  ('decoy_pct',        '49000000-0000-4000-8000-000000000d08'),
  ('decoy_us',         '49000000-0000-4000-8000-000000000d09'),
  ('decoy_bs',         '49000000-0000-4000-8000-000000000d0a'),
  ('binned',           '49000000-0000-4000-8000-000000000d0b'),
  ('deli2',            '49000000-0000-4000-8000-000000000d0c'),
  ('on_binned_list',   '49000000-0000-4000-8000-000000000d0d'),
  ('purged',           '49000000-0000-4000-8000-000000000dff')  -- never inserted
) as t(k, v);

create function pg_temp.id(p_key text) returns uuid language sql stable as $f$
  select current_setting('t49.' || p_key)::uuid
$f$;

-- Become one of the fixture's accounts, or postgres again. `p_session` false leaves `session_id`
-- out of the claims, as a read needs none.
create function pg_temp.act_as(p_who text, p_session boolean default true) returns void
language plpgsql as $f$
begin
  if p_who = 'postgres' then
    perform set_config('request.jwt.claims', '', true);
    perform set_config('role', 'postgres', true);
  else
    perform set_config('request.jwt.claims', json_build_object(
      'sub', current_setting('t49.' || p_who),
      'role', 'authenticated',
      'session_id', case when p_session then current_setting('t49.' || p_who || '_session') end
    )::text, true);
    perform set_config('role', 'authenticated', true);
  end if;
end
$f$;

create function pg_temp.ok(p_cond boolean, p_label text) returns void language plpgsql as $f$
begin
  if not coalesce(p_cond, false) then
    raise exception 'FAIL: %', p_label;
  end if;
  raise notice 'ok  %', p_label;
end
$f$;

-- Runs `p_sql` and passes only if it raises `p_state`.
create function pg_temp.refused(p_sql text, p_state text, p_label text) returns void
language plpgsql as $f$
begin
  execute p_sql;
  raise exception 'FAIL: % (no error, expected %)', p_label, p_state;
exception when others then
  if sqlerrm like 'FAIL: %' then raise; end if;
  if sqlstate <> p_state then
    raise exception 'FAIL: % (got % "%", expected %)', p_label, sqlstate, sqlerrm, p_state;
  end if;
  raise notice 'ok  % (% "%")', p_label, sqlstate, sqlerrm;
end
$f$;

grant execute on function pg_temp.id(text), pg_temp.act_as(text, boolean),
  pg_temp.ok(boolean, text), pg_temp.refused(text, text, text) to authenticated;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  phone_change, phone_change_token, email_change_token_current, email_change_confirm_status,
  reauthentication_token, is_sso_user, is_anonymous
)
select '00000000-0000-0000-0000-000000000000', pg_temp.id(w), 'authenticated', 'authenticated',
       't49-' || w || '@example.test', 'not-a-password-hash', now(),
       '', '', '', '', '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
       '', '', '', 0, '', false, false
  from unnest(array['owner', 'writer', 'reader', 'stranger', 'leaver']) as w;

insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select pg_temp.id(w || '_session'), pg_temp.id(w), now(), now(), 'aal1'
  from unnest(array['owner', 'writer', 'reader', 'stranger', 'leaver']) as w;

-- `on_list_created` makes the owner a member.
insert into public.lists (id, created_by, name) values
  (pg_temp.id('l1'), pg_temp.id('owner'), 'T49 one'),
  (pg_temp.id('l2'), pg_temp.id('owner'), 'T49 two'),
  (pg_temp.id('l3'), pg_temp.id('owner'), 'T49 binned');

insert into public.list_members (list_id, user_id, role) values
  (pg_temp.id('l1'), pg_temp.id('writer'), 'writer'),
  (pg_temp.id('l1'), pg_temp.id('reader'), 'reader'),
  (pg_temp.id('l1'), pg_temp.id('leaver'), 'writer'),
  (pg_temp.id('l2'), pg_temp.id('reader'), 'reader'),
  (pg_temp.id('l3'), pg_temp.id('writer'), 'writer');

insert into public.items (id, list_id, title, note) values
  (pg_temp.id('plain'),     pg_temp.id('l1'), 'Milk',   null),
  (pg_temp.id('deli1'),     pg_temp.id('l1'), 'Ham',    'from the deli by the station'),
  (pg_temp.id('pl'),        pg_temp.id('l1'), 'Chleb',  'świeże, z piekarni przy dworcu'),
  (pg_temp.id('ru'),        pg_temp.id('l1'), 'Молоко', 'только свежие, не замороженные'),
  (pg_temp.id('pct'),       pg_temp.id('l1'), 'Sale',   'only at 50% off'),
  (pg_temp.id('us'),        pg_temp.id('l1'), 'Code',   'label says snake_case'),
  (pg_temp.id('bs'),        pg_temp.id('l1'), 'Path',   'saved in C:\temp'),
  (pg_temp.id('decoy_pct'), pg_temp.id('l1'), 'Rice',   '500 grams'),
  (pg_temp.id('decoy_us'),  pg_temp.id('l1'), 'Snake',  'snakeXcase'),
  (pg_temp.id('decoy_bs'),  pg_temp.id('l1'), 'Temp',   'C:temp'),
  (pg_temp.id('binned'),    pg_temp.id('l1'), 'Old',    'deli leftovers'),
  (pg_temp.id('deli2'),     pg_temp.id('l2'), 'Cheese', 'Deli counter, ask for a slice'),
  (pg_temp.id('on_binned_list'), pg_temp.id('l3'), 'Olives', 'from the deli, in a jar');

-- 101 items for paging, in pairs that share a `created_at`, so the `id` tie-break is exercised.
insert into public.items (id, list_id, title, note, created_at)
select gen_random_uuid(), pg_temp.id('l2'), 'Page ' || g, 'page marker ' || g, now() - ((g / 2) || ' seconds')::interval
  from generate_series(1, 101) as g;

update public.items set deleted_at = now() where id = pg_temp.id('binned');
update public.lists set deleted_at = now() where id = pg_temp.id('l3');
-- Has left list one: no membership remains.
delete from public.list_members where list_id = pg_temp.id('l1') and user_id = pg_temp.id('leaver');

-- ---------------------------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------------------------

do $$
begin
  perform pg_temp.ok((select is_nullable = 'YES' and column_default is null and data_type = 'text'
                        from information_schema.columns
                       where table_schema = 'public' and table_name = 'items' and column_name = 'note'),
                     'items.note is nullable text with no default');
  perform pg_temp.ok((select pg_get_constraintdef(oid) from pg_constraint where conname = 'items_note_length')
                       = 'CHECK ((char_length(note) <= 1000))', 'items_note_length');
  perform pg_temp.ok((select pg_get_constraintdef(oid) from pg_constraint where conname = 'items_note_not_blank')
                       = 'CHECK (((note IS NULL) OR (length(TRIM(BOTH FROM note)) > 0)))', 'items_note_not_blank');
  perform pg_temp.ok(not exists (select 1 from pg_indexes
                                  where schemaname = 'public' and tablename = 'items' and indexdef ilike '%note%'),
                     'no index on items.note');
  perform pg_temp.ok(pg_get_function_result('public.find_items_by_note'::regproc)
                       = 'TABLE(id uuid, list_id uuid, title text, done_at timestamp with time zone, '
                         'deleted_at timestamp with time zone, created_at timestamp with time zone)',
                     'find_items_by_note returns ITEM_COLUMNS plus list_id, no note');
  perform pg_temp.ok((select bool_and(p.prosecdef and p.proconfig = array['search_path=""'])
                        from pg_proc p where p.proname in ('set_item_note', 'find_items_by_note')),
                     'both functions are security definer with an empty search_path');
  perform pg_temp.ok((select p.prolang = (select oid from pg_language where lanname = 'plpgsql')
                             and p.provolatile = 's'
                        from pg_proc p where p.proname = 'find_items_by_note'),
                     'find_items_by_note is plpgsql and stable');
end
$$;

do $$
declare
  f text;
  acl text[];
begin
  foreach f in array array['set_item_note', 'find_items_by_note'] loop
    select p.proacl::text[] into acl from pg_proc p where p.proname = f;
    perform pg_temp.ok('authenticated=X/postgres' = any(acl)
                       and not exists (select 1 from unnest(acl) a where a like 'anon=%' or a like '=%'),
                       f || ' executable by authenticated, not anon or public: ' || acl::text);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- set_item_note
-- ---------------------------------------------------------------------------------------------

do $$
begin
  perform pg_temp.act_as('owner');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('plain'), 'semi-skimmed') = 'applied', 'owner: applied');
  perform pg_temp.act_as('writer');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('plain'), 'the 2 l bottle') = 'applied', 'writer: applied');
  perform pg_temp.act_as('postgres');
  perform pg_temp.ok((select note from public.items where id = pg_temp.id('plain')) = 'the 2 l bottle',
                     'the note landed');

  perform pg_temp.act_as('writer');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('plain'), null) = 'applied', 'writer: null applied');
  perform pg_temp.act_as('postgres');
  perform pg_temp.ok((select note is null from public.items where id = pg_temp.id('plain')), 'null clears the note');

  perform pg_temp.act_as('reader');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('plain'), 'x'),
                          '42501', 'reader is refused');
  perform pg_temp.act_as('stranger');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('plain'), 'x'),
                          '42501', 'stranger is refused');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('binned'), 'x'),
                          '42501', 'stranger is refused on a binned item, not told it is binned');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('on_binned_list'), 'x'),
                          '42501', 'stranger is refused on an item of a binned list');
  perform pg_temp.act_as('leaver');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('deli1'), 'x'),
                          '42501', 'a member who left is refused');

  perform pg_temp.act_as('writer');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('binned'), 'x') = 'target_deleted',
                     'writer: binned item gives target_deleted');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('on_binned_list'), 'x') = 'target_deleted',
                     'writer: item on a binned list gives target_deleted');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('purged'), 'x') = 'target_deleted',
                     'writer: purged id gives target_deleted');
  perform pg_temp.act_as('stranger');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('purged'), 'x') = 'target_deleted',
                     'stranger: purged id gives target_deleted');
  perform pg_temp.act_as('postgres');
  perform pg_temp.ok((select note from public.items where id = pg_temp.id('binned')) = 'deli leftovers',
                     'the binned item kept its note');
end
$$;

do $$
begin
  perform pg_temp.act_as('owner');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('plain'), repeat('ł', 1000)) = 'applied',
                     '1,000 x ł accepted');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('plain'), repeat('😀', 1000)) = 'applied',
                     '1,000 emoji accepted (4,000 bytes, 2,000 UTF-16 units)');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('plain'), repeat('ł', 1001)),
                          '23514', '1,001 x ł refused');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('plain'), repeat('😀', 1001)),
                          '23514', '1,001 emoji refused');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('plain'), '  '),
                          '23514', 'two spaces refused');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('plain'), ''),
                          '23514', 'empty string refused');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('plain'), '  padded  ') = 'applied',
                     'surrounding spaces accepted');
  perform pg_temp.act_as('postgres');
  perform pg_temp.ok((select note from public.items where id = pg_temp.id('plain')) = '  padded  ',
                     'stored untrimmed');
end
$$;

-- The guard: a token whose session is gone.
do $$
begin
  perform pg_temp.act_as('postgres');
  delete from auth.sessions where id = pg_temp.id('writer_session');
  perform pg_temp.act_as('writer');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('deli1'), 'x'),
                          '42501', 'a signed-out session is refused');
  perform pg_temp.act_as('postgres');
  insert into auth.sessions (id, user_id, created_at, updated_at, aal)
  values (pg_temp.id('writer_session'), pg_temp.id('writer'), now(), now(), 'aal1');
end
$$;

-- One `list/changed` per member of list one (owner, writer, reader), naming the item.
do $$
declare
  seen uuid[];
  topics text[];
begin
  perform pg_temp.act_as('postgres');
  select coalesce(array_agg(id), '{}') into seen from realtime.messages;

  perform pg_temp.act_as('writer');
  perform pg_temp.ok(public.set_item_note(pg_temp.id('deli1'), 'from the deli, thin slices') = 'applied',
                     'writer: applied (for the nudge)');

  perform pg_temp.act_as('postgres');
  -- Every message the call sent, of any event: exactly one per member, each naming the item.
  select array_agg(topic order by topic) into topics
    from realtime.messages
   where not id = any(seen)
     and event = 'list/changed'
     and payload ->> 'itemId' = pg_temp.id('deli1')::text
     and payload ->> 'listId' = pg_temp.id('l1')::text;
  perform pg_temp.ok((select count(*) from realtime.messages where not id = any(seen)) = 3
                     and topics = (select array_agg('user:' || u order by 'user:' || u)
                                     from unnest(array[pg_temp.id('owner'), pg_temp.id('writer'),
                                                       pg_temp.id('reader')]) u),
                     'one list/changed with itemId to each of the 3 members: ' || topics::text);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- find_items_by_note (claims with `sub` only: a read needs no session)
-- ---------------------------------------------------------------------------------------------

do $$
declare
  ids uuid[];
begin
  perform pg_temp.act_as('owner', false);
  select array_agg(id order by id) into ids from public.find_items_by_note('deli', pg_temp.id('l1'));
  perform pg_temp.ok(ids = array[pg_temp.id('deli1')], 'owner, one list: the live match only');
  select array_agg(id order by id) into ids from public.find_items_by_note('deli');
  perform pg_temp.ok(ids = array[pg_temp.id('deli1'), pg_temp.id('deli2')],
                     'owner, all lists: both lists, not the binned item, not the binned list');
  select array_agg(id order by id) into ids from public.find_items_by_note('DELI');
  perform pg_temp.ok(ids = array[pg_temp.id('deli1'), pg_temp.id('deli2')], 'DELI finds deli and Deli');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('deli', pg_temp.id('l3'))),
                     'a binned list, named: zero rows');

  perform pg_temp.act_as('reader', false);
  select array_agg(id order by id) into ids from public.find_items_by_note('deli');
  perform pg_temp.ok(ids = array[pg_temp.id('deli1'), pg_temp.id('deli2')], 'reader, all lists');
  select array_agg(id order by id) into ids from public.find_items_by_note('deli', pg_temp.id('l2'));
  perform pg_temp.ok(ids = array[pg_temp.id('deli2')], 'reader, one list');

  perform pg_temp.act_as('writer', false);
  select array_agg(id order by id) into ids from public.find_items_by_note('deli');
  perform pg_temp.ok(ids = array[pg_temp.id('deli1')], 'writer, all lists: only list one (list three is binned)');

  perform pg_temp.act_as('stranger', false);
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('deli')), 'stranger, all lists: zero rows');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('deli', pg_temp.id('l1'))),
                     'stranger, list named: zero rows, no error');

  perform pg_temp.act_as('leaver', false);
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('deli')), 'leaver, all lists: zero rows');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('deli', pg_temp.id('l1'))),
                     'leaver, list named: zero rows');
end
$$;

do $$
declare
  ids uuid[];
begin
  perform pg_temp.act_as('owner', false);
  select array_agg(id) into ids from public.find_items_by_note('świeże');
  perform pg_temp.ok(ids = array[pg_temp.id('pl')], 'Polish: świeże');
  select array_agg(id) into ids from public.find_items_by_note('ŚWIEŻE');
  perform pg_temp.ok(ids = array[pg_temp.id('pl')], 'Polish, upper case: ŚWIEŻE');
  select array_agg(id) into ids from public.find_items_by_note('свежие');
  perform pg_temp.ok(ids = array[pg_temp.id('ru')], 'Cyrillic: свежие');
  select array_agg(id) into ids from public.find_items_by_note('СВЕЖ');
  perform pg_temp.ok(ids = array[pg_temp.id('ru')], 'Cyrillic, upper case: СВЕЖ');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('swieze')), 'accents are not folded');

  select array_agg(id) into ids from public.find_items_by_note('50%');
  perform pg_temp.ok(ids = array[pg_temp.id('pct')], '50% matches itself, not 500');
  select array_agg(id) into ids from public.find_items_by_note('e_c');
  perform pg_temp.ok(ids = array[pg_temp.id('us')], 'e_c matches itself, not eXc');
  select array_agg(id) into ids from public.find_items_by_note(':\t');
  perform pg_temp.ok(ids = array[pg_temp.id('bs')], ':\t matches a backslash, not :t');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('%%%')), '%%% matches nothing here');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note(' deli ')), 'the query is not trimmed');
end
$$;

-- Paging: 101 matches in list two.
do $$
declare
  page1 uuid[];
  page2 uuid[];
  last_created timestamptz;
  last_id uuid;
  ordered boolean;
begin
  perform pg_temp.act_as('owner', false);
  select array_agg(id order by created_at, id) into page1 from public.find_items_by_note('page marker');
  perform pg_temp.ok(cardinality(page1) = 100, 'page 1: 100 rows');
  -- The order the function returns its rows in (`with ordinality`), not one imposed here.
  select bool_and(ok) into ordered from (
    select (r.created_at, r.id) > (lag(r.created_at) over w, lag(r.id) over w) or lag(r.id) over w is null as ok
      from public.find_items_by_note('page marker')
           with ordinality as r(id, list_id, title, done_at, deleted_at, created_at, n)
    window w as (order by r.n)
  ) s;
  perform pg_temp.ok(ordered, 'page 1 comes back in (created_at, id) order');
  select r.created_at, r.id into last_created, last_id
    from public.find_items_by_note('page marker') r order by r.created_at desc, r.id desc limit 1;
  select array_agg(id) into page2
    from public.find_items_by_note('page marker', null, last_created, last_id);
  perform pg_temp.ok(cardinality(page2) = 1 and not page2[1] = any(page1), 'page 2: 1 row, not on page 1');
  perform pg_temp.ok((select count(distinct u) from unnest(page1 || page2) u) = 101, '101 distinct rows in all');
  perform pg_temp.ok(not exists (select 1 from public.find_items_by_note('page marker', null, last_created, page2[1])
                                  where created_at < last_created),
                     'nothing comes back from before the cursor');
  select array_agg(id) into page2
    from public.find_items_by_note('page marker', pg_temp.id('l2'), null, null, 7);
  perform pg_temp.ok(cardinality(page2) = 7, 'p_limit 7, one list: 7 rows');
end
$$;

do $$
begin
  perform pg_temp.act_as('owner', false);
  perform pg_temp.refused($q$select * from public.find_items_by_note('ab')$q$, '22023', '2-character query');
  perform pg_temp.refused(format('select * from public.find_items_by_note(%L)', repeat('a', 101)),
                          '22023', '101-character query');
  perform pg_temp.refused(format('select * from public.find_items_by_note(%L)', repeat('ł', 101)),
                          '22023', '101 x ł (code points, not bytes)');
  perform pg_temp.refused('select * from public.find_items_by_note(null)', '22023', 'null query');
  perform pg_temp.refused($q$select * from public.find_items_by_note('deli', p_limit => 0)$q$, '22023', 'p_limit 0');
  perform pg_temp.refused($q$select * from public.find_items_by_note('deli', p_limit => 101)$q$, '22023', 'p_limit 101');
  perform pg_temp.refused($q$select * from public.find_items_by_note('deli', p_limit => null)$q$, '22023', 'p_limit null');
  perform pg_temp.refused($q$select * from public.find_items_by_note('deli', p_after_created_at => now())$q$,
                          '22023', 'cursor: created_at alone');
  perform pg_temp.refused($q$select * from public.find_items_by_note('deli', p_after_id => gen_random_uuid())$q$,
                          '22023', 'cursor: id alone');
  perform pg_temp.ok((select count(*) from public.find_items_by_note('😀😀😀')) = 0, '3 emoji is a valid query');
  perform pg_temp.ok((select count(*) from public.find_items_by_note(repeat('ł', 100))) = 0,
                     '100 x ł is a valid query');
  perform pg_temp.ok((select count(*) from public.find_items_by_note('deli', p_limit => 100)) = 2, 'p_limit 100');
  perform pg_temp.ok((select count(*) from public.find_items_by_note('deli', p_limit => 1)) = 1, 'p_limit 1');
end
$$;

-- anon cannot call either.
do $$
begin
  perform pg_temp.act_as('postgres');
  perform set_config('role', 'anon', true);
  perform pg_temp.refused($q$select * from public.find_items_by_note('deli')$q$, '42501', 'anon: find_items_by_note');
  perform pg_temp.refused(format('select public.set_item_note(%L, %L)', pg_temp.id('deli1'), 'x'),
                          '42501', 'anon: set_item_note');
  perform pg_temp.act_as('postgres');
end
$$;

rollback;

\echo 'all checks passed; everything rolled back'
