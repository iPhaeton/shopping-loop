-- Undoes seed.sql and run.sh. LOCAL STACK ONLY.
--
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--        -f ai/tasks/49-item-notes/note-search-bench/cleanup.sql
--   psql "postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres" \
--        -c "drop extension if exists pg_buffercache"     # run.sh's; needs the superuser

\set ON_ERROR_STOP on
\timing on

begin;
-- Triggers off: keep_last_owner would refuse to remove each list's only owner, and no member gets
-- a realtime nudge. FK cascades are triggers too, so every dependent row is deleted by hand.
set local session_replication_role = replica;

create temp table bench_users on commit drop as
select id from auth.users where email like '%@notebench.invalid';
create temp table bench_lists on commit drop as
select l.id from public.lists l join bench_users u on u.id = l.created_by where l.name like 'Bench list %';

delete from public.items i using bench_lists b where i.list_id = b.id;
delete from public.list_members m using bench_lists b where m.list_id = b.id;
delete from public.lists l using bench_lists b where l.id = b.id;
delete from auth.users a using bench_users u where a.id = u.id;
commit;

drop function if exists public.bench_find_items_by_note(text, uuid);

-- The column goes too, its index with it, unless step 1's migration has been applied since.
do $$
begin
  if not exists (select 1 from supabase_migrations.schema_migrations where name = 'item_notes') then
    alter table public.items drop column if exists note;
  end if;
end $$;

vacuum full analyze public.items;
vacuum full analyze public.lists;
vacuum full analyze public.list_members;

select
  (select count(*) from auth.users) as users,
  (select count(*) from public.lists) as lists,
  (select count(*) from public.list_members) as members,
  (select count(*) from public.items) as items;
