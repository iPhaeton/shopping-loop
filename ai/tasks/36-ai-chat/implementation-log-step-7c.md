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

Pending: asked for with the images and this table.

No KB hand-off in Part A: the spec's hand-off is at the step's end.
