# Task 43, step 3: several questions per call, each answered on its own

The owner's call of 2026-12-07, in conversation, on `ai/suggestions/eval-updates.md` issue 2 ("The main model asks the
quarantined model several things at once. Then it calls the quarantined model many times to map the answers to the
questions."). The agent proposed the design below, and the owner approved it ("yes, build it") and then its plan.

## What happens

Step 1's rule, "Ask one thing per call", is mostly not kept. Asked to do two or three things at once, the main model
asks about every part in one question. It gets one `rows` set it cannot split, then asks again row by row.

Source: `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-03-200335.jsonl`, 20 runs each, prompt
`ae1454c080909757`.

| Case | `ask_quarantined_model` calls | Calls a run | Runs with ≥ 2 calls | Runs asking again about an earlier answer's rows |
|---|---|---|---|---|
| `dictated-correction-bin-en` | 78 | 3.9 | 17 | 16 |
| `dictated-implied-if-en` | 52 | 2.6 | 16 | 14 |
| `hard-tidy-merge-en` | 32 | 1.6 | 8 | — |

- `dictated-correction-bin-en`: "Which of these items is sunscreen, which is snacks, and which is sunglasses?" gives
  3 rows. Then "Is this item sunscreen?" and "Is this item snacks?" follow, one row each.
- 5 of its 9 failures were `turn_limit`. `CHAT_MAX_CALLS_PER_TURN` is 12 by default and counts quarantined calls.
- `dictated-implied-if-en`: "Which of these items are eggs or butter?" gives `rows` [⟦I2⟧]. Next, "Is this item
  eggs, butter, or neither?" is asked about ⟦I2⟧ alone. The model can't read that answer, adds both, and the user
  gets a duplicate Eggs.
- `hard-tidy-merge-en` repeats for another reason: it asks again for a showable summary of the corrections, not to
  split rows. It is clean in 19 of 20, so this step does not aim at it.

## The change

**`ask_quarantined_model`** (`supabase/functions/chat/tools/quarantined/index.ts`):

- Input `{ question, rows }` becomes `{ questions: [{ question, rows }] }`, 1 to `MAX_QUESTIONS` = 5.
  - Each entry keeps every old check. Messages gain the entry's path: `questions[1].rows[0] is ⟦V1⟧: …`.
  - A handle in a question must be one of its own rows: "…which is not one of its rows…".
- Output becomes `{ answers }`: one per question, in order. Each is `{ answer, rows, texts, missing }`, or
  `{ error, message }` for a question that got no answer. `isError` is true only when none got one.
- Before anything is asked, every question goes through:
  - every handle checked (`look_up_first`);
  - each question's earlier answers added (`MAX_NUMBERED`);
  - its rows read again (`MAX_SHOWN_CHARS`).

  A refusal refuses the whole call, with nothing asked or marked.
- Each question is its own quarantined call. `QUARANTINED_PROMPT`, `render()` and `ANSWER_SCHEMA` are unchanged, so
  no answer sees another question.
- The questions are asked in order, never in parallel. `Turn.askQuarantinedModel` (`loop/Turn.ts`) checks the call
  cap before a call and counts it after, across an `await`.
- `over_quota` or `turn_limit` fills that question and every later one with the error, asking nothing more.
  `quarantined_model_failed` fills its own place only.
- Answers are kept (`handles.remember`) only after every question is asked, in question order. Keeping one drops
  the oldest past `MAX_ANSWERS` (10), and a later question in the same call may have passed that one back.
- Marks are as before. Each question's shown rows are marked after its reply, and its `A` and `T`s when kept.

**Description**, changed sentences only, with no example (the owner's rule from step 2):

- The opening says "questions about them, each answered on its own".
- New: "`questions`: 1 to 5, each { question, rows }."
- "a handle in it must be one of its own `rows`."
- "Returns { answers }: one per question, in the same order, each { answer, rows, texts, missing }, or { error,
  message } when that question got no answer."
- Step 1's rule now reads:

  > Ask one thing per question: `rows` gathers the rows for every part of a question, and nothing says which part a
  > row answers. When you need to know several things, ask each as its own question in the same call. Questions in
  > one call don't see each other's answers: to ask about an answer, pass its handle in a later call.

  The condition sentence is unchanged.

Unchanged: the system prompt, the quarantined prompt, the answer schema, the fake adapter.

**Eval cases** (`scripts/chat-eval/cases.json`):

- All 25 fake `ask_quarantined_model` calls are wrapped as `{ questions: [{ question, rows }] }`.
- `dictated-correction-bin-en`'s fake asks about sunscreen and snacks as two questions in one call.
- `caseHash` leaves out `fake`, so no case's history restarts.

## Verification

- Tests in `tools/quarantined/index.test.ts`:
  - two questions in two calls, each showing only its own rows and getting its own answer;
  - 0 and 6 questions refused;
  - a later question's problem refused by its place, including a handle only another question's rows hold;
  - a dropped handle, or too much text, in a later question refuses the whole call with nothing asked;
  - `turn_limit` stops the rest; a refused answer doesn't;
  - `isError` only when every question failed;
  - answers kept after the last question;
  - the description's rule.
- `npm test`, `npm run typecheck`, `npm run rules:check`.
- Free: the cases whose fake scripts call the tool, on `CHAT_PROVIDER=fake`.
- Paid, only on the owner's go-ahead, 20 runs each on Haiku:
  - the three cases above;
  - step 1's guards `dual-gap1-alcohol-en` and `dual-answer-reply-en`.

  Read first: calls a run, runs asking again about an earlier answer's rows, `turn_limit`, and questions that still
  ask two things at once.
