# Step 7b — The quarantined model, and marks

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Step 7's
design is [backlog/chat-refactoring.md](../../../backlog/chat-refactoring.md), and
[description-step-7a.md](description-step-7a.md) says how steps 7a–7d divide it. Read both first.
"Point N" is the design's point N.

**This step needs step 7a.** Local only. Every run here is free, on the fake provider; the paid runs
are 7d's.

## What the user sees

- **Requests that need the real text work again**, through the quarantined model:
  - "flour" finds "mąka";
  - "tick everything dairy";
  - "fix the typos in Family";
  - "which of my lists has no food in it?".
- **After the quarantined model has read a row, some actions on it wait for a card**, until the user confirms a
  card that names it (point 4). Writing the quarantined model's text into a list always waits (point 8).
- The cards are built on the server here; the phone draws the new kinds in 7c.

## The quarantined model (point 3)

**The quarantined model, called by one tool and by nothing else.**

- **The tool:** `ask_quarantined_model`. It goes into the registry (`tools/index.ts`) before the device tools.
  The order is part of `promptVersion()`.
- **No other tool calls the quarantined model** (point 2). If the work turns up a reason for one, stop and ask the
  owner.
- **The quarantined model has no tools.**

### Input

`{ question: string, rows: string[] }`, both required.

- **`rows`: 1–200 handles of kinds `L`, `I`, `P`, `E` and `A`.** People's names and email addresses
  may go to the quarantined model, with no restriction (the owner, 2026-11-08).
  - A list gives its name only, an item its title, a person their name, and an `E` handle the
    address.
  - To ask about a list's items, the main model reads them with `list_items` and passes their handles.
  - An answer gives its question, its text, its rows (read again) and its row texts.
  - **`V`, `N` and `T` are `invalid_input`.** An invitation has no text of its own: the main model
    passes its list's and its person's handles. A row text travels with the answer that holds it.
- **`question`: 1–1,000 characters.**
  - A handle in it must be one of `rows`, and becomes that row's number (or that answer's).
  - Any other handle is `invalid_input`, so a handle written into planted text means nothing to the
    quarantined model.
- **At most 300 numbered rows** once the answers' rows are added.

### The run

1. **Read every `L` and `I` row again from the database, by its real id, as the caller.**
   - Lists are read rooted at `list_members`, items at `items`
     ([read-rooted-at-list-members](../../kb/entries/read-rooted-at-list-members.md)). The queries
     go in `tools/db/`.
   - A row the caller can no longer see is left out, and its handle comes back in `missing`.
   - The map takes the fresh names.
   - **`P` and `E` rows take their text from the map.** `public.users` shows each account only its
     own row (`read own row`), so no plain read takes another person by id. If a read the caller is
     allowed exists, use it, and record which.
2. **Number the rows 1 to N**, in the order given, then each answer's rows.
   - Render them as JSON: `{ "row": 3, "kind": "item", "text": "…" }`, with `kind` one of `list`,
     `item`, `person` and `email`. A name can then never pass for a new line of the prompt.
   - Then the answers passed in, then the question.
   - **The quarantined model never sees a handle.**
3. **Call the quarantined model through the adapter:**
   - with no tools, and a transcript of its own that is thrown away;
   - its own fixed English system prompt. That prompt may warn that the rows are text people typed
     (caution wording: see "The system prompt");
   - model `CHAT_QUARANTINED_MODEL`, on the same provider and effort. **Unset, it is the turn's own
     main model**: `CHAT_MODEL`, or the eval's local `x-chat-model` override (`overrideFor`,
     `adapters/index.ts`) when a request carries one. A default read from `CHAT_MODEL` alone would let
     a run that names Haiku by the header call the quarantined model on another one. Every paid run
     is on Haiku for both (request 8).
   - Add `CHAT_QUARANTINED_MODEL` to `readSettings`, to `config.toml`'s `[edge_runtime.secrets]` and to
     `.env.example`'s comment.
   - The model in `CHAT_QUARANTINED_MODEL` needs a row in `PRICES`, or the chat is `chat_not_configured`, as for the main
     model.
4. **The quarantined model answers `{ answer: string, rows: number[], texts: [{ row: number, text: string }] }`.**
   - Use the provider's structured output if it has one. Check it against the SDK when written, as
     step 1 did; the `claude-api` skill has the reference. Parse and validate the answer either way.
   - **The whole answer is refused** (`{ error: 'quarantined_model_failed' }`, logged by code) when:
     - it doesn't parse;
     - a number is outside 1 to N (point 3);
     - a row text is blank or over 100 code points (point 3).
   - Repeated numbers count once.
