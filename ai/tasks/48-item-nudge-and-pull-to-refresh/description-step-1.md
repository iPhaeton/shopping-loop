# Step 1 — The change message names the item; the app re-reads only that item

User requests (2026-11-26), verbatim, in order. This whole task comes from them:

1. "How is the performance affected if the note becomes a part of an items and is loaded with the
   item every time?" (task 49's notes). The answer: a nudge for a list re-reads every loaded page of
   that list, both streams, from page 1 (`hydrateLists` → `reloadPages`), so one tick on a 400-item
   list costs every member's phone, the writer's included (its own echo), ~75–80 kB.
2. "Can we change the nudge to contain information about the change so that no full download is
   needed every time?" Answered: a delta in the payload is against
   [realtime-is-a-nudge-to-a-per-user-inbox](../../kb/entries/realtime-is-a-nudge-to-a-per-user-inbox.md)'s
   Decision 2 (at-most-once delivery, `replay` as the one merge, ordering, a topic-only receive
   policy); an id that only chooses what to re-read is inside it.
3. "Create two tasks: 1. Add item id to the change message and download only the item if it is
   present. One more way to do full download: the user pulls the screen down, the same way as in
   instagram or youtube."
4. "Every scrolling screen", answering which screens get pull-to-refresh: Lists, a list,
   Notifications, Sharing and Blocked people (step 2).

## Decisions — settled, not open

| # | decision |
|---|---|
| D1 | **`list/changed` from a change to `items` carries `itemId`**, beside `listId`, `source`, `op`. No other table's message changes. Nothing from the row's contents goes in (Decision 2 of the KB entry holds). |
| D2 | **A burst naming only items of a list re-reads only those rows** (request 3). Any message for that list without `itemId` in the same burst makes it today's whole-list re-read (`hydrateLists`). A message with no usable `listId` stays today's `'all'`. |
| D3 | **More than 50 item ids for one list in one burst** (`MAX_NUDGED_ITEMS`) makes that list today's whole-list re-read. The assistant's batch tools write up to 50 titles or 200 ids per call (`MAX_TITLES`, `MAX_IDS` in `supabase/functions/chat/tools/items/constants.ts`); one `in (…)` read of 50 uuids is ~1.9 kB of URL, well under the gateway's 8 kB request line. |
| D4 | **The foreground re-read and the resubscribe re-read stay full** (KB: the repair for a lost message). Step 2 adds pull-to-refresh as a third full re-read. |
| D5 | **A lost item message leaves that row stale until the next full re-read** — accepted. Today a later message for the same list would also repair it. |
| D6 | **Both directions are compatible.** An app without this step ignores `itemId` (`listsChannel.ts` decodes only `listId`); this step's app, against a database without the migration, gets no `itemId` and behaves as today. Neither has to ship first. |

## The steps

| step | delivers |
|---|---|
| 1 (this) | the migration; the item-scoped re-read in the app; staging |
| 2 | pull-to-refresh on the five scrolling screens |

Independent; either may land first. **Production is not part of this task**: the migration goes out
with the next release, by the checklist at the end of this step's log.

## The migration

One file, `supabase/migrations/<yyyymmdd>000000_nudge_item_id.sql`, dated the day it is written,
sorting after `20261122000001`. `create or replace function public.notify_list_members()`, copied
from its only definition, [20260909000000_realtime.sql](../../../supabase/migrations/20260909000000_realtime.sql)
(the invitations and invite-by-email migrations reuse it unchanged), with one change: the payload
gains `'itemId', new.id` when `tg_table_name = 'items'` (items fire on insert and update only, so
`new` is always set). Keep every comment that still holds; add one saying what `itemId` is for and
that it is a choice of what to re-read, never a value. No trigger, policy or grant changes.

Apply locally through `psql`, inserting its `schema_migrations` row by hand:
`migration up --local` refuses while the AI-chat branches' rows sit in local
([supabase-local-stack](../../kb/entries/supabase-local-stack.md)). Never `db reset`.

## The app

**[src/lib/listsChannel.ts](../../../src/lib/listsChannel.ts).** `onChange(listId?, itemId?)`:
`itemId` passed only when it is a string and `listId` is too. Update the module comment and the
"decodes only that much" sentence.

**[src/lib/listsApi/index.ts](../../../src/lib/listsApi/index.ts).** `fetchItemsByIds(listId, ids)`:
`from('items').select(ITEM_COLUMNS).eq('list_id', listId).in('id', ids)`, rooted at `items` as
`fetchItems` is ([read-rooted-at-list-members](../../kb/entries/read-rooted-at-list-members.md)).
Asserts `ids.length <= MAX_NUDGED_ITEMS`. Returns `{ items: Item[] | null; error }`. A row the read
does not return is gone for this user: purged, or the list is no longer theirs.

**[src/state/useHydration/index.ts](../../../src/state/useHydration/index.ts).**
- `refreshSoon(listId?, itemId?)`. `dirty` becomes `'all'` or a map from list id to either a set of
  item ids or "whole list". The rules of D2 and D3; `'all'` still absorbs everything, and every
  existing comment about `dirty` is updated to say so.
