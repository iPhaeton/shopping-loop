# Step 3 — Item notes in the app

The user's requests and D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. This step needs step 1's migration in local, and step 2's signed-off images and string list.

## Data — `src/lib/`, `src/state/`

- **`Item.note: string | null`** in [src/state/types.ts](../../../src/state/types.ts), required for
  the reason `deletedAt` gives (an older blob would read `undefined`).
- **[listsApi](../../../src/lib/listsApi/index.ts):**
  - `ITEM_COLUMNS` gains `note`; the row type and `toItem` map it.
  - `setItemNote(itemId, note)` calls `set_item_note` and returns `Result`, as `renameItem` does
    (same verdict mapping, same `resultFor`, so a revoked session redirects:
    [session-revoked-write-redirects](../../kb/entries/session-revoked-write-redirects.md)).
  - Rewrite `PAGE_SIZE`'s budget comment to count notes: a row with no note adds `"note":null`
    (~12 B); give the D10 worst case; measure one realistic page and record the figure. Keep 400
    unless the measurement argues otherwise, and ask the owner before changing it.
- **[src/lib/limits/constants.ts](../../../src/lib/limits/constants.ts):** `MAX_NOTE_LENGTH = 1000`,
  mirrored from step 1's check, with `MAX_NAME_LENGTH`'s note on code points against UTF-16 units.
- **[listCache](../../../src/lib/listCache/constants.ts):** `VERSION` 8 → 9, with a paragraph in the
  file's style: `Item` gained `note`, which a v8 blob reads as `undefined`. **The outbox stays at 1**:
  the new action is additive, and every queued v1 op still replays.
- **The write action `item/setNote`** `{ listId, itemId, note: string | null }`, absolute like the
  renames. It belongs in every place `item/renamed` is handled:
  - the reducer: trim, blank becomes `null`, and an unchanged note returns the same list;
  - `enqueue`'s `supersedes`: five edits offline are one request;
  - **`dropDependents`' `item/added` arm.** It is a filter predicate, so a new action left out of
    it compiles and is silently kept behind a refused insert. This one must be added by hand;
  - `dropDependents`' "strands nothing" cases;
  - [sendWrite.ts](../../../src/state/sendWrite.ts);
  - [useListWrites.ts](../../../src/state/useListWrites.ts), as `setItemNote(listId, itemId, note)`;
  - [restorePlan](../../../src/state/restorePlan/index.ts): `listIdOf` and `itemIdOf`, so a note
    written to an item binned elsewhere offers Restore as a rename does
    ([writes-retry-from-an-outbox](../../kb/entries/writes-retry-from-an-outbox.md));
  - [replay](../../../src/state/replay.ts) tests;
  - `ListsContext`'s value.

  The [writes-retry-from-an-outbox](../../kb/entries/writes-retry-from-an-outbox.md) entry counts
  seven write actions; this makes eight.

## The row — [ItemRow](../../../src/components/ItemRow/index.tsx)

Built to step 2's images.

- **The note** is under the title, folded to 2 lines (`numberOfLines={2}`) unless `expanded`. It is
  outside the checkbox's `Pressable`, as its own button: `accessibilityRole="button"`, its label the
  whole note, `accessibilityState={{ expanded }}`, and the hints from step 2. A tap calls
  `onToggleNote(item.id)`. A row whose note fits in 2 lines has no control and no tap.
- **Knowing whether a note runs past 2 lines.** Measure the unclamped note's line count, for example
  with `onTextLayout` on a copy laid out invisibly at the same width. Re-measure when the text or the
  width changes, never on every render. **Web:** if react-native-web reports no lines, fall back to
  a rule (a line break, or more than about 80 characters) and record which in the log.
- **Props**, keeping `memo` and the id-taking callbacks (so a tick re-renders one row):
  - `expanded: boolean`;
  - `onToggleNote(itemId)`;
  - `onSetNote?(itemId, note)`, absent for a reader;
  - `noteMaxLength`, a prop for the reason `titleMaxLength` is one.

  Helpers go in `utils.ts` beside the component, and `index.tsx` holds only components (Rule 7,
  `npm run rules:check`).
