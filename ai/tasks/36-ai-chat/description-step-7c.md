# Step 7c — Choose cards, the new cards on the phone, and the consent wording

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Step 7's
design is [backlog/chat-refactoring.md](../../../backlog/chat-refactoring.md), and
[description-step-7a.md](description-step-7a.md) says how steps 7a–7d divide it. Read both first,
and [description-step-6.md](description-step-6.md) for the cards this extends. "Point N" is the
design's point N.

**This step needs step 7b. Part A may start once 7a lands**, since the card shapes are given in 7b's
description. Local only.

## What the user sees

- **A choose card.** When the user's words match more than one row ("which Lidl?"), the chat offers
  the candidates on a card. A tap picks one, and Cancel picks none (point 11).
- **7b's eight new confirmation cards:** deleting items or a list, accepting an invitation, unblocking,
  and the four text writes. Each shows what it will do, every row and every text.
- **A chat that grows too big** offers New chat at the end of the turn that filled it (7a's size
  check), rather than after the next send.
- **The consent sheet and the Account card** say what the assistant sends now.

The step has three parts. **Part A ends with the owner's sign-off. Part C waits for it; part B
doesn't.**

## Part A — Mockups

Extend step 6's chat harness. Same rules: render, never hand-edit; day and night; 390×844; overwrite
nothing.

| file stem | state |
|---|---|
| `chat-screen-choose` | "Which Lidl?" with two rows, waiting, and Cancel |
| `chat-screen-choose-picked` | the same card after a pick, with the reply under it |
| `chat-screen-confirm-delete-items` | `delete_items`, 12 items |
| `chat-screen-confirm-delete-list` | `delete_list` |
| `chat-screen-confirm-accept` | `accept`: list and person |
| `chat-screen-confirm-unblock` | `unblock` |
| `chat-screen-confirm-add-items` | `add_items`: a list and 12 titles |
| `chat-screen-confirm-rename-item` | `rename_item`: the current title and the new one |
| `chat-screen-confirm-rename-list` | `rename_list` |
| `chat-screen-confirm-create-list` | `create_list` |
| `chat-screen-confirm-many` | eight `rename_item` cards from one message ("fix the typos") |
| `chat-consent-sheet` | the consent sheet's new wording |
| `account-screen-assistant` | the Account card's new wording |

**Settle, and record in the log:**

- **A card shows every row and every text it will write.** Nothing hides behind "and 9 more": the
  card is the user's check on the model, and the text it shows may have been planted. Settle how a
  long card (200 items, 50 titles) scrolls.
- **Many cards from one message** (eight renames): answered one by one, as in step 6, or with a
  Confirm all and Cancel all for the message's cards. The owner's call.
- **The tone of each new kind.** Step 6 gave the danger variant to the actions the UI confirms first.
  The UI bins lists and items without asking, since a bin restores.
- **A choose card's rows show only names** (point 11). Two rows with the same name look alike: that
  is accepted gap 3, the owner's choice.
- **The consent sheet's second line and the Account card's line**, in the new design's terms. The
  assistant sends:
  - your messages, always;
  - list names, item titles, people's names and email addresses, including what other members
    typed, only when it must read them to answer.
  Step 8 matches the privacy page to this word for word.
- **Every string and a11y label**, by the Lingui comment rules
  ([lingui-message-conventions](../../kb/entries/lingui-message-conventions.md)):
  - names as typed, never inflected;
  - gender unknown;
  - "Fits about N characters" for each button.
- **The owner's sign-off.**

## Part B — `chat`: the choose tool (point 11)

- **The tool:** `offer_choice`, with `{ question: string, rows: string[] }`.
  - `question`: 1–200 characters. Its handles are swapped as in a reply (7a).
  - `rows`: 2–10 handles of kinds `L`, `I` and `P`.
  - It joins `WAITING` (`tools/index.ts`), the tools whose calls can wait.
- **The card:** kind `choose`, `{ question, rows: Named[] }`. Each row is a real id and its name from
  the map. Handles stay on the server.
- **The answer** (`Decision` in `protocol/types.ts`) is one of the card's rows' real ids, or `cancel`.
  It is never `confirm`.
  - `checkInput` (`protocol/index.ts`) accepts an id only if that card showed it.
  - `confirm` on a choose card is `invalid_request`, and so is an id on a confirmation card.
- **The loop:**
  - **a pick** turns the id back into its handle. The result is `{ status: 'chosen', row: <handle> }`,
    and that row's mark clears (point 4);
  - **Cancel** gives `cancelled`, and no mark clears;
  - **a typed message** cancels every open choose card, as it cancels confirmation cards. Their calls
    are answered `cancelled`.
  - A choose card can wait beside confirmation cards of the same model message, in `pending`.
  - Its `outcome` event carries `chosen`.
- **The system prompt:** when the user's words match more than one row, offer them with
  `offer_choice` instead of asking in text. The pick comes back as the call's result. This replaces
  step 1's "ask which, naming the candidates".
- **Tests:**
  - the card's rows from the map;
  - a pick: its handle, its mark cleared;
  - Cancel;
  - a typed message cancelling it;
  - beside a confirmation card in one message;
  - every `invalid_request` above.

## Part C — The app

Build to part A's images and strings.

- **`src/lib/chatApi/types.ts`:** `ChatCard` gains the nine kinds, with `items`, `texts`, and a
  choose card's question and rows. A decision can be a picked row's id.
- **`ChatProvider` (`src/state/ChatContext/`):**
  - `decide` takes a pick;
  - a choose card's Cancel;
  - the request goes once every card of the event has its answer, as in step 6.
- **`ChatScreen`:**
  - every kind from part A;
  - a choose card's rows as buttons, disabled while its answer is in flight, with the picked row shown
    after.
- **`conversation_full` inside the stream** (an `error` event, then `done`): dim the chat and offer
  New chat, as the 413 refusal does today.
- **The consent sheet and the Account card:** part A's wording.
- **Lingui:** extract and compile, English and pseudo only; step 9 translates. Messages the new
  wording replaces leave the catalog.
- **Tests:**
  - each kind renders its rows and texts from the card's data;
  - a pick sends the row's id;
  - Cancel on a choose card;
  - a choose card and a confirmation card from one message, both answered before the request goes;
  - `conversation_full` mid-stream;
  - the new wording.

## Verification

1. `npm test`, `npm run typecheck` and `npm run rules:check` pass.
2. **HTTP, local, fake provider. Free.** A choose card picked, cancelled, and cancelled by a typed
   message. A choose card beside a confirmation card. Rows checked as `postgres` where a write
   followed.
3. **Web at 390×844, fake provider. Free.** Every part A state. Screenshots of those states only, in
   `screenshots/step-7c/`. Ask before booting the simulator: the owner checks the phone in step 10.
4. `npm run kb:audit`.

## After this step

- Write `implementation-log-step-7c.md`, with the strings table and the owner's sign-off.
- **Hand to `kb-writer`, in one batch:**
  - **choose cards (a decision):** names only; a pick clears the mark; Cancel and a typed message
    cancel;
  - **chat-confirmation-cards-name-only-what-was-read:** the new kinds, and that a card shows every
    text it writes;
  - **scope-boundaries:** the chat's cards now, the six always and the eight when marked;
  - **phone-is-the-product:** 7c's states were checked on web only.
