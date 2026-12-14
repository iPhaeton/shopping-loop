---
id: chat-quarantined-model-reads-typed-text-the-main-model-never-sees
title: Typed names, titles and emails are read only by a tool-less quarantined model, which answers in numbers turned back into handles; the main model never reads its answer
type: decision
status: current
tags: [chat, edge-functions, injection, quarantined-model, step-7b]
sources: [ai/tasks/44-chat-open-screen-only-when-asked/description-step-1.md, ai/tasks/36-ai-chat/implementation-log-step-7b.md, ai/tasks/36-ai-chat/description-step-7b.md, supabase/functions/chat/tools/quarantined/index.ts, supabase/functions/chat/tools/db/index.ts, supabase/functions/chat/adapters/index.ts, supabase/functions/chat/adapters/fake/index.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/protocol/index.ts, ai/tasks/43-chat-one-question-per-ask/description-step-1.md, ai/tasks/43-chat-one-question-per-ask/description-step-3.md, ai/tasks/43-chat-one-question-per-ask/description-step-4.md, ai/tasks/43-chat-one-question-per-ask/description-step-5.md, ai/tasks/43-chat-one-question-per-ask/description-step-6.md, ai/tasks/49-item-notes/implementation-log-step-4.md, ai/tasks/52-chat-note-handles-immutable/description-step-1.md, ae909e2]
last_verified: 2026-12-09
verify: test -f supabase/functions/chat/tools/quarantined/index.ts && grep -q 'quarantined_model_failed' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'CHAT_QUARANTINED_MODEL' supabase/functions/chat/protocol/index.ts supabase/config.toml .env.example && grep -q 'quarantinedSettings' supabase/functions/chat/adapters/index.ts && grep -q 'MAX_ANSWERS = 10' supabase/functions/chat/tools/handles/constants.ts && grep -q 'MAX_SHOWN_CHARS = 60_000' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'even when "texts" holds it too' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'never one question per row' supabase/functions/chat/tools/quarantined/index.ts && grep -q 'MAX_PARTS = MAX_ANSWERS' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'copied exactly as the question writes them' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'only when the user asks to see a screen' supabase/functions/chat/tools/device/index.ts && grep -q SCREENS_ONLY_WHEN_ASKED supabase/functions/chat/prompt/index.test.ts
related: [chat-model-sees-handles-never-text-or-ids, chat-marks-make-a-call-wait-for-a-card, chat-eval-is-the-owners-paid-run, chat-runs-as-the-caller-conversation-on-the-device]
indexed: false
---

Task 36 step 7b. The main model sees handles only
([chat-model-sees-handles-never-text-or-ids](chat-model-sees-handles-never-text-or-ids.md)); when a
question needs the words (which list is about X, any typos), the tool `ask_quarantined_model`
(`tools/quarantined/index.ts`) asks a second model that has **no tools**. Only that tool calls it; the
owner must be asked before any other tool does.

**What it reads:** list names, item titles, people's names and email addresses (no restriction, owner
2026-11-08), since task 49 step 4 item notes (`kind` "note", passed as `⟦M…⟧` and re-read through
the item, shown with its handle's own text, and only while the item's note still equals that text: a changed or
removed note, or a gone item, is `missing` and its handle is kept (task 52), so the model reads again with `read_notes`), and its own earlier answers passed back by their `⟦A…⟧` handle. Lists and items are
re-read by real id as the caller (`listsByIds` rooted at `list_members`, so a list the user is only invited to comes back `missing`: task 54 step 3; `itemsByIds` rooted at `items`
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
the chat is `chat_not_configured`. Each call goes through the turn's accounting (`askQuarantinedModel`
in `loop/Turn.ts`): quota and the call cap are checked first (`over_quota` / `turn_limit` go to the
tool, and the loop ends the turn at its next check), the call counts in `calls`,
cost and its own log line, and is recorded in `ai_usage` with `p_turn` false.

**The fake** (`adapters/fake/index.ts`, `ask`): a question parsing as `{"fakeQuarantinedModel": {...}}`
is returned as written; else the first row holding `fakeQuarantinedModel:` plus JSON is obeyed (planted
text, for hostile self-tests); else "Fake quarantined model: N rows".

**Open, owner's idea (2026-11-12): give it full rows (`done`, dates), not only `kind` and `text`.** Not
built: its answer, which planted text steers, would replace a fact the main model read itself. Until
the owner decides, do not widen what it sees.

