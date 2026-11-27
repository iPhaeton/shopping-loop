-- LOCAL bench for task 49: does a trigram index on items.note serve the assistant's note search
-- (step 4) at scale? Seeds ~1,000,000 items, a fifth with notes, adds the `note` column if step 1's
-- migration has not, and builds `items_note_trgm_idx` exactly as step 1 specifies.
--
-- LOCAL STACK ONLY. Never point this at a cloud project.
--
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--        -f ai/tasks/49-item-notes/note-search-bench/seed.sql
--
-- Shape: 10,000 accounts (`bench<i>@notebench.invalid`, ids 00000000-0be9-0be9-0be9-<hex i>).
--   account 1 ("heavy") owns 1,000 lists x 50 items  =  50,000 items
--   accounts 2..10,000 own 5 lists x 19 items each   = 949,905 items   (account 2 is "five")
--   one list in five is shared with a second account (writer).
--   2% of lists binned (never account 2's), 5% of items binned.
--   20% of items have a note: 70% English, 15% Polish, 15% Russian; 1-6 fragments (~30-250
--   chars), 2% long (20-40 fragments, up to 1,000). "fresh"/"świeże"/"свежие" is the common
--   word (~1 note in 7 of its language); "deli" the rare one (~1 note in 2,000).
--   Items are inserted in random order, so one list's rows are scattered across the heap.
--
-- Undo with cleanup.sql.

\set ON_ERROR_STOP on
\timing on

do $$
begin
  if exists (select 1 from auth.users where email like '%@notebench.invalid') then
    raise exception 'note-search-bench: bench rows already present; run cleanup.sql first';
  end if;
end $$;

-- The column, as step 1's migration adds it. cleanup.sql drops it again unless that migration
-- has been applied since.
alter table public.items add column if not exists note text;

begin;
-- Skips every user trigger: no realtime.send per item, no owner row minted by on_list_created
-- (written explicitly below), and no FK checks.
set local session_replication_role = replica;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, confirmation_token, recovery_token,
  email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  phone_change, phone_change_token, email_change_token_current,
  email_change_confirm_status, reauthentication_token,
  is_sso_user, is_anonymous
)
select
  '00000000-0000-0000-0000-000000000000'::uuid,
  ('00000000-0be9-0be9-0be9-' || lpad(to_hex(i), 12, '0'))::uuid,
  'authenticated', 'authenticated',
  'bench' || i || '@notebench.invalid',
  'notebench-not-a-real-password-hash',
  now(), '', '', '', '',
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('seed', 'task-49-note-search-bench'),
  now(), now(),
  '', '', '', 0, '',
  false, false
from generate_series(1, 10000) as g(i);

select setseed(0.49);

create temp table bench_lists on commit drop as
select
  gen_random_uuid() as id,
  ('00000000-0be9-0be9-0be9-' || lpad(to_hex(owner), 12, '0'))::uuid as owner_id,
  owner,
  n,
  case when owner = 1 then 50 else 19 end as item_count,
  timestamptz '2025-11-01' + random() * interval '300 days' as created_at,
  case when owner <> 2 and random() < 0.02 then timestamptz '2026-11-01' + random() * interval '20 days' end
    as deleted_at
from (
  select 1 as owner, g as n from generate_series(1, 1000) g
  union all
  select a, g from generate_series(2, 10000) a cross join generate_series(1, 5) g
) s;

insert into public.lists (id, created_by, name, created_at, deleted_at)
select id, owner_id, 'Bench list ' || owner || '.' || n, created_at, deleted_at
from bench_lists;

insert into public.list_members (list_id, user_id, role, created_at)
select id, owner_id, 'owner', created_at from bench_lists;

-- one list in five shared with another bench account (never 1 or 2, so their shapes stay exact)
insert into public.list_members (list_id, user_id, role, created_at)
select id, ('00000000-0be9-0be9-0be9-' || lpad(to_hex(3 + (owner * 7 + n) % 9998), 12, '0'))::uuid,
       'writer', created_at + interval '1 day'
from bench_lists
where (owner * 31 + n) % 5 = 0
  and 3 + (owner * 7 + n) % 9998 <> owner;

