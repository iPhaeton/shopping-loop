#!/usr/bin/env bash
# Times the note search at scale, cold and warm, after seed.sql. LOCAL STACK ONLY.
#
#   bash ai/tasks/49-item-notes/note-search-bench/run.sh
#
# Three forms of the same search, each in three shapes (one list; all lists of a caller on 5
# lists; all lists of a caller on 1,000) with a common word and a rare one:
#   rest       step 4's planned read: PostgREST's ilike on items as the caller, under RLS
#   rpc        a security definer PL/pgSQL function checking membership itself, its query run
#              by EXECUTE so each call is planned with its own text and caller
#   rpc-noidx  the same function with items_note_trgm_idx dropped inside the transaction
# Cold: every shared buffer evicted (pg_buffercache_evict) and the Docker VM's page cache dropped.
# Warm: the median of the next three runs in the same session.
set -euo pipefail
export PATH=/opt/homebrew/bin:$PATH
P=postgresql://postgres:postgres@127.0.0.1:54322/postgres
# pg_buffercache_evict needs a superuser, which `postgres` is not on this stack.
SU=postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres
IMG=$(docker inspect supabase_db_shopping-list --format '{{.Config.Image}}')
HEAVY=00000000-0be9-0be9-0be9-000000000001
FIVE=00000000-0be9-0be9-0be9-000000000002
LIST=$(psql $P -qAtc "select id from public.lists where created_by = '$HEAVY' and deleted_at is null order by created_at limit 1")

psql $SU -qc "create extension if not exists pg_buffercache"
psql $P -q <<'SQL'
create or replace function public.bench_find_items_by_note(p_query text, p_list_id uuid default null)
returns table (id uuid, title text, done_at timestamptz, deleted_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query execute $q$
    select i.id, i.title, i.done_at, i.deleted_at, i.created_at
      from public.items i
     where i.note is not null
       and i.note ilike $1
       and i.deleted_at is null
       and i.list_id in (select m.list_id from public.list_members m join public.lists l on l.id = m.list_id
                          where m.user_id = $2 and l.deleted_at is null
                            and ($3::uuid is null or m.list_id = $3))
     order by i.created_at, i.id
     limit 100
  $q$ using '%' || p_query || '%', auth.uid(), p_list_id;
end
$$;
revoke all on function public.bench_find_items_by_note(text, uuid) from public, anon;
grant execute on function public.bench_find_items_by_note(text, uuid) to authenticated;
SQL

cold() {
  psql $SU -qAtc "select count(*) from pg_buffercache where relfilenode is not null and pg_buffercache_evict(bufferid)" >/dev/null
  docker run --rm --privileged --entrypoint sh "$IMG" -c 'sync; echo 3 > /proc/sys/vm/drop_caches'
}

query() { # form word list
  local filter=""
  if [ "$1" = rest ]; then
    [ -n "$3" ] && filter="and \"public\".\"items\".\"list_id\" = '$3'"
    echo "select count(*) from (select \"public\".\"items\".\"id\", \"public\".\"items\".\"title\", \"public\".\"items\".\"done_at\", \"public\".\"items\".\"deleted_at\", \"public\".\"items\".\"created_at\" from \"public\".\"items\" where not \"public\".\"items\".\"note\" is null and \"public\".\"items\".\"note\" ilike '%$2%' and \"public\".\"items\".\"deleted_at\" is null $filter order by \"public\".\"items\".\"created_at\" asc, \"public\".\"items\".\"id\" asc limit 100) s;"
  else
    local arg=null
    [ -n "$3" ] && arg="'$3'"
    echo "select count(*) from public.bench_find_items_by_note('$2', $arg);"
  fi
}

run_case() { # form shape uid list word
  local form=$1 shape=$2 uid=$3 list=$4 word=$5 q drop=""
  q=$(query "$form" "$word" "$list")
  [ "$form" = rpc-noidx ] && drop="drop index public.items_note_trgm_idx;"
  cold
  local out
  out=$(psql $P -qAt <<SQL
begin;
$drop
set local role authenticated;
set local request.jwt.claims = '{"sub":"$uid","role":"authenticated"}';
\timing on
$q
$q
$q
$q
\timing off
rollback;
SQL
)
  local rows times cold_ms warm_ms
  rows=$(echo "$out" | grep -v '^Time' | grep -E '^[0-9]+$' | head -1)
  times=$(echo "$out" | grep '^Time' | sed -E 's/Time: ([0-9.]+) ms.*/\1/')
  cold_ms=$(echo "$times" | sed -n 1p)
  warm_ms=$(echo "$times" | sed -n 2,4p | sort -n | sed -n 2p)
  printf '| %-9s | %-10s | %-5s | %4s | %9.1f | %8.1f |\n' "$form" "$shape" "$word" "$rows" "$cold_ms" "$warm_ms"
}

echo '| form      | shape      | word  | rows |   cold ms |  warm ms |'
echo '|-----------|------------|-------|------|-----------|----------|'
for form in rest rpc rpc-noidx; do
  for word in fresh deli; do
    run_case $form "one list" $HEAVY "$LIST" $word
    run_case $form "5 lists" $FIVE "" $word
    run_case $form "1,000 lists" $HEAVY "" $word
  done
done
