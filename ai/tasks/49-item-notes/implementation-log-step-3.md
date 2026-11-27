# Step 3 — implementation log: item notes in the app

Done 2026-11-27, against local. Notes are read with the items, shown under a row's title folded to
2 lines, unfolded on a tap, and edited in the pencil's editor. Note writes go through the outbox
(offline included), and search matches notes. Built to step 2's signed-off images and strings.
No migration, no `ai/kb/` edit, no commit.

**Translation:** done. The owner ran the paid translation after the rest of the step; all 20
catalogs hold the 5 new messages (see **Messages**).

## What changed

| area | files | change |
|---|---|---|
| type | `src/state/types.ts` | `Item.note: string \| null`, required (doc as `deletedAt`'s); action `item/setNote { listId, itemId, note }`; `WriteAction` doc "eight" |
| reducer | `src/state/listsReducer/index.ts` | `item/added` mints `note: null`. `item/setNote`: `action.note?.trim() \|\| null`; same list when unchanged or unknown; touches only `note` |
| outbox | `src/lib/outbox/index.ts` | `supersedes` arm (`item/setNote`, same `itemId`); a hand-added clause in `dropDependents`' `item/added` filter; the "strands nothing" case list. Outbox `VERSION` stays 1 |
| send | `src/state/sendWrite.ts` | `case 'item/setNote': setItemNoteRequest(op.itemId, op.note)` |
| writes | `src/state/useListWrites.ts`, `ListsContext/{index.tsx,types.ts}` | `setItemNote(listId, itemId, note)`: role check (read-only error), trim, blank to `null`, dispatch, `enqueueOp`; in the context value and its deps |
| restore | `src/state/restorePlan/index.ts` | `listIdOf`, `itemIdOf` |
| API | `src/lib/listsApi/{index.ts,constants.ts,types.ts}` | `ITEM_COLUMNS` + `note`; `ItemRow.note`; `toItem` maps `row.note ?? null`; `setItemNote` (`set_item_note`, `{ p_item_id, p_note }`, through `writeResult`); "seven" to "eight" in two comments; `PAGE_SIZE`'s comment rewritten with the figures below, value 400 kept |
| limit | `src/lib/limits/constants.ts` | `MAX_NOTE_LENGTH = 1000`, with `MAX_NAME_LENGTH`'s code points against UTF-16 note |
| cache | `src/lib/listCache/constants.ts` | `VERSION` 8 to 9, with the paragraph |
| search | `src/state/arrange/{index.ts,types.ts}` | `Fields.note?`; `arrangeItems` matches title or note (`az` by title); folded texts cached per row object in a module `WeakMap` (`foldedOf`); `noteOnlyMatches(items, query)` |
| icon | `src/components/icons/{ChevronIcon.tsx,types.ts,constants.ts}` | `ChevronDirection` adds `down`/`up`; paths in `CHEVRON_PATHS` (new `constants.ts`) |
| row | `src/components/ItemRow/{index.tsx,styles.ts,types.ts,useItemRow.ts,constants.ts}` | see **The row** |
| note | `src/components/ItemRow/ItemNote/*` (new) | the note block, its hidden measuring copy, `useItemNote` |
| editor | `src/components/ItemRow/ItemEditor/*` (new) | `AddBar` + the note field, `useItemEditor` |
| screen | `src/screens/ListDetailScreen/{index.tsx,useListDetailScreen.ts}` | fold state, note-only matches, `extraData`, the keyboard scroll; rows get `noteMaxLength`, `onToggleNote`, `onSetNote`, `onEditing` |
| server text | `src/lib/serverMessages/{constants.ts,index.test.ts}` | see **Problems hit**, 2 |
| assistant | `supabase/functions/chat/tools/db/{constants.ts,index.test.ts}` | `ITEM_COLUMNS` + `note` (moved forward from step 4; see **Deviations**) |
| catalogs | `src/locales/*` | extract and compile: +5 messages, `Rename {itemName}` gone |

## The row

- **No note:** today's code path. The tree is the same host views as before (the buttons are now a fragment), so it renders as before.
- **With a note:** a column on the band's colour with `paddingBottom: 14`. In tree order:
  1. the checkbox `Pressable` (`tapNoted`: `minHeight 60`, `marginRight 122` so it ends where `tap` ends, no `flex`);
  2. `ItemNote`;
  3. the pencil and the bin in an absolutely placed row (`top 0, right 26`) as tall as the checkbox row (`onLayout`, 60 until measured).

  **Why:** tree order is screen-reader order on iOS, Android and web, and step 2 settled the order as the title, the note, the pencil, the bin. With step 2's mock structure (the note under a `row` holding all three) the note would be read last. The cost: a two-line title with a note moves its buttons once, by 5 pt, after first layout. The alternative, RN's `experimental_accessibilityOrder` (native only, by `nativeID`), was not used.
- **`ItemNote`:** step 2's block (`marginTop -8`, `paddingLeft 64`, `paddingRight 26`, gap 12, `alignItems: 'flex-end'`):
  - `marginTop` was step 2's `-12` until the owner's review after the translation run: at `-12` the note's first line touched the pencil's 36 pt circle, and the owner asked for a small gap. `-8` leaves 4 pt (measured on web: circle bottom 411, note line top 415). `mock.js`'s `NOTE_LIFT` moved with it (12 to 8), and step 2's 14 note mockups in `ai/ux/primary/` were re-rendered from it;
  - the text (15 `fonts.sans`, `lineHeight 20`, `band.ink`, `numberOfLines={2}` unless `expanded`);
  - the 36×20 slot with `ChevronIcon` `down`/`up`, 16, `band.ink`, kept when empty.
- **Past 2 lines:** a hidden, unclamped copy (absolute, `left/right 0`, `opacity 0`, `pointerEvents none`, `aria-hidden`) is measured.
  - **Native:** `onTextLayout`, `lines.length`; right under Dynamic Type.
  - **Web:** react-native-web has no `onTextLayout`, so `onLayout` height ÷ 20 is used; web has no font scaling.
  - **No fallback rule was needed on web:** measured on web, a 4-line note showed the chevron and a 1-line note none.
  - `lines` starts at 0, so a note shows no control until laid out.
- **The toggle:** past 2 lines the block is one `Pressable`:
  - `accessibilityRole="button"`, `accessibilityLabel` the whole note, `aria-expanded={expanded}`;
  - the hint is `Shows the whole note` folded and `Folds the note to two lines` unfolded;
  - it calls `onToggleNote(item.id)`.

  At 2 lines or fewer the block is a plain `View`. The wrapper type changes when the measure arrives, which remounts the copy once and measures the same; no loop.
- **The editor:** `ItemEditor` replaces the row, on the band's colour (`paddingTop 4`, `gap 8`, `paddingBottom 8`). It holds today's `AddBar` (`Item name`, `Cancel`, `Save`, `autoFocus`) and a multi-line `TextInput`:
  - label `Note`, placeholder `Add a note`, `maxLength={noteMaxLength}`;
  - `surface`, a 1 pt `surfaceOutline` rim, `barShadow`, `radius.lg`, 20 in from each side, padding 16 and 12;
  - 17 `fonts.sans` on 22, `letterSpacing 0`, `minHeight 48`, `maxHeight 92`.

  Native grows the field itself. Web gets `height` from `onContentSizeChange`, clamped 48–92 and starting at 48, and it only grows while open, because a textarea's `scrollHeight` never drops below its box.
- **Save** (`useItemEditor.submit(title)`): `onRename` only if `title.trim() !== item.title`; `onSetNote` only if `note.trim() || null` differs from `item.note`; then close. Cancel closes and sends nothing. Return in the note field is a new line.
- **`useItemRow`:** an effect tells the screen `onEditing(id, true)` while the editor is open, and `(id, false)` on close or unmount.

## The screen

- **Fold state** in `useListDetailScreen`, for one visit (D3):
  - `unfolded` holds the visit's taps;
  - `searchFolded` holds note-only matches folded during the current search, emptied during render once the query is blank;
  - `noteOnly` is `noteOnlyMatches(visible, shownQuery)`, or empty in the bin;
  - `expandedOf(id)` is `noteOnly.has(id) ? !searchFolded.has(id) : unfolded.has(id)`.

  `toggleNote` is stable: it reads `noteOnly` through a ref synced in a layout effect, so `ItemRow`'s `memo` holds and a tick still re-renders one row.
- **`FlatList extraData={expandedOf}`:** without it, a fold re-renders no row, since `data` did not change. `expandedOf` changes exactly when the fold state does.
- **Search (D8):** a row matches by title or note. Each row's folded title and note are cached per row object in a `WeakMap`. Rows are replaced, never mutated, so a note is folded once, not on every keystroke. The coverage line and completion are unchanged.
- **The edited row kept above the keyboard** (step 2's design):
  - on `keyboardDidShow`, while an editor is open (`editingId` ref), it calls `scrollToIndex({ index, viewPosition: 0, viewOffset: headerHeight })`, with `onScrollToIndexFailed` a no-op;
  - `headerHeight` comes from `onLayout` on the sticky header's root;
  - it scrolls after the keyboard is up, because only then has `KeyboardAvoidingView` shrunk the list, so a row near the end can scroll that far;
  - web has no keyboard event, so nothing moves there. **Unverified on a phone.**

## Messages

Each comment follows lingui-message-conventions; a note is user text, so it is never put in `<Trans>`.

| message | where | comment, in short |
|---|---|---|
| `Edit {itemName}` | `ItemRow` | replaces `Rename {itemName}`: the pencil opens the editor for the name and the note; the name is never inflected |
| `Note` | `ItemEditor` | VoiceOver only: the note field's name |
| `Add a note` | `ItemEditor` | the note field's placeholder (a brand, a size, where to find it) |
| `Shows the whole note` | `ItemNote` | VoiceOver hint on a folded note |
| `Folds the note to two lines` | `ItemNote` | VoiceOver hint on an unfolded note |

- Before translating, `npm run i18n:extract`: 439 messages, 5 missing in each of the 20 catalogs. `npm run i18n:compile` done, so `en` was complete and jest ran in it.
- **`npm run i18n:check` passed with the 5 untranslated.** It checks that the catalogs are extracted and compiled, not that they are translated, so the description's "fails until it runs" does not hold. Completeness shows only in `i18n:extract`'s `Missing` column.
- **The paid run was the owner's, in their own terminal** (translation-workflow): `node scripts/translate.mjs --dry-run`, then `node scripts/translate.mjs` (19 languages; `sr-Latn` is generated from `sr-Cyrl`).
- After it: `npm run i18n:compile`, then `npm run i18n:extract` shows 439 messages and `Missing` 0 in all 20 catalogs (the email catalogs, 17 messages, also 0). `npm run i18n:check` passes (sync, compiled, email, permission prompts). Each `Edit {itemName}` keeps `{itemName}` uninflected; `fi` and `pl` add a noun before it (`Muokkaa tuotetta`, `Edytuj pozycję`), as the comment allows. `nb`'s fold hint reads "shows only the first two lines of the note", a paraphrase. The suites that load every catalog (`src/i18n/*`, `useAccountLocale`, `AccountScreen`, `voiceInput`, `serverMessages`) and the `ListDetailScreen` suite pass after it: 10 suites, 436 tests.
- `i18n:extract` prints `Missing message ID, skipping` for the `<Trans {...sentence(…)}>` in `NotificationsScreen/NotificationCard/index.tsx`. That file is untouched by this task; the warning predates it.

## Page size (D10)

Measured on local with `psql`, in one transaction rolled back. A 400-row list (maya3's), titles of 4–28 characters, a third done, read with `json_agg` over the selected columns as PostgREST serialises a page. Script: the session's scratchpad (`page-size.sql`), not kept.

| page of 400 | bytes | a row |
|---|---|---|
| before notes (no `note` column) | 65,208 | 163 |
| `note` selected, none set (`"note":null`, +12 B a row) | 70,008 | 175 |
| realistic: 80 rows (1 in 5) with a note of 52 characters on average | **74,008** | 185 |
| every note 1,000 characters, Latin | 469,208 | 1,173 |
| every note 1,000 characters, Cyrillic | 786,808 | 1,967 |

`PAGE_SIZE` stays 400: the realistic page is 74 kB against the 100 kB budget. The worst cases are D10's, accepted (~400 and ~800 kB estimated, 469 and 787 measured).

## Verification

- `npm test`: 94 suites, 2,606 tests, all pass. Run twice in a row; one earlier full run had 2 screen tests fail and they did not recur (load, not reproduced).
- `npm run typecheck`, `npm run rules:check` (0 to fix, 147 baseline entries) and `npm run kb:check` (0 errors) are clean. `npm run i18n:check` passes; see **Messages**.
- `npm run kb:audit`: `117 entries, 109 mechanically checked, 7 error(s), 53 warning(s)`.
  - 5 were already open after step 2: `first-fetch-replaces-list-state`, `realtime-channel-shared-per-topic`, `realtime-is-a-nudge-to-a-per-user-inbox`, `writes-retry-from-an-outbox` and `session-still-valid-guards-writes`. `writes-retry-from-an-outbox` now also fails on its `Action` count (11, now 12).
  - 2 are this step's, both expected: `list-cache-holds-acknowledged-rows` (greps `VERSION = 8`) and `list-headers-are-pinned-and-opaque` (greps `<View style={styles.header}>`, now with `onLayout`). Both are KB candidates.
  - New ground-moved warnings: `postgrest-reads-retry-on-network-errors` (uncommitted `listsApi/index.ts`).
- **New tests:**
  - **Reducer:** trims; blank and `null` clear; same object when unchanged; leaves the title, `doneAt` and `deletedAt`; unknown list or item.
  - **Outbox:** coalesces per item; not with another item or with a rename; `dropDependents` behind a refused `item/added` and a refused `list/created`; a refused note strands nothing.
  - **listsApi:** RPC name and arguments, `null` included; `target_deleted`; refusal rewritten; revoked session flagged; `fetchItem` reads the note.
  - **ListsContext:** optimistic and trimmed; a blank note sent as `null`; two offline edits make one outbox op; refused for a reader.
  - **replay:** a queued note, and a queued clear.
  - **restorePlan:** a note on a binned item offers Restore; `listIdOf`/`itemIdOf`.
  - **listCache:** a v8 blob is dropped. The two "missing cursor"/"missing count" tests moved from `v: 8` to `v: 9`, or they would pass on the version alone.
  - **arrange:** title or note; accents and case in notes; `az` by title; a `null` note; `noteOnlyMatches`; a new note object is matched afresh.
  - **ListDetailScreen, `item notes`:**
    - the row: no note; fold, unfold and fold back, with hints and `numberOfLines`; a tap never ticks; a short note is plain; reading order; reader; bin;
    - the visit: survives a re-render and resets on a new visit (the screen remounted under the same provider);
    - search: a note-only match unfolds and folds back when cleared; a title match keeps the visit's state; a note-only match folded during a search, with the visit restored after;
    - the editor: opens with the note, `maxLength` `MAX_NOTE_LENGTH`, placeholder; sends only what changed; blank as `null`; nothing on an unchanged Save or on Cancel.
  - The existing `Rename Milk`/`Rename Bread` queries now use `Edit …`, and the `listsApi` mocks gained `setItemNote`.
- **Web at 390×844 against local**, with Playwright. `.env` was local, 8081 was free, codes came from Mailpit. Accounts: `ana5@example.com` (writer) and `maya3@example.com` (owner) on maya3's `Groceries` (`ab3274f0-…`), the second in an isolated browser context.
  - **The editor:**
    - it opened as drawn, a one-line field with `Add a note`;
    - a 4-line note grew it to 92 px, with the 4th line peeking;
    - Save wrote the note, checked in the database.
  - **On the row:** folded at 2 lines with `…` and the chevron, then unfolded to 4 lines with the chevron up (`aria-expanded` true); the checkbox stayed unticked. The accessibility tree read: checkbox, the note button labelled with the whole note, `Edit Sourdough`, `Delete Sourdough`.
  - **Search:** `blue door` showed only Sourdough, its note unfolded; cleared, it folded back.
  - **Second member:**
    - maya3 saw ana5's note, folded, with her own fold state;
    - maya3 set `On the vine` on Tomatoes, and ana5's open screen showed it without a reload (the realtime nudge);
    - a 1-line note is not a button.
  - **Offline** (`context.setOffline(true)`): a note on Oat milk, which is done, showed at once, plain, with `1 change will sync when you're back online`; the database had nothing. Reconnected, the banner went and the note was in the database.
  - **Clear:** a blank note emptied Tomatoes' note; the database held `null`.
  - **Bin:** a binned row showed its note folded, with Restore and no pencil.
  - **Cleanup:** the three rows were put back as before (no notes, Sourdough out of the bin) with `psql`. The screenshots stayed in the git-ignored `.playwright-mcp/` and are not part of the task.
- **The phone: not checked**, by the owner's answer ("Web only"). Left for the owner on the phone:
  1. **The keyboard:** the pencil on a row low on a long list should, once the keyboard is up, rest the row right under the header, with the editor ending about 38 pt above the keyboard on the 18 Pro. Also try a row near the end of a short list.
  2. **VoiceOver:** on a row with a long note it should read the title (checkbox), then the note as a button, collapsed or expanded, with its hint, then `Edit …`, then `Delete …`.
  3. **The chevron:** `onTextLayout` should give a chevron at 3+ lines and none at exactly 2, including at a larger text size.
  4. **The note field:** it should grow from 1 line to 3 natively, then scroll inside itself.
  5. **A two-line title with a note:** after first layout, the pencil and bin should sit centred on the title.

## Deviations from the description

- **`aria-expanded` and `aria-hidden`**, not `accessibilityState={{ expanded }}` and `accessibilityElementsHidden`. React Native maps the `aria-` forms to those on the phone, and react-native-web reads only the `aria-` forms. Tests query `expanded` and `includeHiddenElements` as usual.
- **No component suite for `ItemRow`.** The description listed `ItemRow` tests; they live in `ListDetailScreen`'s suite, by component-suite-earned-by-owned-logic. The row owns no timer, fetch or async state. A first `ItemRow/index.test.tsx` was written, broke that entry's audit, and was merged into the screen suite.
- **`ITEM_COLUMNS` in the assistant** (`supabase/functions/chat/tools/db/constants.ts`) gained `note` now, not in step 4. Its suite checks the assistant's reads against `listsApi`'s, verbatim, so the app's new column failed it. `item()` builds its own fields, so no note text reaches the model (D6). Step 4 still does the rest: `hasNote`, the tools, and dropping the text explicitly if it wants to.
- **The editor rests above the keyboard by scrolling on `keyboardDidShow`.** The description did not mention it; step 2's log says step 3 does it.
- **`i18n:check` does not fail on missing translations** (see **Messages**).

## Problems hit

1. **Test fixtures:** `note` is required, so 27 `Item` literals and factories (18 on one line) across 9 suites gained `note: null`, by script. `toEqual` treats a missing field and `null` as different.
2. **`serverMessages`' drift test had failed since step 1.** `find_items_by_note` raises three `22023` texts no list knew (`search text must be 3 to 100 characters`, `limit must be between 1 and 100`, `a cursor needs both its created_at and its id`). Step 1 ran no jest. Listing them in `NOT_DISPLAYED` failed a second test that compared the Edge Functions' revoked answer with the whole of `NOT_DISPLAYED`. By the owner's answer ("Never shown, narrow test"), the three are listed with the reason, and that test compares with the signed-out entry alone, asserting there is exactly one.
3. **The first "new visit" test** unmounted the provider too. The cache read then remounted the rows after the measure. A real visit keeps the provider, so the test remounts only the screen (a `key`), under the same provider.
4. **The isolation check** refused compound shell commands and `git` beside `export PATH`; they were split.

## Owner answers (2026-11-27)

- **Server text:** "Never shown, narrow test (Recommended)".
- **Phone check:** "Web only".

## KB candidates

The description's table, corrected to what was done, then what it misses.

| entry | change |
|---|---|
| scope-boundaries | Task 49: item notes in (D1–D5): a nullable note, at most 1,000 characters, folded at 2 lines, edited in the pencil's editor by writers and owners. Search over notes in (D8). |
| list-cache-holds-acknowledged-rows | Cache `VERSION` 9: `Item.note`, `undefined` in a v8 blob. Fix the `verify:` (`VERSION = 8`). |
| writes-retry-from-an-outbox | Eight write actions; `item/setNote` is absolute, coalesces per item, and has a hand-added clause in `dropDependents`' `item/added` filter. Fix the `verify:` `Action` count (12). |
| phone-is-the-product | Task 49's notes were checked on web at 390×844 by the owner's answer, and are unverified on any phone. The five checks above are what is left. |
| queries-go-through-a11y-labels | `ItemRow`'s pencil is `` `Edit ${item.title}` `` (was `Rename`). A note past 2 lines is a `button` labelled with the whole note, with `expanded` and the two hints; a shorter one is plain text. The note field is `Note`, the editor `Item name` / `Note` / `Cancel` / `Save`. |
| list-headers-are-pinned-and-opaque | The `verify:` greps `<View style={styles.header}>`; List detail's header root now carries `onLayout={measureHeader}`, for the keyboard scroll. |
| component-suite-earned-by-owned-logic | `ItemRow`'s note measuring and editor are still covered through `ListDetailScreen`. A layout-measured flag is not async logic. |
| (new, or `phone-is-the-product`/RN web) | react-native-web 0.21 has no `onTextLayout` (dropped prop), but `onLayout` on `Text` works; `aria-hidden`/`aria-expanded` work on web and native, while `accessibilityElementsHidden`/`accessibilityState.expanded` do not reach web. |
| (new: `FlatList` `extraData`) | Row state held by a screen outside `data` (fold state) re-renders no row unless passed as `extraData`. List detail passes `expandedOf`, which changes exactly with that state. |
| translation-workflow | `i18n:check` does not check completeness; a missing translation shows only in `i18n:extract`'s `Missing` column. |
| server-messages-recognised-on-the-phone (or wherever `NOT_DISPLAYED` lives in the KB) | `NOT_DISPLAYED` now holds `find_items_by_note`'s three `22023` floors; the Edge Functions' revoked-session test compares with the signed-out entry alone. |