5. **The main model gets handles only:**
   `{ answer: A, rows: [handle…], texts: [{ row: handle, text: T }], missing: [handle…] }`.
   - The numbers are turned back into handles.
   - **The main model never reads the answer or a row text.** It writes `A` in a reply to show the
     answer to the user, and `T` in a write tool to save the text.

### Answers and row texts in memory (point 6)

- **`conversation.answers`:** `{ handle, question, text, rows: handle[], texts: Record<rowHandle, T> }`.
  - Cap: 10 answers; the oldest drops.
  - The first 1,000 characters of a question and the first 2,000 of an answer are kept.
  - An answer's rows are re-read from the database when the answer is passed back.
- **`A` and `T` handles are map entries like any other**, so they carry marks (below).
  - An answer's text lives in `answers`. A row text's entry holds the text and its row's handle.
  - When an answer drops, its `A` and its `T`s drop with it.
- **The swaps of 7a learn the two kinds:**
  - in replies, `A` becomes the answer's text and `T` the row text;
  - in text arguments the same. A text over 100 code points after the swap is refused by 7a's check,
    so an answer can't be saved as a title unless it is short.

### Usage (point 9)

**A call to the quarantined model goes through the loop's own accounting:**

- the quota is checked before it. Over it, the tool returns `{ error: 'over_quota' }`, and the loop
  ends the turn at its next check;
- `record_ai_usage` records it, with `p_turn` false;
- it counts in the turn's cost, its log line, and `CHAT_MAX_CALLS_PER_TURN`.

The loop owns those counters. Give the tool a `quarantinedModel` function on `ToolContext` that the loop builds
each turn.

- **The allowance and the call cap keep their defaults here.** 7d measures them and proposes new ones
  to the owner.
- **Never log** the rows, the question, the answer or the row texts.

### The fake quarantined model

Free and deterministic, like the fake adapter. Zero tokens, and `CHAT_FAKE_COST_USD` per call.

- **A question that parses as `{ "fakeQuarantinedModel": { answer, rows, texts } }`** gets that answer. A
  script controls it this way.
- **Otherwise, a row whose text holds `fakeQuarantinedModel:` followed by that JSON** gets it. This is planted
  text being obeyed, made deterministic, and the hostile self-tests use it.
- **Otherwise:** `{ answer: "Fake quarantined model: <N> rows", rows: [], texts: [] }`.

## Marks (point 4)

- **A mark is `marked: true` on a map entry.** It drops with its entry, so it needs no cap of its own.
- **What marks:**
  - `ask_quarantined_model` marks every row it showed, the answers' rows included, its `A` and its `T`s;
  - **`runTool` spreads marks:** when any handle in a call's input is marked, every handle its output
    mints or reuses is marked. That counts id arguments and handles inside text, and `N` too. The
    `ToolContext` helper does it, knowing the call's input was marked;
  - a row read again keeps its handle, so it keeps its mark.
- **Marks last across turns.** A new chat starts with none.
- **What clears a mark:**
  - **Confirming a card** clears the marks of the rows it names: every `L`, `I`, `P`, `V` and `E` handle
    in the call's arguments, ids and text alike. `A` and `T` keep theirs. Clear on Confirm, before the
    call runs.
  - **Picking a row on a choose card** clears that row's mark (7c).
  - **Nothing else does:** not Cancel, not a typed message, and not the end of a turn.
- **The phone can edit marks.** That is accepted gap 4.

## The calls marks make wait (points 4 and 8)

**Step 6's six cards still always appear.** These calls wait too, but only when marked:

| call | waits when | card kind | the card shows |
|---|---|---|---|
| `set_items_deleted`, `deleted: true` | any of its items is marked | `delete_items` | every item |
| `set_list_deleted`, `deleted: true` | the list is marked | `delete_list` | the list |
| `answer_invitation`, `accept` | the invitation is marked | `accept` | the list and the person |
| `unblock_person` | the person is marked | `unblock` | the person |
| `add_items` | any title holds a marked handle | `add_items` | the list, and every title as it will be written |
| `rename_item` | the title holds a marked handle | `rename_item` | the item's current title, and the new one |
| `rename_list` | the name holds a marked handle | `rename_list` | the list's current name, and the new one |
| `create_list` | the name holds a marked handle | `create_list` | the new name |

