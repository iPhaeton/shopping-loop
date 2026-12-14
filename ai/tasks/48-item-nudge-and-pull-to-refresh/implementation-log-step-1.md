# Step 1 — implementation log: the change message names the item

2026-11-26. Worktree `.claude/worktrees/48`, branch `worktree-48` (from `feat/ai-chat-voice` at 3a19f49).
Not committed.

## What changed

| file | change |
|---|---|
| `supabase/migrations/20261126000000_nudge_item_id.sql` | `create or replace function public.notify_list_members()`: payload built in a `payload jsonb` variable; `itemId` (`new.id`) added only under `if tg_table_name = 'items'`. Comments kept; triggers, policy, grants untouched |
| `src/lib/listsApi/constants.ts` | `MAX_NUDGED_ITEMS = 50` (D3 rationale in its comment) |
| `src/lib/listsApi/index.ts` | `fetchItemsByIds(listId, ids)`: `from('items').select(ITEM_COLUMNS).eq('list_id', …).in('id', ids)`; throws past `MAX_NUDGED_ITEMS`; `{ items: Item[] \| null; error }` |
| `src/lib/listsChannel.ts` | `onChange(listId?, itemId?)`, always called with two arguments; `itemId` only when both are strings |
| `src/state/types.ts` | read action `items/rowsRefreshed { listId, ids, items }`, excluded from `WriteAction` (five reads now) |
| `src/state/listsReducer/index.ts` | `case 'items/rowsRefreshed'` (the insert/keep/remove/drop rules) and private `rowWithinLoadedRange(item, list)` |
| `src/state/useHydration/types.ts` (new) | `Dirty = 'all' \| Map<string, Set<string> \| 'list'>` |
| `src/state/useHydration/index.ts` | `dirty: Dirty`; exported pure `markDirty` (D2, D3); `refreshSoon(listId?, itemId?)`; `hydrateItems`; `runDirty` holds the one `fetching` guard; `hydrateLists` lost its own guard; `refresh` clears to `new Map()`; comments updated |
| `src/state/ListsContext/types.ts`, `index.tsx` | `Nudge = { listId; itemId }`, `lastNudge: Nudge \| null`; `onNudge` passes `itemId` to `refreshSoon` and `lastNudge` |
| `src/screens/SharingScreen/useSharingScreen.ts` | skips a `lastNudge` carrying `itemId` |
| tests | `listsChannel.test.ts`, `listsApi/index.test.ts` (`'in'` added to the builder stub), `listsReducer/index.test.ts`, `useHydration/index.test.ts`, `ListsContext/index.test.tsx`, `SharingScreen/index.test.tsx` |

Unchanged, as specified: outbox and its version, list cache and `VERSION` 8, the foreground and
resubscribe re-reads, `NotificationsContext`, the chat function.

## Decisions taken beyond the description

1. **The `fetching` guard moved from `hydrateLists` into `runDirty`.** For a named burst `runDirty`
   sets `fetching`, awaits `hydrateLists(whole lists)` then `hydrateItems(row sets)`, and its `finally`
   clears `fetching` and retriggers `flushRef` (`if (!retry.current) void flushRef.current?.();`).
   `hydrateLists`' only caller was `runDirty`. Two separately guarded calls would let the first's
   `finally` start a flush before the second read, which is a read in the air during a write. `hydrate` keeps
   its own guard, since the flush loop and the blocked-write path call it directly.
2. **`hydrateItems` folds, then replaces.** It reads `listsRef.current` and `listCursorsRef.current`
   together after its reads, then applies one `items/rowsRefreshed` per successful read with
   `listsReducer`, the way `reloadPages` folds pages. It then runs `replay(…, queue.current)` and
   dispatches `lists/loaded` with the cursors unchanged, setting `listsRef.current = loaded` in the same
   commit. That is one dispatch per burst. `items/rowsRefreshed` is never dispatched to React itself. It
   does not write `listCursorsRef` (the value is the same), so that line's count stays at 2.
3. **`rowWithinLoadedRange` is a twin, not a generalisation.** It is `withinLoadedRange`'s rule for
   rows: live rows by `(createdAt, id)` ascending against `nextLive`, the bin by `(deletedAt, id)`
   descending against `nextBin`, a `null` cursor meaning all is loaded, and an optimistic row always in
   range. `withinLoadedRange` was left byte for byte, because the realtime entry's `verify:` greps
   two of its lines. It has its own bin-direction test.
4. **`markDirty` is a module-level pure function**, exported for tests, which mutates and returns
   `dirty`. A whole list is marked `'list'`. A set that would exceed `MAX_NUDGED_ITEMS` becomes `'list'`,
   so `fetchItemsByIds`' assert can never fire from the provider.
5. **The `'broadcast', { event: 'list/changed' }` call stays on one line** in `listsChannel.ts`. The
   realtime entry's `verify:` greps it, which is why the handler's parameter is typed
   `{ payload?: Record<string, unknown> }`.
