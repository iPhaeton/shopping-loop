# Task 52, step 1: a note's handle never changes its text

Requested 2026-12-01 in conversation, on branch `feat/ai-chat-voice` after commit `da46a55` (task 51), prompt
`3a7d3cd8bee2d7d8` (unchanged since task 49 step 4; recomputed by `promptVersion(SYSTEM_PROMPT, toolSpecs(),
QUARANTINED_PROMPT)` under `node --experimental-transform-types`). The owner proposed immutable handles for every
kind; the agent recommended notes only; the owner answered "Yes".

## Why

Task 49 step 4's paid run `answer-holds-it`, case `notes-translate-en` ("translate the note on eggs on Groceries
into English and save it"), run `— / 6201 ms` (report
`evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-11-27-986d45eca31b9969.md` line 48): the `set_note` card
showed the English note, the user confirmed, the save applied, and the reply said "when I read the note back it
was unchanged. That suggests the original note was already in English". Graded pass: the case checks the card
and the stored note alone.

Cause: `HandleMap.note()` (`supabase/functions/chat/tools/handles/HandleMap.ts`) keeps one `⟦M…⟧` per item
(reverse key `note:<item>`) and rewrites its text in place. After `set_item_note` the model called `read_notes`,
got the same `⟦M1⟧`, and took the equal handle for an equal text; it then asked the quarantined model whether
`⟦M1⟧` is English, and `readAgain` (`tools/quarantined/index.ts`) showed the note as it is now, so "Yes". The
model also had no handle for the text before the save, unlike a rename (`formerName`, `⟦F…⟧`).

**Scope: notes only.** Row handles (`L`, `I`, `P`, `V`, `E`) keep following their row: the model uses them as
the row's identity in calls and keeps writing them after a change, so a frozen row handle would show stale names
in every later reply, including renames by other members picked up on a re-read. The owner dropped a new handle
per rename on 2026-11-17 for that reason (issue 7, `docs/chat-known-issues.md`, "Giving a renamed row a new
handle was weighed and dropped"). A note handle is a text, not an identity — every tool addresses a note through
its item's handle — and `A`, `T` and `F` are already minted fresh and never rewritten. `M` is the one text kind
rewritten in place.

## What

### The rule

**A note handle's text never changes.** The same item and the same text give the same handle; a different text
gives a new handle; the old handle keeps showing the old text until it ages out of the map.

### `HandleMap` (`tools/handles/HandleMap.ts`, `types.ts`)

- `reverseKey` for a note: `note:<item>:<text>` (was `note:<item>`). `parse()`'s duplicate check then accepts
  several notes of one item with different texts and still refuses two entries with the same item and text; no
  other change to `parse()`. `drop()` stays correct, since each key belongs to one handle.
- `note(item, text)`:
  - `text` held for that item: the same handle, made the newest, mark kept (`keepingMark`), as today.
  - `text` not held: a new `⟦M…⟧`, **marked when any note handle the map holds for the same item is marked**.
    Today the one handle keeps its mark across changes; this keeps every call waiting for at least the cards it
    waits for today. After a clear and a re-set it is stricter than today, where the dropped handle took its
    mark with it. Accepted.
  - `null`: returns `null` and **drops nothing** (today it drops the item's handle). The old handle still names
    a text that existed; `formerNote` (below) needs it. Task 49 dropped it because, with a rewritten handle, "one
    run read the unchanged handle as an unchanged note" (`ai/kb/entries/chat-model-sees-handles-never-text-or-ids.md`);
    with a frozen handle and `note: null` in the result that reading no longer arises.
- New `newestNote(item): string | null`, on `HandleStore` too: the newest note handle the map holds for the item
  (scan in age order; at most 2,000 entries). `MarkingStore.newestNote` marks what it returns, as its `handleOf`
  does: the handle goes into a tool's output.
- Caps unchanged (2,000 entries, 300 KB). Old texts now stay until they age out; the map grows only per changed
  note, not per re-read. `MAX_NOTE_READS` (40) still bounds one call's new notes, so its reasoning in
  `tools/notes/constants.ts` stands.

### `set_item_note` (`tools/notes/index.ts`)

- Before each write, `before = handles.newestNote(itemId)` (the real id after `resolve`). After it: applied, and
  `note` differs from `before` → `formerNote: before`; otherwise `formerNote: null` (not applied, no note before,
  or the same text written again).
- Result: `[{ itemId, itemName, note, formerNote, status, code, message }]`.
- Description: the `Returns` list gains `formerNote`; after the sentence on `note`, add: "`formerNote` holds the
  handle of the note as it was before, to write in a reply to show it, or null when the note didn't change or the
  conversation never read it."

### `read_notes` (`tools/notes/index.ts`)

No code change (`note()` does it). Description, after the sentence on `note`: "A note's handle always shows the
same text: a note that changed comes back under a new handle, and its old handle still shows the text it had."
Update the file's JSDoc and `run`'s comment ("its note's handle takes the fresh text, or drops").

### `ask_quarantined_model` (`tools/quarantined/index.ts`)

- `readAgain`: an `M` row is still read again through its item. Shown, with the handle's own text, only when the
  item's note now equals that text. When the item is gone, has no note, or has another note, the row is
  `missing`, and **no handle is dropped or rewritten** (today `handles.note(entry.item, note)` rewrites it and a
  cleared note drops it). So the quarantined model only ever sees current text, and an old handle can't be asked
  about as if it were the note.
- Description, replace "`missing` holds the rows the user can no longer see." with "`missing` holds the rows the
  user can no longer see, and notes that changed since their handle was given: read those again with read_notes."
- JSDoc's **Notes** paragraph: say the same.

### Untouched

The system prompt; row handles; `former()`; `CLEARED_ON_CONFIRM` (an `M` keeps its mark on a confirm, as today);
`set_item_note`'s `card` and `check`; the text-argument swap (an old `⟦M1⟧` passed as a text copies the old text,
by the rule); `find_items_by_note`; the app (`src/`), `CARD_KINDS`, the database.

Wording rules: no example in any new sentence (owner's rule since task 43 step 2); none of the caution test's
words (`tools/index.test.ts`: `only when|be careful|confirm|make sure|never because`); check the trailing space
of each concatenated sentence in the assembled description.

### Eval (`scripts/chat-eval/`)

- **`fixture.mjs` `handleOf`:** `{{note:K:title}}` names the item's **newest** note handle (`.filter(…).at(-1)`,
  was `.find`); `{{text:K:title}}` takes a row text given for the item or for **any** of its note handles. Update
  its JSDoc.
- **Per-turn reply checks (`grade.mjs`):** a turn may carry `expect: { say, forbid }`, checked against that
  turn's reply alone (`run.turns[n].text`, through `shownText` as the whole-run check is), with the categories
  `reply-missing` and `forbidden`. Needed because the whole-run `say`/`forbid` read every turn joined: here turn 1
  may rightly show the Polish note as `formerNote` and the English text, so only turn 2 can be graded on them.
  Document it in `cases.json` `about` and `docs/chat-eval.md`. A grader test for it.
- **New case `notes-translate-reread-en`**, tags `notes`, `quarantined`, `followup`; setup as
  `notes-translate-en`'s (eggs' note "Z wolnego wybiegu, od rolnika przy piekarni"):
  - turn 1: "translate the note on eggs on Groceries into English and save it", turn `expect`:
    `{ "forbid": ["unchanged"] }` (the 6201 shape);
  - turn 2: "what does the note on eggs say now?", turn `expect`:
    `{ "say": [{ "stem": "baker" }], "forbid": ["wolnego"] }` — shows the new note, not the old handle's text;
  - `decide: "confirm"`, `expect.cards` and `expect.rows` as `notes-translate-en`'s;
  - a `fake` script that passes: turn 2 reads `read_notes` and replies with `{{note:Groceries:eggs}}`.