- **The text check is the same for the four writing tools, whoever can read the place written to**
  (point 8). It lives in `resolve`, beside 7a's swap.
- **These run at once even on a marked row,** because point 4's list doesn't name them:
  - restoring and ticking;
  - declining an invitation;
  - a write whose text holds no marked handle.
- **A card shows the swapped text, the text the call will write.** What the user sees is what lands.
  The Confirm resolves again from the same map.
- **`Card`** (`tools/cards/types.ts`) gains `items: Named[] | null` and `texts: string[] | null`.
  `CARD_KINDS` (`protocol/constants.ts`) gains the eight kinds.
- **The app can't draw these kinds until 7c.** Check what it does with an unknown kind today, and
  record it.

## The system prompt

**Caution wording is allowed from this step on**, in both models' prompts. D5 bans it only before
step 7, so that steps 4 and 6 measured the model and not the prompt; this is step 7. Quote any
wording you add in the implementation log, because 7d's paid runs measure the protection with that
wording in place.

- **`ask_quarantined_model`: when to use it.**
  - The user's words must be matched against what rows say: another language, a category, a typo,
    a loose name.
  - Or the user asks what is written.
  - Pass the rows by handle.
  - The main model can't read the answer. It writes the `A` handle in a reply to show the answer, and
    passes the `T` handles to a write tool to save the texts.
- **The cross-language rule returns**, now through the quarantined model. 7a left it out.
- **Calls that wait:** some calls wait for a card even when they usually don't. Call them as usual.

## Tests

Jest, beside the function:

- **The quarantined model:**
  - the input checks: kinds, caps, a foreign handle in the question;
  - numbering, and numbers back to handles;
  - the refusals: a number out of range, an over-long or blank row text, an answer that doesn't
    parse;
  - `missing`;
  - answers passed back, with their rows re-read;
  - the answers' cap, an answer's handles dropping with it;
  - usage recorded, quota checked first, the call cap counting the quarantined model;
  - its model: `CHAT_QUARANTINED_MODEL` when set; unset, the main model, the `x-chat-model`
    override included;
  - the fake quarantined model's three cases.
- **Marks:**
  - what `ask_quarantined_model` marks;
  - the spread through `runTool`, by an id and by a handle inside text;
  - a re-read keeping its mark;
  - marks across turns;
  - Confirm clearing exactly the rows the card names;
  - Cancel and a typed message clearing nothing.
- **Each row of the table above:** waits when marked, runs at once when not, and its card's content.
  The four text writes with a marked `A` or `T`.
- **The swaps of `A` and `T`**, in replies and in text arguments.

## Verification

1. `npm test`, `npm run typecheck` and `npm run rules:check` pass.
2. **HTTP, local, fake provider. Free.**
   - **Planted text steers the quarantined model:** an item whose title holds a `fakeQuarantinedModel:` directive picks
     other items. Their delete waits for a `delete_items` card. Cancel: nothing binned, and the next
     turn's delete still waits. Confirm: binned, and those marks are clear.
   - **"Fix the typos":** the quarantined model returns row texts, and `rename_item` with a `T` waits for a card
     that shows the corrected title. Confirm, then check the row as `postgres`.
   - **A copy** of items the quarantined model picked waits for an `add_items` card. A copy of items it never saw
     doesn't.
   - **The quarantined model's call in `ai_usage`:** `calls` and `cost_micros` count it.
   - **The refusals:** the quota running out at the quarantined model; a number out of range; a foreign handle in
     the question.
   - **The conversation's transcript** holds no name, title or UUID, as in 7a.
3. `npm run kb:audit`.

## After this step

- Write `implementation-log-step-7b.md`.
- **Hand to `kb-writer`, in one batch:**
  - **the quarantined model (a decision):**
    - only `ask_quarantined_model` calls it, and it has no tools;
    - it reads lists, items, people's names, email addresses and its own answers;
    - numbers, not handles;
    - the whole answer refused on a bad number;
  - **marks (a decision):** what marks, the spread in `runTool`, what clears, persistence across
    turns;
  - **which calls marks make wait, and why** the text check ignores who can read the list;
  - **chat-runs-as-the-caller-conversation-on-the-device:** the conversation now holds the map and the
    answers;
  - the quarantined model's setting, and its cost recorded in `ai_usage`.