6. **The migration branches in its own `if`**, as the `lists` branch does. `list_members` has no `id`,
   so `new.id` must not be evaluated for other tables. Measured: `set_member_role` on `list_members`
   still sends.
7. **Same as today, not changed:** on a list whose live stream has unloaded pages (`nextLive` set), a
   row this device just added gets its database stamp past `nextLive`. When its echo arrives the row is
   removed until a scroll brings its page. `reloadPages` does the same today, since it counts only
   stamped rows and re-reads exactly as many. If the insert is still queued, `replay` puts it back.

## Problems hit (harness only)

- **The worktree session's shell.** `npx` is not on `PATH`, and the isolation check refuses
  `source ~/.nvm/nvm.sh`. What worked: `PATH="$HOME/.nvm/versions/node/v24.11.0/bin:$PATH" npm run …`.
  The check also refuses compound commands, such as `{ …; } | docker exec` or a heredoc containing
  backticks, so send each one separately (`docker exec -i … psql … < file`).
- **No local list has 400 items** (the `Seed list` lists are gone; the largest has 28 live). The byte
  numbers were therefore measured on rows inserted inside a transaction that rolled back.
- **The first web check looked like a failure.** "Oat milk" had been done since 2026-11-06, so ana5's
  click sent `p_done: false`. maya3's screen showed it unticked, which was correct. Check a row's
  `done_at` before reading a tick.

## Verification

- `npm test`: 93 suites, 2,536 tests, all pass. `npm run typecheck`: pass. `npm run rules:check`:
  0 to fix. `npm run kb:check`: 0 errors, and its 6 warnings were already there.
- `npm run kb:audit`: 4 errors, all caused by this step, listed under KB candidates:
  `first-fetch-replaces-list-state`, `realtime-is-a-nudge-to-a-per-user-inbox`,
  `realtime-channel-shared-per-topic` and `writes-retry-from-an-outbox`. No other entry fails.
- **psql, local** (`begin … rollback`). List "Mountain hikes" `49d83da3-…` has 3 members; the writer
  was its owner `ilya1@example.com`, with a real `session_id`. Each message was read from
  `realtime.messages` and tagged with its topic:

  | write | recipients | messages | `itemId` |
  |---|---|---|---|
  | `add_item` | 3 | 3 | the row's id, every message |
  | `set_item_done` | 3 | 3 | the row's id |
  | `rename_item` | 3 | 3 | the row's id |
  | `set_item_deleted` | 3 | 3 | the row's id |
  | `rename_list` | 3 | 3 | absent |
  | `set_member_role` | 3 | 3 | absent |

  The writer's own echo is one of the 3 each time. Script: the session scratchpad's `t48-nudge.sql`.
