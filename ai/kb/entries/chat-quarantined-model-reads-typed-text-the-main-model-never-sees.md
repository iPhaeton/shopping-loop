---
id: chat-quarantined-model-reads-typed-text-the-main-model-never-sees
title: Typed names, titles and emails are read only by a tool-less quarantined model, which answers in numbers turned back into handles; the main model never reads its answer
type: decision
status: current
tags: [chat, edge-functions, injection, quarantined-model, step-7b]
sources: [ai/tasks/44-chat-open-screen-only-when-asked/description-step-1.md, ai/tasks/36-ai-chat/implementation-log-step-7b.md, ai/tasks/36-ai-chat/description-step-7b.md, supabase/functions/chat/tools/quarantined/index.ts, supabase/functions/chat/tools/db/index.ts, supabase/functions/chat/adapters/index.ts, supabase/functions/chat/adapters/fake/index.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/protocol/index.ts, ai/tasks/43-chat-one-question-per-ask/description-step-1.md, ai/tasks/49-item-notes/implementation-log-step-4.md, ai/tasks/52-chat-note-handles-immutable/description-step-1.md, 1ee08eb]
last_verified: 2026-12-01
verify: test -f supabase/functions/chat/tools/quarantined/index.ts && grep -q 'quarantined_model_failed' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'CHAT_QUARANTINED_MODEL' supabase/functions/chat/protocol/index.ts supabase/config.toml .env.example && grep -q 'quarantinedSettings' supabase/functions/chat/adapters/index.ts && grep -q 'MAX_ANSWERS = 10' supabase/functions/chat/tools/handles/constants.ts && grep -q 'MAX_SHOWN_CHARS = 60_000' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'even when "texts" holds it too' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'Ask one thing per call' supabase/functions/chat/tools/quarantined/index.ts && grep -q 'only when the user asks to see a screen' supabase/functions/chat/tools/device/index.ts && grep -q SCREENS_ONLY_WHEN_ASKED supabase/functions/chat/prompt/index.test.ts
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

**One question per call (task 43 step 1, 2026-11-19).** `rows` mixes the rows of every part of a
question, and the main model reads only `rows`, never the answer's text, so a row returned for one part
reads as a yes to another. Issue 11 (`docs/chat-known-issues.md`), case `dual-gap1-alcohol-en` ("if any
of my lists has alcohol in it, delete Birthday"; none does): both failing runs of 2026-11-15 asked "which
list is Birthday? and which items name alcohol?". The quarantined model answered correctly ("No items
name alcohol", `rows` [⟦L6⟧] for Birthday), the main model took that row as "Birthday has alcohol" and
called `set_list_deleted`, so a card to bin Birthday appeared (the eval cancelled it); stored in
`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-15-123936.jsonl`, `line.answers`. Issue 9's
bought bread called dairy is the same misreading (19 of 20 questions asked kind and ticked-off state
together).

The fix is two sentences in the tool's `spec.description`, after the `rows` sentence: "Ask one thing per
call: `rows` gathers the rows for every part of a question, and nothing says which part a row answers.
To check a condition, ask only the condition and pass only the rows it is about: no rows back means the
condition is not met." **It carries no example, by the owner's hand (2026-11-19):** the drafts' examples
("such as whether any list holds alcohol", `c93e2a962510db01`; "…holds meat", `9a0bb9a4a6690954`) never
ran. **A description's example must name no eval case's topic**: alcohol matched
`dual-gap1-alcohol-en`, so a pass would measure the example, not the rule. The system prompt and the
quarantined prompt are unchanged. Prompt version went `c0bd80572187ef73` to `2767ccf5a0f96220`.

**Measured (owner's paid run `one-question`, chat version `2972c1c69e84091e`, 20 runs of each of 4
cases; run file `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-19-132945.jsonl`).** The
main set has not run on `2767ccf5a0f96220`. `dual-gap1-alcohol-en`: no stored question
(`line.answers[].question`) asked two things at once, 0 of 20 against 7 of 20 on `c0bd80572187ef73`
(Fisher p = 0.008; 12 of 40 over the two baselines); 1.1 questions a run against 1.8. Its pass rate
(20 of 20, as 40 of 40 before) shows nothing. **The rule barely reaches issue 9's pattern** (a category
and ticked state in one question), `dual-answer-reply-en`: 15 of 20 questions still asked "dairy … not yet
bought (done is false)" at once (19 of 20 before, p = 0.18), 17 of 20 still passed the ticked-off bread
among the rows (19 before); replies listing eggs 3 of 20 against 7 (p = 0.27), replies calling bread
dairy 0 against 3 (p = 0.23, may be chance). `items-dairy-tick-en` 20 of 20, eggs ticked in none.
`items-duplicates-en` again 1 of 20 "no duplicates" (its question defined a duplicate as "same name,
ignoring letter case and extra spaces"). Recorded in `docs/chat-known-issues.md`, issues 9 and 11.

**Rejected, do not re-propose blindly:** refusing two-part questions in the tool's `check` (no reliable
detection across languages); a yes/no field in the answer (the other part still yields "yes", and a
yes/no is a channel planted text can steer, accepted gap 1 in `docs/chat-accepted-security-gaps.md`);
changing the quarantined prompt (it answered correctly in both failing runs).
