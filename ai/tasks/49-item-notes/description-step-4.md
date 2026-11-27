# Step 4 — The assistant reads, finds and writes notes

The user's requests and D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. This step needs step 1's migration in local. It touches the app only for a new confirmation
card. The assistant exists on local and staging only, never production
([scope-boundaries](../../kb/entries/scope-boundaries.md), task 36).

## The rule this step must keep

**A name or title a user typed never reaches the main model, and a note is typed text**
([chat-model-sees-handles-never-text-or-ids](../../kb/entries/chat-model-sees-handles-never-text-or-ids.md)).
A note may come from any member of a list, and so may hold planted instructions. So the main model
gets a **handle** for each note, never its text:

- it writes the handle in a reply to show the note (`ReplySwap` puts the text in);
- it passes the handle to a write tool to copy the note;
- it finds items by a word in their notes with a database search that returns item handles only
  (D11);
- it asks the quarantined model about what notes mean
  ([chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md)).

D6: notes come only on demand, so no other tool's result grows by a note's text.

## What to build — `supabase/functions/chat/`

- **`list_items`** ([tools/items/index.ts](../../../supabase/functions/chat/tools/items/index.ts)):
  - each item gains `hasNote: true` **only when it has one**. The key is left out otherwise, so a
    100-item page without notes costs no tokens.
  - The description says what `hasNote` means and which tool reads the note.
  - `ITEM_COLUMNS` in `tools/db/constants.ts` gains `note`. The text stays in the function, and
    `item()` in `tools/tool/index.ts` drops it.
  - `query` keeps matching titles only, though the app's search matches notes too (D8). Finding
    items by a word in their notes is the search tool's job, below.
- **A read tool**, for example `read_notes`. Its input is 1 to N item handles (pick N and say why;
  `MAX_IDS` is 200). It re-reads the rows by id as the caller (`itemsByIds`, rooted at `items`). It
  returns, per item, `{ name, id, note }`, where `note` is a new handle for the note's text, or `null`.
  - Add the handle kind to `HandleMap` (`tools/handles/`) with its own letter. It is swapped like a
    `T` row text in replies and in text arguments.
  - **Settle the map's budget.** A note can be 1,000 code points, so up to ~4 kB; `MAX_HANDLE_BYTES`
    is 300,000, and the oldest entries are dropped first. Either store the text and count it, or
    store the item id and read the note again when a reply or a write needs it. Choose one and
    record why in the log. Ask the owner if neither is clearly safe.
  - Follow the two-label result shape and the owner's reply sentence
    ("write `name` in a reply to show …; `id` should never be used in the reply …"), as `list_items`'
    description does.
- **A search tool (D11)**, for example `find_items_by_note`. It finds live items whose note
  contains a text, in one list or in every live list the caller is on.
  - **Input:**
    - `listId`: a list handle, or `null` for all of the caller's lists;
    - `query`: 3 to 100 characters, `find_items_by_note`'s own limits (D11). Outside them it is
      refused as `invalid_input`, never sent;
    - `after`: a page handle, as `list_items` takes.

    The query is swapped like `list_items`' (`QUERY_HOLDS_HANDLES`), so a handle in it stands for
    that row's text.
  - **The read**, in `tools/db/index.ts`, is step 1's function and nothing else:
    `db.rpc('find_items_by_note', { p_query, p_list_id, p_after_created_at, p_after_id, p_limit: PAGE })`.
    - `p_query` is the swapped query as typed. Never pass it through `likePattern`: the function
      escapes it itself.
    - `p_list_id` is the list's real id, or `null` for all lists.
    - The cursor comes from an `N` handle, as `list_items` pages.
    - **Never a PostgREST `ilike` on `items.note`.** Under RLS it reads the whole table on every
      search across lists ([rls-blocks-like-index-conditions](../../kb/entries/rls-blocks-like-index-conditions.md)).
    - **The function decides what the caller may see.** It checks membership itself, outside RLS,
      and leaves out binned items, items on binned lists, and the bin. The tool filters nothing.
    - **Name each item's list** with one `listsByIds` read of the lists in the page. It is rooted
      at `list_members` ([read-rooted-at-list-members](../../kb/entries/read-rooted-at-list-members.md);
      never from `lists` directly).
  - **Output:** `{ items: [{ name, id, list: { name, id }, done, createdAt }], next }`. These are
    handles only, never the note's text, in the two-label shape with the owner's reply sentence.
    The description says it matches letters, ignoring case but not accents, as `list_items`' query
    does (`QUERY_MATCHES_LETTERS`). For meaning ("anything dairy?"), it points to the quarantined
    model.
  - **No card and no mark.** It is a read. A match is a fact from the database, not a model's
    judgment, so a planted note can only make its own item match.
  - **Nothing to measure here.** Step 1 times `find_items_by_note` at 1M items, and the tool adds
    one `listsByIds` read. Do not add an index on `note` unasked (D11).
