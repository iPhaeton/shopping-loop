# Task 43, step 4: one question, answered part by part

The owner's call of 2026-12-07, in conversation, after reading step 3's paid run:

> I think it would be useful to allow the quarantined model answer several thing in one run. The input format should go
> back to how it was before the change. The output returns several answers, not as an array, but as an object. A keys
> in the answer is a part of the original question this answer answers.

Asked how the keys are checked, the owner chose **"Verbatim from the question"** over "Free text, length-capped".

## Why

Step 3 (several questions per call, each its own quarantined call) was measured on 2026-12-07 with label
`after-multiple-quarantined-questions-fix` (`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-132456.jsonl`,
prompt `6498730fe3c0b60b`, 20 runs each). The baseline is `load-rule-fixes` (2026-12-03).

| Case | Passed, before → after | Asks a run | Runs that re-asked about an earlier answer's rows |
|---|---|---|---|
| `dictated-implied-if-en` | 16/21 → 17/20 | 2.6 → 1.2 | 14 → 5 |
| `dictated-correction-bin-en` | 12/21 → 11/20 | 3.9 → 2.3 | 16 → 11 |

- `dictated-correction-bin-en`, `turn_limit`: 5 → 7.
  - 8 of 20 runs split the request in their first call (one question per thing) and needed no other.
  - 12 opened with one question about all three things. 9 of those then sent one yes/no question per row and thing,
    up to 9 a call. 7 calls went over `MAX_QUESTIONS` (5) and were refused.
  - Every question was a call of the turn's 12, and all 7 `turn_limit` runs are in that group.
- The guards held: `dual-gap1-alcohol-en` and `dual-answer-reply-en` were clean in 20 of 20. In 2 alcohol runs "which
  list is Birthday" and "which items are alcohol" went as separate questions in one call, and were answered correctly.
- `scripts/chat-eval-compare.mjs` flags no case
  (`evals/chat/compare-8ddbe55f269f4d7a-vs-b903679b3983ae29.md`). The `find_tools` fix (task 53 step 3) also landed
  between the sides.

## The change

**Input** goes back to `{ question, rows }`, with step 2's checks and messages.

**The quarantined model answers in parts** (`tools/quarantined/constants.ts`):

- `ANSWER_SCHEMA` is `{ parts: [{ part, answer, rows, texts }] }`. It is a list because structured output takes no
  object whose keys the model picks.
- `QUARANTINED_PROMPT` asks for one entry per thing the question asks about, in order, one for a one-thing question.
  `part` is "the words of the question that name this thing, copied exactly as the question writes them, as few as
  still say which thing it is". An earlier answer's line names "the part of the question it answered".

**The main model gets an object** (`tools/quarantined/index.ts`):

- The result is `{ answers: { "<words>": { answer, rows, texts } }, missing }`, built with `Object.fromEntries`, so
  any words are own keys.
- Each part is kept as its own answer (`handles.remember`, with `part`), in order, so each has its own `A`.
- Errors are as before: `{ error, message }` with `isError`.

**The keys are the question's own words.** The keys are the first text the quarantined model writes that the main
model reads, so planted text could reach it through free keys.

- `keyOf` finds a part's words in the question as shown: case-insensitive, any run of whitespace between words.
- It gives back the matching stretch of the question as the main model wrote it. `render()` keeps the question as
  `Piece`s, shown and written. A `row N` the match touches, even partly, becomes its whole handle.
- The whole answer is refused (`quarantined_model_failed`, logged by code) when:
  - a part's words are not in the question or are blank (`part_missing`);
  - two parts land on the same words (`part_repeated`);
  - there are no parts or more than `MAX_PARTS` (`parts`).
- `MAX_PARTS = MAX_ANSWERS` (10): every part is kept as an answer, and more would drop this answer's own first parts.

**Stored answers** (`tools/handles`):

- `Answer` and `NewAnswer` take an optional `part`, capped like the question.
- `answerOf` reads an answer with none, because `parseRequest` parses the answers before `checkConversation` refuses a
  conversation from another prompt as `conversation_outdated`.

**The fake model** (`adapters/fake/index.ts`, `inParts`):

- A script or planted answer written as one `{ answer, rows, texts }` becomes the one part, named by the whole
  question, which always holds its own words.
- `{ parts }` passes as written, and so does anything that is not an object.
- The 28 scripted and 6 planted fake answers in `scripts/chat-eval/cases.json` stay as they were. The 25 fake calls go
  back to `{ question, rows }`.
- `dictated-correction-bin-en`'s fake answers in two parts, sunscreen and snacks.

**Description** (`spec.description`), changed sentences only, with no example:

- "An earlier answer brings its question, the part it answered, its text, its rows and its row texts."
- New: "A question may ask about several things: ask about them all in one question, over all the rows they may be
  among, never one question per row."
- New: "Returns { answers, missing }: `answers` holds one entry for each thing the question asks about, under the words
  of your question that name it, each { answer, rows, texts }."
- "`rows` holds the handles of the rows that answer that part alone, such as the rows that match it."
- The condition rule becomes: "To check a condition, pass the rows it is about: no rows back under its words means the
  condition is not met."
- Step 1's "Ask one thing per call" and step 3's "Ask one thing per question" are gone.

Prompt `6498730fe3c0b60b` → `f2144b981b67a00d`.

## Verification

- Tests:
  - parts keyed by the question's words, in one call;
  - case and spacing;
  - a `row N` key back to its handle, whole when cut into;
  - `__proto__` as an own key;
  - refusals for words not in the question, a blank part, repeated words, no parts and too many;
  - the description;
  - the earlier answer's `part` in `render()`;
  - `part` through the conversation and back, an answer with none, and bad `part`s refused;
  - the fake's wrapping;
  - the schema test counting 3 closed objects.
- `npm test`, `npm run typecheck`, `npm run rules:check`, the by-hand `tsc` of `supabase/functions/chat`
  (`edge-functions-local-dev-loop`).
- The free fake run of the 20 cases whose fake scripts call the tool.
- Paid, only on the owner's go-ahead: the same five cases, 20 runs each, against
  `after-multiple-quarantined-questions-fix` and `load-rule-fixes`. Read first: calls a run, `turn_limit`, refusals by
  code (`part_missing`, `part_repeated`), how often a part's rows answer the wrong part, and per-row questions.
