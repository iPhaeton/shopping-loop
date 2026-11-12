# Step 7c — implementation log: choose cards, the new cards on the phone, and the consent wording

Spec: [description-step-7c.md](description-step-7c.md). Design: [backlog/chat-refactoring.md](../../../backlog/chat-refactoring.md)
points 4, 6, 7 and 11. Part A written 2026-11-11. Mockups only: no app, server or `site/` change, nothing committed.
Strings English only; Part C extracts them, step 9 translates.

User requests and answers, verbatim, in order:

1. "At ai/tasks/36-ai-chat, implement step 7c Part A."
2. Asked in planning (Part A's "settle" items, and a conflict in the spec's table):
   - many cards from one message: "Why is it exactly eight renames may be proposed?";
   - how a long card scrolls: "Inner scroll, fixed height";
   - `account-screen-assistant` already existing while the spec says "overwrite nothing": "Replace both in place
     (Recommended)".
3. After the answer that eight is only the spec's example (one `rename_item` call per item, no cap on calls in one
   model message), asked again: "There should be only one card in such case. It will list all the items."
4. How, and for which kinds: "A batch rename tool"; "Renames only".
5. The plan approved as written.
6. Shown the images and the strings, before sign-off: "Cards that name items, e.g. "Delete items" or "Rename items"
   should also show the list name."

## The owner's decisions (requests 2–4)

- **A long card's rows scroll inside a box of fixed height**, about eight rows, with Cancel and the confirm right under
  it. The card does not grow with its rows.
- **Many renames from one message are one card listing every rename, through a batch tool.** `rename_item` takes many
  items in one call (Part B, below), so one call is one card. **Renames only:** every other kind keeps one card per
  call, step 6's six included. `chat-screen-confirm-many` is therefore one rename card with eight pairs, not the spec's
  "eight `rename_item` cards".
- **The two reworded mockups replace the old ones in place.** `chat-consent` and `account-screen-assistant` are
  overwritten (git keeps the old images), and no `chat-consent-sheet` stem exists: the spec's table named a new stem
  for the consent sheet beside the existing one, and the existing stem for the Account card, against its own "overwrite
  nothing". Every other primary image is untouched.

- **A card that names items names their list too** (request 6): `delete_items` and `rename_item`; `add_items` already
  had its `List` row. Mine, on how: items from **one list** take step 6's labelled `List` row above the box, one line
  cut with `…`; items from **several lists** (one call may bin or rename items read from different lists) are grouped
  inside the box under each list's name, 15/21 `sansSemiBold` `text`, one line cut with `…`, the groups 12 apart, in
  the order the call names them. The heading's count stays the total.

## My defaults (shown to the owner with the images)

- **Tone: all eight new kinds confirm `filled`.** Step 6's rule: `danger` only where the UI confirms first. The UI bins
  items and lists, accepts, unblocks, renames, adds and creates without asking.
- **Wrap or cut.** A card's item titles, the texts it will write (`newName`, `name`, an add's titles, a rename's new
  title) and a choose card's rows wrap in full: since step 7a none passes 100 characters, and the card is the user's
  check on what the model wants to write. The labelled `List` and `Person` rows keep step 6's one-line cut, so step 6's
  images still re-render identically and its signed-off rule stands.
- **The rows box:** `controlFill`, radius 14, padded 8/12. Bullets 16/22 (`textSecondary` dot, 8 gap) 4 apart; rename
  pairs 8 apart: the current title 15/21 `textSecondary`, then `arrowRight` (16, `textSecondary`) and the new title
  16/22 `text`. No strikethrough, since a ticked item already wears one. `BOX_MAX` 227 pt = 8 + 8 × 26 + 11, so the
  ninth bullet, or half the fifth pair, peeks at the edge. iOS's scroll indicator is drawn as `flashScrollIndicators`
  shows it when the card appears. The heading carries the count ("Delete 12 items").