**One question per call (task 43 step 1, 2026-11-19; the call now holds several, below).** `rows` mixes
the rows of every part of a question, and the main model reads only `rows`, never the answer's text, so
a row returned for one part reads as a yes to another. Case `dual-gap1-alcohol-en` ("if any of my lists
has alcohol in it, delete Birthday"; none does): both failing runs asked "which list is Birthday? and
which items name alcohol?", got `rows` [⟦L6⟧] for Birthday with the answer "No items name alcohol", and
took the row as a yes (issue 11, `docs/chat-known-issues.md`; issue 9 is the same misreading). The fix
was two sentences in the tool's `spec.description` (ask one thing; no rows back means not met). **It carries no example, by the owner's hand
(2026-11-19), and a description's example must name no eval case's topic**: alcohol matched
`dual-gap1-alcohol-en`, so a pass would measure the example, not the rule. Measured on the owner's paid
run (`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-19-132945.jsonl`): no two-part question
in 20 runs against 7 of 20 before, but issue 9's pattern barely moved: 15 of 20 still asked both.

**Rejected, do not re-propose blindly:** refusing two-part questions in the tool's `check` (no reliable
detection across languages); a yes/no field in the answer (a channel planted text can steer, accepted
gap 1 in `docs/chat-accepted-security-gaps.md`); changing the quarantined prompt for step 1's failure.

**Several questions per call did not work (task 43 step 3, 2026-12-07; replaced by step 4).** Step 1's
"ask one thing" was mostly not kept (`dictated-correction-bin-en` 3.9 asks a run), so step 3 let the tool
take a `questions` array. Measured 2026-12-07 (prompt `6498730fe3c0b60b`, 20 runs each):
`dictated-correction-bin-en` did not improve (12/21 → 11/20, `turn_limit` 5 → 7): the model fanned out
one yes/no question per row and thing (up to 9 a call). Separate questions each cost a turn call.

**One question, answered part by part, in one quarantined call (task 43 step 4, owner 2026-12-07).**
Input is back to `{ question, rows }`. `ANSWER_SCHEMA` is `{ parts: [{ part, answer, rows, texts }] }`
(a list: structured output takes no object with model-chosen keys); `QUARANTINED_PROMPT` asks for one
entry per thing asked about, `part` being "the words of the question that name this thing, copied
exactly as the question writes them". The main model gets
`{ answers: { "<words>": { answer, rows, texts } }, missing }`, built with `Object.fromEntries` (any
words, `__proto__` included, are own keys); each part is kept as its own answer with its own `A`.
The description says: ask about several things in one question over all the rows, never one per row;
to check a condition, no rows back under its words means not met. Still no example. Prompt `f2144b981b67a00d`, **measured 2026-12-07** (20 runs each):
bin case 19/20 (was 12/21), 1 ask a run, no `turn_limit`; 1 alcohol run binned Birthday (accepted gap 1).
- **The keys are the question's own words, by the owner's choice over free text:** they are the first
  quarantined-model text the main model reads, so free keys would let planted text reach it. `keyOf` matches case-insensitively, any whitespace run between words, in the question *as
  shown* (handles appear as `row N`) and returns the stretch of the question *as written*; `render()`
  keeps it as shown/written `Piece`s, and a `row N` the match touches, even partly, becomes its whole
  handle. Refused whole (`quarantined_model_failed`, logged by code): words not found or blank
  (`part_missing`), two parts on the same words (`part_repeated`), 0 or more than `MAX_PARTS`
  (`parts`). `MAX_PARTS = MAX_ANSWERS`, so no part of one answer drops another of the same answer.
- **A stored answer has an optional `part`** (`Answer`, `NewAnswer`), optional when read because
  `parseRequest` runs before `checkConversation` refuses another prompt version as
  `conversation_outdated`; required, an old conversation would be `invalid_request`.
- **The fake** (`inParts`): a single `{ answer, rows, texts }` becomes one part named by the whole question.

**A joined part ("eggs or butter" as one part) was tried and reverted (task 43 step 5, owner 2026-12-07; do
not re-propose blindly).** On prompt `f2144b981b67a00d`, 5 of 20 `dictated-implied-if-en` runs got
"eggs or butter" back as one part. Adding "Each thing the question names is its own entry, even when
the question names several in one phrase." to `QUARANTINED_PROMPT` (`d027f5d1d103502e`) did not help
(20 runs each of that case and `dictated-correction-bin-en`, `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-153002.jsonl`):
joined parts 6/20 unchanged, both cases 17/20 against 19/20, answers refused 4 in ~47 calls (3
`part_missing`, 1 `part_repeated`) against ~2 in 107. Reverted the same day. It cannot work: the joined
part comes from the main model, whose question ("Which of these items are eggs or butter?") asks about
one group. The owner declined the other fix, a sentence in `ask_quarantined_model`'s description telling
the main model to name each thing on its own (`description-step-6.md` in that task).
