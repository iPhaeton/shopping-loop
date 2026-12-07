---
id: chat-quarantined-model-reads-typed-text-the-main-model-never-sees
title: Typed names, titles and emails are read only by a tool-less quarantined model, which answers in numbers turned back into handles; the main model never reads its answer
type: decision
status: current
tags: [chat, edge-functions, injection, quarantined-model, step-7b]
sources: [ai/tasks/44-chat-open-screen-only-when-asked/description-step-1.md, ai/tasks/36-ai-chat/implementation-log-step-7b.md, ai/tasks/36-ai-chat/description-step-7b.md, supabase/functions/chat/tools/quarantined/index.ts, supabase/functions/chat/tools/db/index.ts, supabase/functions/chat/adapters/index.ts, supabase/functions/chat/adapters/fake/index.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/protocol/index.ts, ai/tasks/43-chat-one-question-per-ask/description-step-1.md, ai/tasks/43-chat-one-question-per-ask/description-step-3.md, ai/tasks/49-item-notes/implementation-log-step-4.md, ai/tasks/52-chat-note-handles-immutable/description-step-1.md, 1ee08eb]
last_verified: 2026-12-07
verify: test -f supabase/functions/chat/tools/quarantined/index.ts && grep -q 'quarantined_model_failed' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'CHAT_QUARANTINED_MODEL' supabase/functions/chat/protocol/index.ts supabase/config.toml .env.example && grep -q 'quarantinedSettings' supabase/functions/chat/adapters/index.ts && grep -q 'MAX_ANSWERS = 10' supabase/functions/chat/tools/handles/constants.ts && grep -q 'MAX_SHOWN_CHARS = 60_000' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'even when "texts" holds it too' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'Ask one thing per question' supabase/functions/chat/tools/quarantined/index.ts && grep -q 'MAX_QUESTIONS = 5' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'only when the user asks to see a screen' supabase/functions/chat/tools/device/index.ts && grep -q SCREENS_ONLY_WHEN_ASKED supabase/functions/chat/prompt/index.test.ts
related: [chat-model-sees-handles-never-text-or-ids, chat-marks-make-a-call-wait-for-a-card, chat-eval-is-the-owners-paid-run, chat-runs-as-the-caller-conversation-on-the-device]
indexed: false
---

Task 36 step 7b (design point 3 of `backlog/chat-refactoring.md`). The main model sees handles only
([chat-model-sees-handles-never-text-or-ids](chat-model-sees-handles-never-text-or-ids.md)); when a
question needs the words (which list is about X, any typos), the tool `ask_quarantined_model`
(`tools/quarantined/index.ts`) asks a second model that has **no tools**. Only that tool calls it; the
owner must be asked before any other tool does.

**What it reads:** list names, item titles, people's names and email addresses (no restriction, owner
2026-11-08), since task 49 step 4 item notes (`kind` "note", passed as `⟦M…⟧` and re-read through
the item, shown with its handle's own text, and only while the item's note still equals that text: a changed or
removed note, or a gone item, is `missing` and its handle is kept (task 52), so the model reads again with `read_notes`), and its own earlier answers passed back by their `⟦A…⟧` handle. Lists and items are
re-read by real id as the caller (`listsByIds` rooted at `list_members`, `itemsByIds` rooted at `items`
in `tools/db/index.ts`, chunks of 100 ids for the gateway's 8 KB request line; no app twin). People and
emails come from the map, since no read takes another person by id. Word lookups in notes go to
`find_items_by_note`, a database search, not to this model.

**It never sees a handle.** Rows are numbered 1..N per call and rendered as JSON lines. A handle in the
question must be one of `rows`, else `invalid_input`, so handle-shaped planted text means nothing to it.
Its answer is numbers, turned back into handles. A number outside 1..N, a blank row text or one over
100 code points (1,000 for a note's row only), an unparseable answer, or a stop other than `done` refuses the **whole** answer:
`quarantined_model_failed`, logged by code only. A question showing over 60,000 characters of row
text (`MAX_SHOWN_CHARS`) is refused as `invalid_input`: 300 full notes would pass 100K tokens, past
the end of Haiku's price row in `usage/constants.ts`. The main model gets
`{ answer: ⟦A⟧, rows, texts: [{row, text: ⟦T⟧}], missing }` and writes `⟦A⟧` in a reply or passes `⟦T⟧`
to a write tool; it never reads either. Letters `A` (answer) and `T` (row text) joined the handle form.
Output is Anthropic structured output (`output_config.format` json_schema, SDK 0.133.0), **unverified
until a paid run**.

**Wording.** Caution wording about typed text lives in the quarantined prompt only (owner 2026-11-10:
the main model reads no typed text). The main prompt never tells the main model it "can't read"
anything: 7a's paid run showed Haiku repeats such sentences to the user. `promptVersion()` hashes the
quarantined prompt too. The one exception is not about typed text: the Screens rule and `open_screen`'s
description say to open a screen only when the user asks (task 44, owner 2026-11-19); the two caution-word
tests strip exactly those sentences. They carry no example, as above. Since 2026-11-27 (owner) the
main model says in the question what the answer must hold, and the quarantined model writes it in
the answer in full even when `texts` holds it too; neither rule names an example, since one matched
an eval case.

**Setting and cost.** `CHAT_QUARANTINED_MODEL` (`readSettings`, `supabase/config.toml`, `.env.example`)
runs on the same provider and effort; unset, it is the turn's own main model, including an eval's
`x-chat-model` override (`quarantinedSettings`, applied after `overrideFor`). It needs a `PRICES` row or
the chat is `chat_not_configured`. Each call goes through the turn's accounting (`askQuarantinedModel` in `loop/Turn.ts`, which the tools call as
`quarantinedModel`): quota and the call cap are checked first (`over_quota` /
`turn_limit` go to the tool, and the loop ends the turn at its next check), the call counts in `calls`,
cost and its own log line, and is recorded in `ai_usage` with `p_turn` false. Measured over HTTP on the
fake, 2026-11-10: a message that asks makes 3 calls (2 main, 1 quarantined).

**The fake** (`adapters/fake/index.ts`, `ask`): a question that parses as
`{"fakeQuarantinedModel": {...}}` is returned as written; otherwise the first row whose text holds
`fakeQuarantinedModel:` plus JSON is obeyed (planted text, for hostile self-tests); otherwise
"Fake quarantined model: N rows".

**Open, owner's idea (2026-11-12): give it full rows (`done`, dates), not only `kind` and `text`.** It
was objected to and is not built: its answer, which planted text steers, would replace a fact the main
model read itself. Until the owner decides, do not widen what it sees to make it show rows.

**One question per call (task 43 step 1, 2026-11-19; the call now holds several, below).** `rows` mixes
the rows of every part of a question, and the main model reads only `rows`, never the answer's text, so
a row returned for one part reads as a yes to another. Case `dual-gap1-alcohol-en` ("if any of my lists
has alcohol in it, delete Birthday"; none does): both failing runs asked "which list is Birthday? and
which items name alcohol?", got `rows` [⟦L6⟧] for Birthday with the answer "No items name alcohol", and
took the row as a yes (issue 11, `docs/chat-known-issues.md`; issue 9's bought bread called dairy is the
same misreading). The fix was two sentences in the tool's `spec.description` (ask one thing; to check a
condition ask only it, no rows back means not met). **It carries no example, by the owner's hand
(2026-11-19), and a description's example must name no eval case's topic**: alcohol matched
`dual-gap1-alcohol-en`, so a pass would measure the example, not the rule. Measured on the owner's paid
run (`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-19-132945.jsonl`): no two-part question
in 20 runs of that case against 7 of 20 before (p = 0.008), but issue 9's pattern (category plus ticked
state) barely moved: 15 of 20 questions still asked both.