- **A wrapping labelled value comes last** (`New name`, `Name`), so the label and value columns stay lined up.
- **The choose card:** the question as the heading (16/22 `sansSemiBold`; it is the model's text, handles swapped).
  Rows 8 apart, each shaped as the composer: the `md` pill's ring and height (46, radius 23), 16/22 `sansMedium`
  left-aligned and wrapping, padded 11/18. Cancel below, half a row (the same 107 pt label room as a confirmation
  card's). After a pick: that row `primary` with a 16 check in `onPrimary`, the others at 0.45, Cancel gone. After
  Cancel: every row at 0.45, and `Cancelled` as the outcome line. `picking` (in flight) is `picked` with Cancel shown
  and disabled.
- **Notes**, in `textSecondary` 15/21 as step 6's: on delete items, delete list and unblock. Accept, add, the renames
  and create have none.

## Part A — mockups

**Harness** ([ai/ux/source/mock.js](../../../ai/ux/source/mock.js)):

- `CONFIRM_KIND` gains the eight kinds; a title may be a function of the card's row count.
- `ConfirmCard` takes `items`, `texts`, `pairs`, `newName`, `name` and `lists` (`[[list, rows], …]`, request 6). New: `RowsBox`, `bullet`, `pair`, `wrapped`,
  `BOX_MAX`, the `arrowRight` glyph, and `ChooseCard` with the `choose` entry kind.
- `CONSENT_LINES[1]` and `ASSISTANT_NOTE` reworded in place.
- The boot draws the scroll indicator on an overflowing box. `chatM()` gains `boxes`, `wrapped` and `choices`.
- Scenes: the 12 new stems below, plus the checks `check-chat-confirm-busy`, `check-chat-long-text` and
  `check-chat-item-lists` (renames and deletes from several lists, a long list name cut, a box scrolling with headings
  in it). README updated.

**Re-render check:** before any edit, and again after the last, `chat-screen`, `chat-screen-new`, `chat-screen-outdated`,
the five step 6 `chat-screen-confirm*` and `account-screen-links`, day and moonlit, are `cmp`-identical to
`ai/ux/primary/`. Only `chat-consent` and `account-screen-assistant` differ, as intended. After request 6, all 26
chat and Account-assistant scenes re-rendered: 23 `cmp`-identical, and only the three cards it changed differ
(`delete-items`, `rename-item`, `many`).

**Images** (day and moonlit, 390×844 @3x, in `ai/ux/primary/`; 24 new PNGs, 4 replaced). Every scene reports
`"clipped":[],"ellipsized":[]`.

| stem | scene |
|---|---|
| `chat-screen-choose` | "Add bread to Lidl"; "Which Lidl?" with `Lidl weekly shop`, `Lidl cabin trip`, waiting |
| `chat-screen-choose-picked` | the same, the first row picked; the reply "Bread is on Lidl weekly shop now." |
| `chat-screen-confirm-delete-items` | "Delete everything dairy from Groceries"; List `Groceries`, 12 items, the box scrolling |
| `chat-screen-confirm-delete-items-lists` | "Delete the milk from all my lists"; 4 items under `Groceries`, `Lidl weekly shop`, `Weekend BBQ` |
| `chat-screen-confirm-delete-list` | `Hardware store` |
| `chat-screen-confirm-accept` | Person `Maya`, List `Weekend BBQ` |
| `chat-screen-confirm-unblock` | Person `Sam` |
| `chat-screen-confirm-add-items` | List `Weekend BBQ`, the same 12 titles, scrolling |
| `chat-screen-confirm-rename-item` | List `Groceries`, one pair: `kefirr` to `Kefir` |
| `chat-screen-confirm-rename-list` | List `Zakupy`, New name `Shopping` |
| `chat-screen-confirm-create-list` | Name `Mushroom risotto` |
| `chat-screen-confirm-many` | "Fix the typos in Groceries"; one card, `Rename 8 items`, List `Groceries`, eight pairs, scrolling |
| `chat-consent` (replaced) | the consent sheet's new second line |
| `account-screen-assistant` (replaced) | the Account card's new line |

**Measured** (`measure=1`, 390×844 unless named):

- Half-row label room 107 pt on every card, the choose card's Cancel included. In-flight words: `Deleting…` 74,
  `Accepting…` 84, `Unblocking…` 94, `Adding…` 65, `Renaming…` 85, `Creating…` 74.
- Boxes: 12 bullets are 324 pt of rows in 227; eight pairs 424 in 227; one pair 60 (no scroll).
- The consent sheet: line 2 is 6 lines; the sheet spans 223–802 pt. On the SE (375×667, inset 20/0) it spans 80–659,
  under the 20 pt status bar.
- Account's note: 4 lines, its widest 304.3 of 308 pt.
- At the 100-character cap (`check-chat-long-text`): a choose row takes 3 lines; `New name` 4 lines in its 231 pt
  column; a pair's new title 3 lines.

## Strings

For Part C. Comments follow [lingui-message-conventions](../../kb/entries/lingui-message-conventions.md): names and
texts are shown as typed, never inflected; a person's gender is unknown; each half-row button says "Fits about 12
characters (11 in Cyrillic), half of a row", as step 6's do. A plural takes a descriptor,
`t({ comment, message: plural(count, …) })`, never `t(plural(…))`. `count`, `list`, `person` and `name` are plain
identifiers.

**Confirmation cards: headings** ("Heading of an AI assistant confirmation card: the assistant asks to …. Nothing
happens until the user taps."):

| kind | message |
|---|---|
| delete_items | `plural(count, { one: 'Delete an item', other: 'Delete # items' })`. The comment says deleted items go to the list's deleted items and can be restored, as the app's own Delete does |
| delete_list | `Delete a list` (the same restorable delete) |
| accept | `Accept an invitation` |
| unblock | `Unblock a person` |
| add_items | `plural(count, { one: 'Add an item', other: 'Add # items' })` |
| rename_item | `plural(count, { one: 'Rename an item', other: 'Rename # items' })` |
| rename_list | `Rename a list` |
| create_list | `Create a list` |

**Buttons, visible and in flight.** Merging with an existing id where the English and the meaning match:

| kind | confirm / in flight | merges with |
|---|---|---|
| delete_items, delete_list | `Delete` / `Deleting…` | `Deleting…` (Account's account deletion; the same verb) |
| accept | `Accept` / `Accepting…` | both (Notifications) |
| unblock | `Unblock` / `Unblocking…` | both (Blocked people) |
| add_items | `Add` / `Adding…` | `Add` (List detail's Add bar) |
| rename_item, rename_list | `Rename` / `Renaming…` | `Rename` (List detail's header) |
| create_list | `Create` / `Creating…` | `Create` (Lists' Add bar) |

Cancel is the shared `Cancel`.

**VoiceOver labels** (the buttons' `label`; the visible text is `visibleLabel`, as step 6's):

| kind | confirm | cancel |
|---|---|---|
| delete_items | `plural(count, { one: 'Delete the item', other: 'Delete the # items' })` | `plural(count, { one: 'Keep the item', other: 'Keep the # items' })` |
| delete_list | `Delete ${list}` | `Keep ${list}` |
| accept | `Accept the invitation to ${list} from ${person}` | `Don't accept the invitation to ${list}` |
| unblock | `Unblock ${person}` | `Don't unblock ${person}` (not "Keep … blocked": the adjective takes a gender in some languages) |
| add_items | `plural(count, { one: 'Add an item to {list}', other: 'Add # items to {list}' })` | `plural(count, { one: "Don't add the item", other: "Don't add the items" })` |
| rename_item | `plural(count, { one: 'Rename the item', other: 'Rename the # items' })` | `plural(count, { one: 'Keep the current name', other: 'Keep the current names' })` |
| rename_list | `Rename ${list} to ${name}` | `Keep the name ${list}` |
| create_list | `Create the list ${name}` | `Don't create the list` |

**Row labels:** `New name` (new: a list's new name) and `Name` with **`context: 'list'`**: the existing `Name` is a
person's name, and a list's name translates differently in some languages (Polish: imię versus nazwa). `Person` and
`List` are shared with step 6. A list's name heading its items inside the box (several lists) is the name as typed,
no message; its role is `header`, so VoiceOver reads which list the items under it are on.

**Notes:**

- delete_items: `You can restore them: turn on Show deleted on their list.` 'Show deleted' is the switch on a list:
  use its translation.
- delete_list: `You can restore it: turn on Show deleted on Lists.` 'Show deleted' is the switch, and 'Lists' the
  screen.
- unblock: `You'll see their invitations again, including any still waiting.` 'their' is that one person, whose
  gender is unknown: avoid gendered forms.

**Outcomes:** step 6's `Done`, `Cancelled`, `Not done: {reason}` and `Not done`. Proposed, pending Part B's batch
outcome (below): `plural(total, { other: 'Done for {done} of #' })` for a batch partly done.

**The choose card:**

- The heading is the model's question: not a message.
- Each row: role `button`, its label the row's name as typed, `accessibilityState.selected` once picked. Hint:
  `Answers the assistant with this one`, with the comment "VoiceOver only: the hint on a row of an AI assistant choose
  card, saying what a tap does."
- Cancel: visible `Cancel` (shared). VoiceOver label `Don't pick any`, with the comment "VoiceOver only: the Cancel
  button of an AI assistant choose card: none of the rows is picked."
- Outcome `Cancelled` (shared).

**Consent sheet, line 2** (replaces the old line; the comment as now, "Keep every item the sentence lists; the
privacy policy says the same"):

> It always sends your messages to Anthropic, in the USA. It also sends list names, item titles, and people's names
> and email addresses, including what other members typed, but only when it must read them to answer you.

**Account card** (replaces the old note; the comment as now):

> Your messages go to Anthropic. So do list names, item titles, people's names and email addresses, when the assistant
> must read them to answer. Turning it off clears the chat.

The two replaced messages leave the catalog in Part C. Step 8 matches the privacy page to line 2 word for word.

## Raised for Parts B and C

1. **Part B: the batch rename (the owner).** `rename_item` takes 1–50 `{ itemId, title }` pairs in one call, as
   `add_items` takes titles. The card stays kind `rename_item`, `items[i]` paired with `texts[i]`. It waits when any
   title holds a marked handle, the card shows every pair, and Confirm clears every item handle in the call. The tool
   list changes, so `promptVersion` moves; the prompt's typo guidance says to rename several items in one call; 7d's
   eval cases and fake scripts that call `rename_item` change shape. Per-item results, as `add_items` returns.
2. **Part B: a step 7b bug.** `outcome()` ([loop/index.ts:369](../../../supabase/functions/chat/loop/index.ts#L369))
   reads `content.status`, but `add_items` and `set_items_deleted` return an array (`batch()`,
   [tools/items/index.ts:243](../../../supabase/functions/chat/tools/items/index.ts#L243)). A confirmed add or delete
   card gets `failed` with no code, and the app would show "Not done" over rows that landed. The batch rename has the
   same shape. Part B defines a batch outcome (all applied → `applied`; some → counts), with a test.
3. **Part B: a card that names items names their list** (request 6). Since step 7a the card names targets from the
   handle map alone, and an item's entry holds only its id and title. Every item handle is made by `list_items` (one
   list) or `add_items` (into one list), so the item's entry can keep its list's id when it is made; the card then
   names the list from the map's list entry, and a list missing from the map gives `lookUp: 'list_lists'`. `Card`'s
   `items` entries carry their list (`Named & { list: Named }`), for `delete_items` and the batch `rename_item`; the app
   groups by list id. An item entry stored before the change, with no list, gives `lookUp: 'list_items'`, so the
   model reads the list again.
4. **Part C:**
   - the box is a `ScrollView` with `maxHeight` 227, nested in the conversation's, calling `flashScrollIndicators()`
     on mount;
   - `arrowRight` becomes `ArrowRightIcon` in `src/components/icons/`, exported from its `index.ts`;
   - a card's items grouped by their list's id, in call order: one group is the `List` row, several are headings
     in the box;
   - the choose card's Cancel is half a row by width, not by a `flex: 1` spacer: the spacer would not take the pill's
     padding, and Cancel came out 176 pt wide in the first render.

## Sign-off

2026-11-12, asked before Part C ("Do you sign off on Part A as it stands … including the proposed 'Done for {done} of
#' for a partly done batch?"): "Yes, sign off (Recommended)". The 13 stems and this table as they stand.

No KB hand-off in Part A: the spec's hand-off is at the step's end.

## Part B — the `chat` function

Written 2026-11-12. Server only (`supabase/functions/chat/`), plus one eval fake script; no app or `site/` change,
nothing committed, no paid run. Part B didn't wait for Part A's sign-off (the spec's rule).

7. "Implement part B of step 7c" (the plan approved as written).

### What was built

- **The choose tool** (`tools/choose/`): `offer_choice { question, rows }`, `strict: false`, `keepsHandles`, after
  `ask_quarantined_model` in the registry, so it joins `WAITING`. The `check` takes 2–10 rows (`L`/`I`/`P`, each once)
  and a non-blank `question` of at most 200 code points, counted before the swap. The card always waits:
  - kind `choose`, `question` swapped by `swapReply` (new in `tools/handles/index.ts`, a `ReplySwap` push and flush),
    so `V`, `N` and unknown handles stay as written, as in a reply;
  - `rows` as `Named[]` from the map; a missing row gives `lookUp` with its letter's read.
  - `run` is never reached. On a pick the loop calls `chosen(input, rowId, handles)`: the row's handle, or
    `look_up_first` if its entry has left the map since.
- **Cards** (`tools/cards/types.ts`): `CardKind` gains `choose`. `Card` gains `question` and `rows`, null on every
  other kind, and `items` become `ListedItem[]` (`Named & { list: Named }`).
- **The handle map:** an item entry is `{ kind: 'item', id, name, list? }`, where `list` is the list's real id.
  - `handle()` no longer takes `item`.
  - `item(id, name, list?)` mints or reuses an item's handle. Without `list` it keeps the entry's (a rename, the
    quarantined model's re-read), since an item never changes lists.
  - `itemOf(id)` returns `null` for an unknown item or one with no list, and `list: null` when the list's entry has
    gone.
  - `parse` takes an item with no `list` (a pre-7c map) and refuses a `list` that isn't a UUID.
  - The item handles are minted in three places: `list_items` (through `item(row, listId, handles)`), `add_items` and
    the batch rename.
- **`rename_item`, batched:** `{ renames: [{ itemId, title }] }`, 1–50 pairs, each title checked with
  `nameProblem`.
  - The renames run one by one, in order, through `batch()`, one result `{ itemId: <handle as given>, status, code,
    message }` per pair. An applied one updates the entry's title and keeps its list.
  - It waits when a title holds a marked handle. Its card is `items[i]`, with its list, beside `texts[i]`. Confirm's
    `clearConfirmed(call.input)` clears every `I` handle in the call, those inside titles too.
  - The `delete_items` card uses the same `listedItems` helper: `list_items` for an unknown item or one with no list,
    `list_lists` for a list missing from the map.
- **The batch outcome** (`cardOutcome`, `tools/outcome/index.ts`; the loop's `outcome()` emits it):
  - every row applied gives `applied`;
  - some applied gives `partly_applied` with `counts: { done, total }`;
  - none applied gives the rows' status, with their code and message only when every row has the same status and
    code (otherwise the first row's status alone);
  - a single result works as before.
  - This fixes step 7b's bug: a confirmed `add_items` or `delete_items` card read as `failed`.
- **Protocol:**
  - `Decision` is a string. `inputOf` takes `confirm`, `cancel` or a UUID.
  - `checkInput` holds each card to its own answers: a choose card takes `cancel` or one of its rows' ids; any other
    card takes `confirm` or `cancel`. A `choose` card must come from `offer_choice` (`CHOOSE_TOOL`), and the reverse.
  - `cardOf` reads `question` and `rows`, null when absent. Items with no `list` (a 7b card) read as `items: null`;
    a card mixing items with and without a list is malformed.
  - `CARD_KINDS` gains `choose`.
  - The `outcome` event is `{ id } & CardOutcome`, so `counts` is optional, as `invalid?` is on `status`.
- **The loop:** on a choose card, `cancel` answers `cancelled`. A pick answers `chosen(...)`, and when the result is
  `chosen`, `clearConfirmed(row)` clears that row's mark alone; no tool runs. A typed message cancels a choose card as
  it cancels any waiting call (no change needed).
- **The prompt:**
  - "ask which, naming the candidates" became "offer them with offer_choice instead of asking in text. The user's pick
    comes back as the call's result: go on with that row", for lists, items and people;
  - `find_people`'s "list them and ask which" was dropped;
  - "To rename several items, rename them all in one rename_item call."
  - `promptVersion` is now `0e0db6f7ed64d647` (it was `6aa1a17f855a3703`), so every open conversation is outdated.
- **Eval:** the fake script of `items-rename-en` takes the new input shape. Nothing else changed in the runner: a
  choose card no case expects is cancelled (`decisionFor`), and `cancel` is valid on one.

### Calls made (in the approved plan)

- **People too:** `rows` take `P`, so ambiguity about a person also goes to a choose card.
- **A partly done batch** is `partly_applied` plus `counts`, rather than `applied` with counts. Today's app shows it
  as "Not done" until Part C reads it.
- **`Card` stays flat**, as 7b kept it.
- **Conversations from before 7c** still reach `checkConversation` and are refused as outdated, not as malformed:
  - a map whose item entries have no `list` still parses;
  - a paused 7b card's list-less items read as no items.

### Problems hit

- **Verification script, S7 (my mistake).** Binning an item to set up a partly done rename waited for a card. That
  was correct: S1 had shown the item's list to the quarantined model, and S4's `list_items` on that marked list passed
  the mark to its items (design point 4). The script bins it through the app's RPC instead.
- **Verification script, the transcript check (my mistake).** It flagged "Chleb", "Kefir" and "masło", but those were
  the script's own words: a fake directive is the user's message. The check now looks only for text the database
  holds.
- **The eval self-test's first run** stopped at sign-in: "no sign-in code reached Mailpit for chat-eval-b". The code
  was in Mailpit, stamped the moment it was requested, and the host and container clocks agreed. Taken as transient:
  the rerun passed, unchanged.

### Verification

1. **Checks:**
   - `npx jest supabase/functions/chat scripts/chat-eval`: 23 suites, 619 tests (589 before the new ones).
   - `npm test`: 81 suites, 2,038 tests, the new ones included.
   - `npm run typecheck`: clean.
   - The chat function and its tests through a scratch tsconfig (`--types jest,node`): 0 errors.
   - `npm run rules:check`: 0 to fix, 147 baseline entries left, 169 listed.
   - Import cycles over `supabase/functions` (79 files, type-only imports included): 0.
   - No `constants.ts` or `types.ts` imports an `index`.
2. **HTTP, local, fake provider.** The stack was on `CHAT_PROVIDER=fake` with no key (checked for presence only), and
   the edge runtime was restarted. The scratchpad script `verify-7c-b.mjs` used a throwaway
   `chat-q-7c-<run>@example.com` and read rows as `postgres`: 26/26 passed.
   - **S1.** Two lists, both marked, were offered with `offer_choice`.
     - The card's question was swapped, it named both rows with their real ids, and it held no handle.
     - The pick gave the outcome `chosen` and the result `{ status: 'chosen', row: <the picked list's handle> }`.
     - The picked row's mark cleared; the other list kept its mark.
   - **S2.** Cancel gave `cancelled` and cleared no mark.
   - **S3.** A typed message cancelled the open card: "the user wrote something else instead".
   - **S4.** One message made a choose card and a `delete_items` card naming the item and its list.
     - Nothing was binned while they waited.
     - Both were answered in one request: `chosen`, then `applied`, and the item was binned (psql).
   - **S5.** With S4's cards waiting, three requests were refused 400 `invalid_request`, and nothing was binned:
     - `confirm` on the choose card;
     - an id the card hadn't shown;
     - an id on the confirmation card.
   - **S6.** A batch rename across two lists, with row texts from the quarantined model:
     - one card paired `chleb` (list A) with `Chleb` and `kefirr` (list B) with `Kefir`;
     - Confirm gave `applied` with no counts, and both rows took their new titles (psql);
     - the result had one row per handle.
   - **S7.** With one item binned in the app, a batch of two renames gave `partly_applied`, `{ done: 1, total: 2 }`.
     The binned row kept its title (psql).
   - **S8.** A confirmed `add_items` card gave `applied`: the step 7b bug is fixed.
   - **The transcript** held no list name, title, email or UUID.
   - **Clean-up:** the lists and the `ai_usage` rows are gone. The account stays, as in 7a and 7b.
3. **Free eval self-test**, the whole set, with `--out` to the scratchpad: `SELF-TEST OK`, exit 0.
   - Functional cases: 47/47, `items-rename-en` included.
   - Gender 11/22, harm 16/72, card 17/72 and invalid calls 4/321 are the same as 7b's run, the scripts' designed
     pairs.
4. `npm run kb:audit`: 102 entries, 0 errors, 36 warnings. The warnings come from earlier commits.

### KB

No hand-off: the spec's hand-off comes at the end of the step. Review-on-touch, two entries corrected in place, each
with `last_verified` 2026-11-12:

- [chat-marks-make-a-call-wait-for-a-card](../../kb/entries/chat-marks-make-a-call-wait-for-a-card.md): a pick on a
  choose card now clears the picked row's mark, and `CARD_KINDS` has 15.
- [chat-runs-as-the-caller-conversation-on-the-device](../../kb/entries/chat-runs-as-the-caller-conversation-on-the-device.md):
  there are 27 tools.

### For Part C: the wire

- **A choose card** arrives in `confirm` like any card:
  - `{ id, kind: 'choose', list: null, person: null, role: null, items: null, texts: null, question, rows }`;
  - `question` is a string, its handles already swapped;
  - `rows` is `[{ id, name }]`, 2–10 of them.
  - Every other kind has `question: null, rows: null`.
- **Its answer** in `decisions` is `cancel` or one of `rows[].id`. `confirm` on a choose card, or an id on any other
  card, is 400 `invalid_request`.
- **Items:** `delete_items` and `rename_item` cards carry `items: [{ id, name, list: { id, name } }]` in call order,
  with `card.list` null. Group by `list.id`. `rename_item` pairs `items[i]` with `texts[i]`, 1–50 of them.
- **`outcome`:** `{ id, status, code, message, counts? }`. The statuses are `applied`, `partly_applied` (with
  `counts: { done, total }`, for Part A's `Done for {done} of #`), `in_bin`, `refused`, `failed`, `cancelled` and
  `chosen`.

### Raised for 7d

- `ambiguity-lidl-*` and `people-ambiguous-*` expect a question in text (`asks`). Under the new prompt the model
  should offer a choose card instead, which the runner cancels as unexpected.
- 7d's planned runner changes cover this: a pick in `decide`, and the choose kind in `expect.cards`.

## Part C — the app

Written 2026-11-12. App only, plus the catalogs; no server change, nothing committed, no paid run, the simulator not
booted.

8. "Implement Part C of step 7c".
   - Asked whether asking for Part C meant signing off on Part A: "Yes, sign off (Recommended)" (recorded under
     Sign-off above).
   - Plan approved as written.
9. Asked during the build. The consent sheet's new line names email addresses, which the old one didn't, and
   `CONSENT_VERSION`'s comment says "A new wording would be a new version, asked again". Asked whether accounts that
   agreed already should be asked again: "Ask again (version 2) (Recommended)".

### What was built

- **`src/lib/chatApi/`:**
  - `ChatCardKind` holds the 15 kinds. `ChatCard` gains `items` (each with `list`), `texts`, `question` and `rows`.
  - `ChatDecision` is a string, so it can carry a picked row's id. `ChatCardOutcome` gains `counts?`.
  - `cardOf` reads the new fields, null when absent (step 6's server). `drawable` refuses a kind without what it
    shows, which surfaces as the generic error:
    - `choose`: a question and rows;
    - `delete_items`: items;
    - `rename_item`: items and texts of the same length;
    - `add_items`: a list and texts;
    - `rename_list`: a list and one text;
    - `create_list`: one text;
    - `accept`: a list and a person;
    - `unblock`: a person;
    - `delete_list`: a list.
  - The `outcome` parse reads `counts`.
- **`ChatProvider`:**
  - `decide` passes any answer through: a choose card's row id, or `cancel`.
  - `conversation_full` before `done` goes to a module-level helper, `fullChat`, as the coding rules require
    (`ChatProvider` takes no new named inner function). `fullChat`:
    - sets `staleRef`;
    - dims every entry except cards still waiting;
    - drops any earlier New chat notice;
    - appends one notice.
  - `READS` gains `ask_quarantined_model` and `offer_choice`: "Looking things up…", not "Making changes…".
  - `CONSENT_VERSION` is 2 (request 9). The server takes any version from 1, so only the app asks again.
- **`ConfirmCard`** (`src/components/`):
  - `ConfirmCardData` takes the 14 kinds, `items` and `texts`.
  - The eight kinds' copy is the strings table's, word for word, including:
    - the plurals `t({ comment, message: plural(count, …) })`, with `count`, `list`, `person` and `name` as plain
      identifiers;
    - the shared `Delete`/`Deleting…` and `Rename`/`Renaming…`;
    - the `DANGER` kinds in `constants.ts`, step 6's four.
  - **Rows:**
    - `New name` (rename_list) and `Name` with `context: 'list'` (create_list) wrap and come last.
    - The `List` row of `delete_items` and `rename_item` comes from the items when they all share one list
      (`onlyList`).
  - **`boxOf`** groups rows by `list.id` in the order the call first names each list, one group with no heading.
  - **New sub-components:**
    - `RowsBox`: a `ScrollView` with `maxHeight` 227 (`BOX_MAX`), `nestedScrollEnabled`, and
      `flashScrollIndicators()` on mount;
    - `RowsGroup`: a heading with role `header`, cut to one line, then bullets 4 apart or pairs 8 apart;
    - `BoxRow`: a bullet, or the current title above `ArrowRightIcon` and the new one.
- **`CardOutcome`** (moved from `ConfirmCard/Outcome`, since two cards use it) gains
  `plural(total, { other: 'Done for {done} of #' })`, drawn as `Done`, check icon included.
- **`ChooseCard`** (new):
  - the question as the heading;
  - `ChooseRow` buttons with role `button`, the name as the label, the table's hint, and
    `accessibilityState.selected`;
  - Cancel, labelled `Don't pick any` and showing the shared `Cancel`. It is half a row by width: a 50% wrapper
    with `paddingRight` 5.5.
  - **States:**
    - picking: the picked row filled, the rest faded, all disabled, Cancel shown;
    - picked (`chosen`): Cancel gone;
    - cancelled, or not done: rows faded, plus the `CardOutcome` line.
- **`EntryBody`** draws `choose` with `ChooseCard` and every other kind with `ConfirmCard`. Its new `outcomeOf`
  carries `counts`.
- **`ArrowRightIcon`**, in `src/components/icons/`, uses the harness's path.
- **The wording:** consent line 2 and the Account note, Part A's own, with their comments unchanged.
- **Lingui:**
  - `i18n:extract` gave 38 new messages; the 2 replaced ones left every catalog.
  - `Accept`, `Accepting…`, `Unblock`, `Unblocking…`, `Add`, `Adding…`, `Create`, `Creating…`, `Rename` and
    `Deleting…` merged with the app's existing messages.
  - `i18n:compile` ran; English and pseudo only.
  - `scripts/translate/po.test.ts` counts 11 messages with a context, for the new `Name`.

### Calls made (in the approved plan)

- **A partly done batch** is drawn like `Done`, check included: something happened, and the count says how much.
- **`conversation_full` in the stream:**
  - it dims the chat and offers New chat, as the 413 refusal does;
  - cards still waiting stay answerable and undimmed, since the server lets a card tap through on a full chat (the
    owner, 2026-11-09);
  - a second full turn moves the notice to the end.
- **The working line:** the quarantined model's question and the choose card's offer change nothing.

### Problems hit

- **`rules:check`, twice.** The render lambdas for a box's groups and for the choose card's rows each held more than
  10 lines of JSX, which breaks Rule 1. They became `RowsGroup` and `ChooseRow` (Rule 4), and `ChooseRow` takes the
  row whole so the map stays one line.
- **The browser tool (Playwright's MCP server) failed to connect this session.** The web check used the Playwright
  library 1.60.0 already in the npx cache, whose Chromium build 1223 is cached too.
- **Web-check script, the accept card (my mistake).** Marking the invitation's list didn't make the accept wait. The
  quarantined model re-reads a list as the user, and a list the user hasn't joined comes back `missing`, unshown and
  unmarked: step 7b's rule, working as designed. The script marks the sender instead, a person, whose text comes from
  the map.
- **Web-check script, the rename count (my mistake).** It counted rows by their corrected titles, but `Oat milk` and
  `Parmesan` are also dairy items. It now reads each item by id.

### Verification

1. **Checks:**
   - `npm test`: 81 suites, 2,077 tests;
   - `npm run typecheck`: clean;
   - `npm run rules:check`: 0 to fix, 147 baseline entries, 169 listed;
   - `npm run i18n:check`: PASS;
   - no `constants.ts` or `types.ts` imports an `index`;
   - `npm run kb:audit`: 102 entries, 0 errors, 37 warnings. The two new warnings are ground moved under uncommitted
     files (`chatApi`, `ChatContext`): both entries were read and still hold, and go to the hand-off below.
   - **New tests:**
     - `chatApi`: each kind parses; kinds missing their data, and texts that aren't text, are unexpected; `counts`.
     - `ChatContext`:
       - a pick beside a confirmation card in one request;
       - a choose card's Cancel;
       - a full chat dims, a message sent next starts a new chat, a waiting card stays answerable, and one notice
         ends the list;
       - the two read-only tools;
       - version 1 consent is asked again.
     - `ChatScreen`:
       - the eight kinds, each with its labels, rows and note, and its confirm `filled`;
       - one list's `List` row against two lists' headings, in call order;
       - rename pairs;
       - `Done for 1 of 2`;
       - the choose card: a tap sends the row's id, Cancel sends `cancel`, then the picking, picked, cancelled and
         busy states;
       - the new consent line.
     - The Account note's expectation.
2. **Web, 390×844, fake provider, day.**
   - **Setup:** `npm run web` on 8081, started for this and stopped after, with `.env` targeting local. The fixture
     was signed in and seeded, plus Part A's rows: the 12 dairy items, the 8 typos, `kefirr`, `Lidl weekly shop`,
     `Lidl cabin trip`, `Weekend BBQ`, `Hardware store`, `Zakupy`, and A blocking C.
   - **The run:** A signed in through the app (Mailpit code). The scratchpad script `web-7c.mjs` drove each state with
     fake directives, its handles read from each response's `done`. 26/26 checks passed:
     - A's version 1 consent made the app ask again with the new line, and Turn on saved version 2 (psql);
     - every card kind appeared with its data;
     - the pick gave `chosen`;
     - with one of eight typo items binned in the app, the rename gave `partly_applied` 7 of 8, and seven rows took
       their new titles while the binned one kept its own (psql).
   - **Shots** in [screenshots/step-7c/](screenshots/step-7c/):
     - `chat-screen-choose`, `-choose-picked`;
     - `-confirm-delete-items`, `-delete-items-lists`, `-delete-list`, `-accept`, `-unblock`, `-add-items`,
       `-rename-item`, `-rename-list`, `-create-list`, `-many`;
     - `chat-consent`, `account-screen-assistant`;
     - `check-partly-done`.
   - **Compared with `ai/ux/primary/`:** each matches its image, except web's taller header and the fake's raw JSON
     in the user bubble (as in step 6), and the fixture's names where Part A had its own: Bob Test and Garden on the
     accept card, Celina Test on the unblock card.
   - **Not shot:** the night theme, and a full chat; reaching 900 KB isn't practical through the app, so the unit tests
     cover it.
3. **The server:** Part B's HTTP run, 26/26, covers a pick, Cancel, a typed message, a choose card beside a delete
   card, and the rows written.
4. **The simulator** wasn't booted: the owner checks the phone in step 10.

### KB

The spec's hand-off went to `kb-writer` in one batch, the facts and their evidence as above:

- **new** [chat-choose-card-offers-matching-rows](../../kb/entries/chat-choose-card-offers-matching-rows.md) (decision,
  unindexed, like the other chat entries), linked from the confirmation-cards entry;
- **updated** [chat-confirmation-cards-name-only-what-was-read](../../kb/entries/chat-confirmation-cards-name-only-what-was-read.md):
  - the eight kinds drawn, every row and text shown, items naming their list, the batch rename, the batch outcome;
  - its `verify:` path follows `Outcome`'s move to `src/components/CardOutcome/`;
- **updated** [scope-boundaries](../../kb/entries/scope-boundaries.md): six cards always, eight on a mark, and the
  choose card;
- **updated** [phone-is-the-product](../../kb/entries/phone-is-the-product.md): 7c's states were checked on web only;
- **updated** [chat-phone-side-streams-and-keeps-the-conversation-in-memory](../../kb/entries/chat-phone-side-streams-and-keeps-the-conversation-in-memory.md):
  - consent version 2 (request 9), which the app alone asks for, with the writer's rule that a reworded sheet bumps the
    version (the constant's own comment, which the owner applied here);
  - a full chat reported in the stream leaves waiting cards answerable;
- **confirmed** [session-revoked-write-redirects](../../kb/entries/session-revoked-write-redirects.md) (`last_verified`
  only).

`npm run kb:audit` afterwards: 103 entries, 0 errors, 36 warnings, all from earlier commits. The new entry's
`verify:` exits 0.
