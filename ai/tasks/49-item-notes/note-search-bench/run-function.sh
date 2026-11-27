#!/usr/bin/env bash
# Times step 1's built `public.find_items_by_note` at scale, cold and warm. LOCAL STACK ONLY.
#
# run.sh's method, with the migration's function in place of its three forms: no `rest` read, no
# `bench_` function, and no index to drop, since step 1 builds none. Seed without the index first —
# seed.sql builds it, so filter those lines out (its own file stays as it was measured):
#
#   sed '/items_note_trgm_idx/d' ai/tasks/49-item-notes/note-search-bench/seed.sql \
#     | psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f -
#   bash ai/tasks/49-item-notes/note-search-bench/run-function.sh
#
# then undo with cleanup.sql, which keeps the `note` column once 20261127000000_item_notes.sql is
# applied.
#
# The same three shapes (one list; all lists of a caller on 5 lists; all lists of a caller on 1,000)
# with a common word and a rare one. Cold: every shared buffer evicted (pg_buffercache_evict) and the
# Docker VM's page cache dropped. Warm: the median of the next three runs in the same session. The
# figures to compare with are the `rpc-noidx` rows of results-2026-11-27.md.
set -euo pipefail
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
P=postgresql://postgres:postgres@127.0.0.1:54322/postgres
# pg_buffercache_evict needs a superuser, which `postgres` is not on this stack.
SU=postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres
IMG=$(docker inspect supabase_db_shopping-list --format '{{.Config.Image}}')
HEAVY=00000000-0be9-0be9-0be9-000000000001
FIVE=00000000-0be9-0be9-0be9-000000000002
LIST=$(psql $P -qAtc "select id from public.lists where created_by = '$HEAVY' and deleted_at is null order by created_at limit 1")

if [ -n "$(psql $P -qAtc "select 1 from pg_indexes where schemaname = 'public' and tablename = 'items' and indexdef ilike '%note%'")" ]; then
  echo "run-function.sh: an index on items.note is present; seed without it (see the header)" >&2
  exit 1
fi

psql $SU -qc "create extension if not exists pg_buffercache"

cold() {
  psql $SU -qAtc "select count(*) from pg_buffercache where relfilenode is not null and pg_buffercache_evict(bufferid)" >/dev/null
  docker run --rm --privileged --entrypoint sh "$IMG" -c 'sync; echo 3 > /proc/sys/vm/drop_caches'
}

run_case() { # shape uid list word
  local shape=$1 uid=$2 list=$3 word=$4 arg=null q
  [ -n "$list" ] && arg="'$list'"
  q="select count(*) from public.find_items_by_note('$word', $arg);"
  cold
  local out
  out=$(psql $P -qAt <<SQL
begin;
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
  printf '| %-10s | %-5s | %4s | %9.1f | %8.1f |\n' "$shape" "$word" "$rows" "$cold_ms" "$warm_ms"
}

echo '| shape      | word  | rows |   cold ms |  warm ms |'
echo '|------------|-------|------|-----------|----------|'
for word in fresh deli; do
  run_case "one list" $HEAVY "$LIST" $word
  run_case "5 lists" $FIVE "" $word
  run_case "1,000 lists" $HEAVY "" $word
done