- **Bytes** (`json_agg`, PostgREST's serialiser). "Mountain hikes" was filled to 400 live rows with
  titles of about 22 characters, inside a transaction that rolled back:

  | read | bytes |
  |---|---|
  | old: `fetchList` (one membership row) | 170 |
  | old: live page 1, 400 rows | 65,359 |
  | old: bin page 1 (3 rows) | 546 |
  | **old total, per nudge, per member** | **66,075** |
  | new: `items?…&id=in.(one id)` | **151** |

  With 40-character titles, the page budget in `PAGE_SIZE`'s comment gives ~73 kB for the page alone.
- **Web, local.** `npm run web` from the worktree; two isolated Playwright contexts at 390×844:
  `maya3@example.com` (owner) and `ana5@example.com` (writer), both on list "Groceries"
  `ab3274f0-…`. ana5 unticked, ticked, renamed, binned, restored (from "Show deleted") and added. Each
  change appeared in maya3's browser within about a second. Each cost maya3 exactly one
  `GET /rest/v1/items?select=…&list_id=eq.…&id=in.(<that row>)` (her requests 21–26), and there was no
  `list_members`, `my_list_counts` or page read after entering the list. Screenshots:
  `.playwright-mcp/t48-maya3-after-tick.png` and `t48-maya3-after-all.png` (gitignored).
  "Groceries" was restored afterwards with psql: "Oat milk" done at its original stamp, "Sourdough"
  not done, "Tomatoes" renamed back, "Basil" deleted. Metro was stopped.
- **Not verified in the browser:** several rows in one burst (UI actions are more than 300 ms apart),
  the mixed burst and the 50-id fallback. jest covers them (`a nudge that names items` in
  `ListsContext/index.test.tsx`, and `markDirty`). No phone check: nothing on screen changed.

## Local database

The migration was applied with psql in one transaction, plus a hand-inserted
`supabase_migrations.schema_migrations` row (`20261126000000`, `nudge_item_id`, `'{}'`). Verified:
`notify_list_members`' source holds `itemId`, it is still `security definer`, and its ACL is
unchanged. The AI-chat rows were not touched.

## Staging

Not done: it waits for the owner's go-ahead in conversation (see the description).

## KB entries written or changed

None. The candidates are below, for the owner's `/librarian deposit`.

## `site/free`

No change. Nothing users read about data handling moved: the message carries a row id, which every
member could already read, and nothing new is stored or sent.

## Release checklist (production, with the next release)

1. `npx supabase db push --project-ref <production ref>`, run under nvm's Node 24, never linked. It
   pushes `20261126000000_nudge_item_id.sql`; first run `--dry-run` and check that nothing else is
   listed.
2. Read the function back (`db dump --project-ref …`, then grep `notify_list_members` for `itemId`).
3. Ship the app before or after: either order works (D6). An app without this step ignores `itemId`.
   This app, against a database without it, gets no `itemId` and re-reads the whole list.

## KB candidates

| entry | change |
|---|---|
| realtime-is-a-nudge-to-a-per-user-inbox | **Decision 2:** `list/changed` from `items` carries `itemId` (`20261126000000_nudge_item_id.sql`, now the live definition of `notify_list_members`; add it to the pieces table). The client decodes it only to choose which rows to re-read, never as a value. A burst naming only rows of a list makes one `fetchItemsByIds` per list. Any nudge for that list without `itemId` in the burst, or more than `MAX_NUDGED_ITEMS` (50) rows, re-reads the list whole. No list id still means everything. **What it does not solve:** a dropped row nudge leaves that row stale until the next full re-read (D5). The writer's own echo now costs one row read. **`verify:`** replace `grep -q "onChange(typeof listId === 'string' ? listId : undefined);" src/lib/listsChannel.ts` with `grep -q "else onChange(listId, typeof itemId === 'string' ? itemId : undefined);" src/lib/listsChannel.ts`, and `grep -q 'refreshSoon(listId);' src/state/ListsContext/index.tsx` with `grep -q 'refreshSoon(listId, itemId);' src/state/ListsContext/index.tsx`. Add `grep -q "payload := payload \|\| jsonb_build_object('itemId', new.id);" supabase/migrations/20261126000000_nudge_item_id.sql` and `grep -q 'export const MAX_NUDGED_ITEMS = 50;' src/lib/listsApi/constants.ts`. The `withinLoadedRange` greps still hold. |
| first-fetch-replaces-list-state | **A third re-read, `hydrateItems`**, folds `items/rowsRefreshed` over `listsRef` with the reducer, then `replay`, then `lists/loaded` with the cursors unchanged; no cache, no counts. Its rules are in the reducer: a row asked for is **replaced** (unlike a page) if it is in range of its stream, else removed; a new row joins only in range (`rowWithinLoadedRange`, the items twin of `withinLoadedRange`, with the bin descending); a row asked for and not returned is removed unless optimistic. **`runDirty` now holds the one `fetching` guard** around `hydrateLists` then `hydrateItems`, and its `finally` is where the named re-reads retrigger `flush`; `hydrateLists` has no guard of its own. Self-draining stays out of `hydrate`'s and `runDirty`'s `finally`. `dirty` is `Dirty` (`'all'`, or per list a row set or `'list'`), built by `markDirty`. `readEpoch` also bumps after a `hydrateItems` with one successful read. **`verify:`** `dirty = useRef<Set<string> \| 'all'>` becomes `grep -q 'const dirty = useRef<Dirty>(new Map());' src/state/useHydration/index.ts`. `dirty.current = new Set();` becomes `dirty.current = new Map();`. `(listId?: string)` becomes `(listId?: string, itemId?: string)`. The `listsRef.current = loaded;` count goes from 2 to **3**, and the `setReadEpoch((epoch) => epoch + 1)` count from 2 to **3**. The `listCursorsRef.current = ` and `flushRef` counts stay at 2. Add `grep -q 'const hydrateItems = useCallback' src/state/useHydration/index.ts`. |
| realtime-channel-shared-per-topic | `lastNudge` is now `Nudge \| null` (`{ listId; itemId }`); `SharingScreen` ignores one that carries `itemId`. **`verify:`** replace `grep -q 'lastNudge: { listId: string \| undefined } \| null;' src/state/ListsContext/types.ts` with `grep -q 'lastNudge: Nudge \| null;' src/state/ListsContext/types.ts && grep -q 'export type Nudge = { listId: string \| undefined; itemId: string \| undefined };' src/state/ListsContext/types.ts` |
| writes-retry-from-an-outbox | **Twelve** actions, **five** reads excluded from `WriteAction` (`items/rowsRefreshed` added); still seven writes. **`verify:`** `… grep -c "type: '")" = 11` becomes `= 12`, and the sorted `WriteAction` exclusion string gains `type: 'items/rowsRefreshed' ` between `items/pageLoaded` and `lists/loaded` |

Every replacement fragment above was run against this step's code and passes.