- **The editor.** The pencil opens step 2's two-field editor. `AddBar` stays the single-line add
  bar. The note field is multi-line and stops at `noteMaxLength`. Save:
  - calls `onRename` only if the trimmed title changed;
  - calls `onSetNote` only if the trimmed note changed, sending `null` for blank;
  - then closes.

  Cancel discards both. A binned row has no pencil (as today), so it has no note editor.
- **Search highlight:** none. Step 2 draws none.

## The screen — [ListDetailScreen](../../../src/screens/ListDetailScreen/index.tsx)

- `useListDetailScreen` holds the unfolded ids as a `Set` in state, for this visit only (D3). It
  passes `expanded` and one stable `onToggleNote` to every row.
- **Search (D8):**
  - `arrangeItems` ([src/state/arrange/index.ts](../../../src/state/arrange/index.ts)) matches the
    title or the note; `az` still sorts by title.
  - `fold` must not run over every note on every keystroke. Fold each row's note once per text, for
    example memoised by item object.
  - A row that matches by its note alone shows it unfolded while the query matches.
  - The coverage line and completion are unchanged.

## Messages

Every string and label is verbatim from step 2's log, written by
[lingui-message-conventions](../../kb/entries/lingui-message-conventions.md): a comment on each,
with "Fits about N characters" where width matters. A note is user-typed text, so it is never put
inside `<Trans>` and never inflected. **Translating the 20 other catalogs is a paid run: ask the
owner first.** Until it runs, `npm run i18n:check` fails, and the step is not done.

## Tests (jest)

- **Reducer:**
  - `item/setNote` trims, turns blank into `null`, and returns the same list when nothing changed;
  - folded over fetched rows, it does not undo a tick or a restore.
- **Outbox:** coalescing; `dropDependents` drops a queued `item/setNote` behind a refused
  `item/added`.
- **`sendWrite` and `listsApi`:** the RPC's name and arguments; the `target_deleted`, refusal and
  revoked-session verdicts.
- **listCache:** a v8 blob is dropped.
- **restorePlan:** a note write on a binned item offers Restore.
- **`ItemRow`:**
  - a row with no note renders as today;
  - a note shows folded, unfolds and folds back;
  - tapping the note does not tick the item;
  - a reader sees the note but gets no editor;
  - a binned row shows its note with no editor;
  - the editor sends only what changed, and blank as `null`;
  - the field stops at `noteMaxLength`.
- **`ListDetailScreen`:** the unfolded set survives a re-render and resets on a new visit. A
  note-only match is found and shown unfolded, and folds back to the visit's own state when the
  query is cleared.
- **`arrangeItems`:** a title match, a note match, accents and case folded in notes as in titles,
  `az` ordering by title alone, and a row with a `null` note.

## Verification

- `npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check`, `npm run i18n:check`.
- **Web at 390×844 against local:** add, edit, clear, fold and unfold a note.
  - Offline: set a note with the network off, then reconnect; the note lands.
  - Second browser (a second member, `maya3@example.com`): a note set in one browser shows in the
    other.
  - Record the measured page size from the Data section in the log.
- **The phone:** ask the owner before booting the simulator. On a yes, take iPhone 18 Pro
  screenshots of step 2's scenes only, Day and Night
  (only the changed screens, [phone-is-the-product](../../kb/entries/phone-is-the-product.md)), into this task's
  `screenshots/`, and compare them with the mockups.

## After this step

Write `implementation-log-step-3.md`, ending in **KB candidates**: the table below, corrected to
what was done.

## KB impact

| entry | change |
|---|---|
| scope-boundaries | task 49: item notes (D1–D5) and search over notes (D8) in |
| list-cache-holds-acknowledged-rows | cache `VERSION` 9, and why |
| writes-retry-from-an-outbox | eight write actions; `item/setNote` |
| phone-is-the-product | notes checked on the simulator, or only on web if the owner said so |