- `runDirty` sends whole lists to `hydrateLists` as today, and item sets to a new `hydrateItems`.
  Both run inside the same `fetching` guard; one burst may need both.
- `hydrateItems(byList)`: one `fetchItemsByIds` per list, in parallel. Skip a list that is not in
  state or not `itemsLoaded`: an item change alters nothing a list row shows, so there is nothing to
  read. Then, per list:
  - **Fetched rows replace the rows with the same id.** This is not `items/pageLoaded`, which
    leaves a row that is already present alone. Add a read action, for example
    `items/rowsRefreshed`, to `Action` in [src/state/types.ts](../../../src/state/types.ts) and
    exclude it from `WriteAction`, as the four reads are.
  - **A fetched row not in state** (someone else's new item, or a row restored or binned elsewhere)
    goes in only if it sorts inside the loaded range of the stream it now belongs to, by the rule
    `withinLoadedRange` applies to lists: live by `(createdAt, id)` ascending against `nextLive`,
    the bin by `(deletedAt, id)` descending against `nextBin`, and a `null` cursor means everything
    is loaded. Otherwise it is dropped and arrives with its page.
  - **A row already in state that now sorts outside its stream's loaded range** is removed. An
    example is a row restored elsewhere whose `createdAt` is past `nextLive`. Without this it would
    show ahead of rows not yet loaded.
  - **A requested id the read did not return** removes the row if it has a `createdAt` (the
    database stamped it). It never removes an optimistic row (`createdAt: null`): its insert may
    still be in the outbox.
  - Then fold the outbox back over the result with `replay`, as `hydrateLists` does, dispatch, and
    set `listsRef` in the same commit
    ([first-fetch-replaces-list-state](../../kb/entries/first-fetch-replaces-list-state.md)).
  - Do not cache, for `hydrateLists`' reason: the `pending === 0` effect in `ListsContext` caches
    once the outbox is empty.
  - Bump `readEpoch` when at least one read succeeded. A failed read leaves that list untouched and
    stays silent, as a failed `hydrateLists` read does.
- `refresh` (the full re-read) clears `dirty` as today.

**[src/state/ListsContext/index.tsx](../../../src/state/ListsContext/index.tsx).** `onNudge`
passes `itemId` through. `lastNudge` gains `itemId`.
[useSharingScreen](../../../src/screens/SharingScreen/useSharingScreen.ts) ignores a `lastNudge`
that carries one: an item change does not change the roster.

**Unchanged:** the outbox and its version, the list cache and its `VERSION` (no shape change), the
foreground and resubscribe re-reads, `NotificationsContext`, and the chat function (its writes fire
the same trigger).

## Tests

- **psql**, against local:
  - `set_item_done`, `rename_item`, `set_item_deleted` and `add_item` each send `list/changed` with
    the row's `itemId`, to every member.
  - `rename_list` and a membership change send none.
  - Read the messages back from `realtime.messages`, tagging each message with its recipient (KB:
    one shared collector counts the writer's echo).
- **jest:**
  - `listsChannel.test.ts`: `itemId` passed through, and dropped when it isn't a string or when
    `listId` is missing.
  - `listsApi`: `fetchItemsByIds`'s query and its cap assert.
  - `useHydration` or `ListsContext`:
    - item-only bursts go through `hydrateItems`;
    - a mixed burst re-reads the whole list;
    - 51 ids re-read the whole list;
    - `'all'` still absorbs everything;
    - each insert, keep, remove and drop rule above;
    - an optimistic row survives;
    - a queued write on a refreshed row is folded back over it;
    - an unopened list makes no request.
  - `SharingScreen`: an item nudge does not reload the roster; a list nudge still does.

## Verification

- Web against local, two browsers signed in as two members of one shared list (`maya3@example.com`
  for one, by [supabase-local-stack](../../kb/entries/supabase-local-stack.md)). Tick, rename, bin,
  restore and add in one; the other updates within about a second. Its network panel shows one
  `items?…id=in.(…)` request per burst and no `list_members` or page reads.
- Record in the log the bytes of that request against the old whole-list re-read, for a list of 400
  items.
- `npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check`.

## Staging

Only on the owner's go-ahead in conversation: push the migration to staging (the CLI's link) and
read the function back (`db dump --linked`). Not production. End the log with the release
checklist: the migration to production with `--project-ref`, in either order relative to the app
(D6).

## After this step

Write `implementation-log-step-1.md`, ending in **KB candidates**: the table below, corrected to
what was done.

## KB impact

| entry | change |
|---|---|
| realtime-is-a-nudge-to-a-per-user-inbox | Decision 2: the client decodes `itemId` too, to choose which rows to re-read; a burst of item ids re-reads rows, not the list; the 50-id fallback; D5's accepted staleness. Its `verify:` greps `onChange(typeof listId === 'string' ? listId : undefined);`, which this step changes |
| first-fetch-replaces-list-state | the third re-read, `hydrateItems`, and its insert, keep, remove and drop rules |