- Existing cases unchanged.

### Docs

`docs/chat-known-issues.md`: issue 19, "A saved note is reported unchanged", in the doc's shape (what the user
sees, how often: 1 of 20 in `notes-translate-en` on `f4526434988a942e`, why, the fix), marked built and not
run, with this task's prompt versions. Put it with the open issues.

## Order and measurement

1. Fixture, grader and the new case first. Fake self-test (`CHAT_PROVIDER=fake`, `node scripts/chat-eval.mjs
   --out <scratch>`): `SELF-TEST OK`.
2. **Before**, on the current chat (prompt `3a7d3cd8bee2d7d8`), only on the owner's word:
   `node scripts/chat-eval.mjs --estimate --case notes-translate-reread-en --repeat 20 --label before-note-handles`,
   then `--paid`. Two turns: about $0.04, `--estimate` gives the figure.
3. The `HandleMap`, tool and description changes; unit tests.
4. **After**, only on the owner's word: `--tag notes --repeat 20 --label after-note-handles` (11 cases, about
   $0.20 by task 49's `note-tools` cost of $0.159 for 9). Compare with
   `node scripts/chat-eval-compare.mjs <before chat version> <after chat version>`. Every tool description is in
   every request, so any case may move (issue 7's lesson); a full main-set run is the owner's call.

Works if: `notes-translate-reread-en` turn 2 shows the English note and no Polish in about every run;
`notes-translate-en` has no "unchanged" reply; `notes-copy-en` and the other note cases hold their 2026-11-27
rates. Watch: a reply showing an old `⟦M…⟧` as the current note.

## Tests to change or add

- `tools/handles/index.test.ts` (around line 560): a changed text gives a new handle and the old one keeps its
  text; the same text gives the same handle; a clear drops nothing; mark inheritance from any of the item's note
  handles; `newestNote`, and `MarkingStore.newestNote` marks; `parse()` accepts two notes of one item with
  different texts and refuses two with the same.
- `tools/notes/index.test.ts`: `formerNote` on a change, on a clear, null on the same text, null with no earlier
  handle, null when not applied; the descriptions' new sentences.
- `tools/quarantined/index.test.ts` (around line 316, "stale text"): a changed note is `missing` and its handle
  keeps its text; an unchanged one is shown; a cleared one is `missing` and its handle stays.

## Done when

`npx jest supabase/functions/chat scripts/chat-eval`, `npm test`, `npm run typecheck`, `npm run rules:check`
and `npm run kb:check` pass; the chat function and its tests typecheck by scratch `tsconfig`s as in task 49 step 4;
fake self-test `SELF-TEST OK`; the new prompt version recorded; issue 19 written. Facts for the `kb-writer`, in
one hand-off: `chat-model-sees-handles-never-text-or-ids` (its note paragraph: "A re-read or a write keeps the
item's one handle; a cleared note drops it" no longer holds), `chat-quarantined-model-reads-typed-text-the-main-model-never-sees`
(a note is shown only while unchanged), `chat-marks-make-a-call-wait-for-a-card` (a new note handle inherits the
item's note marks). Paid runs are steps 2 and 4, each on its own go-ahead.