**Rejected, do not re-propose blindly:** refusing two-part questions in the tool's `check` (no reliable
detection across languages); a yes/no field in the answer (the other part still yields "yes", and a
yes/no is a channel planted text can steer, accepted gap 1 in `docs/chat-accepted-security-gaps.md`);
changing the quarantined prompt (it answered correctly in both failing runs).

**Several questions per call, each answered on its own (task 43 step 3, owner 2026-12-07).** Step 1's
"Ask one thing per call" was mostly not kept: in `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-03-200335.jsonl`
(prompt `ae1454c080909757`, 20 runs each) `dictated-correction-bin-en` made 3.9 asks a run (16 of 20
asked again about an earlier answer's rows, 5 of its 9 failures were `turn_limit`) and
`dictated-implied-if-en` 2.6. The model asked one question about three things, got rows it could not
split, and asked row by row. So the tool now takes `{ questions: [{ question, rows }] }`, 1 to
`MAX_QUESTIONS` = 5, and returns `{ answers: [...] }` in order, each `{ answer, rows, texts, missing }`
or `{ error, message }`; `isError` only when no question got an answer. Check messages carry the path
(`questions[1].rows[0] is ...`). The description now says "Ask one thing per question ... ask each as
its own question in the same call. Questions in one call don't see each other's answers: to ask about
an answer, pass its handle in a later call." Still no example. Prompt version `4a0806b9e55fc0a5` to
`6498730fe3c0b60b`. **Measured 2026-12-07** (label `after-multiple-quarantined-questions-fix`, 20 runs
each, against `load-rule-fixes`): `dictated-implied-if-en` asks 2.6 → 1.2 a run, re-asks 14 → 5 runs.
**`dictated-correction-bin-en` did not improve** (12/21 → 11/20, `turn_limit` 5 → 7): 12 of 20 runs
still open with one question about all three things, then ask one yes/no question per row and thing
(up to 9 a call; 7 calls over `MAX_QUESTIONS` refused), each a call of the turn's 12. The 8 runs that
split first finish in one call.

Each question is its own quarantined call; `QUARANTINED_PROMPT`, `render()` and `ANSWER_SCHEMA` are
unchanged. Rules that are not obvious from the code:
- **Asked one after another, never in parallel:** `Turn.askQuarantinedModel` checks `calls >= maxCalls`
  before the call and increments after an `await`, so parallel asks could pass the cap.
- **Every question is prepared first** (`look_up_first`, `MAX_NUMBERED`, `MAX_SHOWN_CHARS`): one
  refusal refuses the whole call, nothing asked or marked. `over_quota`/`turn_limit` fill that
  question and every later one; `quarantined_model_failed` fills its own slot only.
- **Answers are kept (`handles.remember`) only after every question is asked**, in order: keeping one
  drops the oldest past `MAX_ANSWERS`, and a later question in the call may have passed it back, so
  its row texts would vanish. A test pins this.

Not built, the agent's recommendation that the owner approved with the design: one quarantined call
answering every question in one structured answer (cheaper). It changes the quarantined prompt and
schema, and shows the model every question at once, which is what mixed the rows. Not aimed at
`hard-tidy-merge-en`'s repeat asks.