with frags as (
  select
    array[
      'fresh ones only, not frozen', 'the big pack, not the small one', 'ask at the counter',
      'for the kids lunch boxes', 'whatever brand is on sale', 'check the expiry date',
      'two of them if cheap', 'the one with the green label', 'gluten free if they have it',
      'organic if possible', 'skip if over 5 euro', 'for Saturday dinner',
      'from the bakery by the station', 'low fat version', 'the same as last week',
      'not the spicy one', 'Anna asked for this', 'enough for six people', 'in a glass jar',
      'the store brand is fine', 'unsalted', 'ripe but not too soft', 'family size',
      'only if on the list for the party'
    ]::text[] as en,
    array[
      'świeże, nie mrożone', 'duże opakowanie', 'zapytać przy ladzie', 'dla dzieci do szkoły',
      'jakakolwiek marka w promocji', 'sprawdzić datę ważności', 'bez glutenu jeśli jest',
      'z piekarni przy dworcu', 'ta z zieloną etykietą', 'niesolone', 'dwa jeśli tanie',
      'na sobotni obiad'
    ]::text[] as pl,
    array[
      'только свежие, не замороженные', 'большая упаковка', 'спросить у прилавка',
      'для детей в школу', 'любая марка по акции', 'проверить срок годности',
      'без глютена если есть', 'из пекарни у вокзала', 'с зелёной этикеткой', 'несолёное',
      'две если дёшево', 'на субботний ужин'
    ]::text[] as ru,
    array[
      'Milk','Eggs','Bread','Butter','Cheese','Yogurt','Apples','Bananas','Oranges','Lemons',
      'Tomatoes','Potatoes','Onions','Garlic','Carrots','Cucumbers','Peppers','Spinach','Lettuce','Rice',
      'Pasta','Flour','Sugar','Salt','Coffee','Tea','Honey','Jam','Cereal','Oats',
      'Chicken','Beef','Salmon','Tuna','Beans','Lentils','Olive oil','Vinegar','Soap','Sponges'
    ]::text[] as titles
),
rows as (
  select
    l.id as list_id,
    j,
    l.deleted_at as list_deleted_at,
    random() < 0.2 as has_note,
    case when random() < 0.7 then 1 when random() < 0.5 then 2 else 3 end as lang,
    case when random() < 0.02 then 20 + floor(random() * 21)::int else 1 + floor(random() * 6)::int end
      as nfrag,
    random() < 0.0005 as deli,
    random() < 0.05 as binned,
    random() as shuffle
  from bench_lists l
  cross join lateral generate_series(1, l.item_count) as s(j)
),
ordered as (
  select r.*, row_number() over (order by shuffle) as rn from rows r
)
insert into public.items (id, list_id, title, created_at, deleted_at, note)
select
  gen_random_uuid(),
  o.list_id,
  f.titles[1 + (o.j - 1) % cardinality(f.titles)] || ' ' || o.j,
  timestamptz '2025-11-27' + o.rn * interval '31 seconds',
  case when o.binned then timestamptz '2026-11-20' + o.rn * interval '1 millisecond' end,
  case when o.has_note then left(
    (select string_agg(
              case o.lang
                when 1 then f.en[1 + floor(random() * cardinality(f.en))::int]
                when 2 then f.pl[1 + floor(random() * cardinality(f.pl))::int]
                else f.ru[1 + floor(random() * cardinality(f.ru))::int]
              end
              -- `x` keeps the aggregate at this level: one over outer columns alone would be
              -- evaluated by the outer query.
              || repeat('', x), ', ')
       from generate_series(1, o.nfrag) as k(x))
    || case when o.deli then ', from the deli by the station' else '' end,
    1000)
  end
from ordered o
cross join frags f
order by o.rn;

commit;

-- Step 1's index, verbatim.
set maintenance_work_mem = '256MB';
create index items_note_trgm_idx on public.items using gin (note gin_trgm_ops) where note is not null;
reset maintenance_work_mem;

vacuum analyze public.items;
analyze public.lists, public.list_members, auth.users;

select
  count(*) as items,
  count(note) as with_note,
  count(*) filter (where note ilike '%fresh%') as fresh,
  count(*) filter (where note ilike '%свеж%') as svezh,
  count(*) filter (where note ilike '%deli%') as deli,
  round(avg(char_length(note))) as avg_note_chars,
  max(char_length(note)) as max_note_chars
from public.items;

select
  pg_size_pretty(pg_relation_size('public.items')) as heap,
  pg_size_pretty(pg_relation_size('public.items_note_trgm_idx')) as note_trgm_idx,
  pg_size_pretty(pg_relation_size('public.items_list_id_created_at_idx')) as list_id_created_at_idx;