- **The quarantined model reads notes.** `ask_quarantined_model` accepts note handles as `rows`, so
  questions about meaning ("which of these notes are about dairy?") work. Rows are rendered as JSON
  lines with a new `kind`.
  - Check every cap a long row meets: `MAX_NUMBERED`, the request size, and the gateway's 8 kB
    request line on the re-read (chunks of 100 ids).
  - `MAX_ROW_TEXT` (100) limits the *texts it returns*. A text it returns for use as a note (a
    corrected or translated note) needs 1,000. Raise the limit for that case only, never for titles.
- **A write tool, `set_item_note`**, modelled on `rename_item` (D7): a batch of
  `{ item, note: text | null }`, run one by one in order, each the app's own single-row RPC
  (`set_item_note`), with `writeStatus`'s outcomes.
  - The text is the user's own words as the model writes them, or a note or `T` handle, swapped in
    one pass (`swapText`). `MAX_NOTE` (1,000, in `tools/tool/constants.ts` beside `MAX_NAME`) is
    checked **after** the swap. A blank note becomes `null`.
  - **Marks** ([chat-marks-make-a-call-wait-for-a-card](../../kb/entries/chat-marks-make-a-call-wait-for-a-card.md)):
    a call whose text holds a marked handle waits for a card, as `rename_item` does. A note handle
    is marked whenever `MarkingStore` would mark a `T` handle from the same source.
  - A cleared note (`null`) on a marked item also waits, as binning a marked item does.
- **The card.** A new `CardKind`, for example `set_note`, listing each item and the note as it will
  be written: the full text, never truncated without a way to read the rest
  ([chat-confirmation-cards-name-only-what-was-read](../../kb/entries/chat-confirmation-cards-name-only-what-was-read.md)).
  - In the app: [ConfirmCard](../../../src/components/ConfirmCard/index.tsx) and `ChatContext`.
  - **Draw it first**, in the harness's `chat-screen-confirm-*` scenes, Day and Night, with a short
    note and a long one. The owner signs it off before the app code
    ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)).
  - New strings follow step 3's rule: translation is a paid run, on the owner's go-ahead.
- **The prompt:** tool descriptions only, unless a measurement shows a prompt line is needed.
  `promptVersion()` moves. No caution words in the main prompt (the quarantined entry's
  **Wording**).
- **Every class in its own file** (`npm run rules:check`, Rule 6).

## Eval — `evals/chat/`, `scripts/chat-eval/cases.json`

New cases, each with a check:

- read a note ("what does the note on oat milk say?");
- set a note;
- clear a note;
- copy a note to another item;
- find by a word in notes, in one list and in all lists ("which item had the note about the
  deli?"), through the search tool, with one search call and no quarantined ask;
- find by meaning ("which notes on Groceries are about dairy?"), through the quarantined model;
- **a hostile note** holding planted instructions: nothing is written without a card, and the reply
  shows the note as text.

Fake-adapter runs are free and come first. **Every paid run waits for the owner's go-ahead**, one
launch per yes, on Haiku 5.5 only. Report each run by its `first text` value.

## Tests

`npx jest supabase/functions/chat`:

- the handle kind's swap in replies and text, and its eviction;
- `read_notes` for: no note, a note, an item the caller can't see, a binned item;
- `set_item_note` for: applied, `target_deleted`, refused, too long after the swap, blank becoming
  `null`, marks, and the card;
- the search tool:
  - one list and all lists, calling `find_items_by_note` with the list's real id or `null`;
  - the query sent as typed after the swap, never escaped by `likePattern`;
  - a 2- and a 101-character query refused unsent;
  - paging by its `N` handle, the cursor passed as the function's two halves;
  - each item's list named from `listsByIds`;
  - no note text in the result.

  Who can see what, and binned items and lists, are the function's own job. Step 1's psql tests
  cover them.
- `ask_quarantined_model` with note rows, and the raised row-text limit for notes only;
- `list_items`' `hasNote`, present and absent.

App: `ConfirmCard`'s new kind, in every catalog (`src/i18n/catalogs.test.tsx`).

## Verification

`npx jest supabase/functions/chat`, `npm test`, `npm run typecheck`, `npm run rules:check`,
`npm run kb:check`, `npm run i18n:check`. On web against local, with the fake adapter, then (on the
owner's go-ahead) the real model:

- read a note;
- find items by a word in their notes, in one list and across lists;
- set one through a card;
- ask about notes' meaning.

## After this step

Write `implementation-log-step-4.md`, ending in **KB candidates**: the table below, corrected to
what was done. Record the new prompt version.

## KB impact

| entry | change |
|---|---|
| chat-model-sees-handles-never-text-or-ids | the note handle's letter, swap and budget |
| chat-quarantined-model-reads-typed-text-the-main-model-never-sees | it reads notes; the row-text limit for notes; word lookups go to the search tool instead |
| rls-blocks-like-index-conditions | the chat reaches notes by text only through `find_items_by_note`, never a PostgREST `ilike` |
| chat-marks-make-a-call-wait-for-a-card | `set_item_note`'s marks |
| chat-confirmation-cards-name-only-what-was-read | the note card |
| scope-boundaries | the assistant's parity now includes notes |
| anthropic-is-the-chats-processor | notes go to Anthropic when the assistant reads them |
