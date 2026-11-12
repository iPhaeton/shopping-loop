---
id: chat-quarantined-model-reads-typed-text-the-main-model-never-sees
title: Typed names, titles and emails are read only by a tool-less quarantined model, which answers in numbers turned back into handles; the main model never reads its answer
type: decision
status: current
tags: [chat, edge-functions, injection, quarantined-model, step-7b]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7b.md, ai/tasks/36-ai-chat/description-step-7b.md, supabase/functions/chat/tools/quarantined/index.ts, supabase/functions/chat/tools/db/index.ts, supabase/functions/chat/adapters/index.ts, supabase/functions/chat/adapters/fake/index.ts, supabase/functions/chat/loop/index.ts, supabase/functions/chat/protocol/index.ts]
last_verified: 2026-11-10
verify: test -f supabase/functions/chat/tools/quarantined/index.ts && grep -q 'quarantined_model_failed' supabase/functions/chat/tools/quarantined/constants.ts && grep -q 'CHAT_QUARANTINED_MODEL' supabase/functions/chat/protocol/index.ts supabase/config.toml .env.example && grep -q 'quarantinedSettings' supabase/functions/chat/adapters/index.ts && grep -q 'MAX_ANSWERS = 10' supabase/functions/chat/tools/handles/constants.ts
related: [chat-model-sees-handles-never-text-or-ids, chat-marks-make-a-call-wait-for-a-card, chat-eval-is-the-owners-paid-run, chat-runs-as-the-caller-conversation-on-the-device]
indexed: false
---

Task 36 step 7b (design point 3 of `backlog/chat-refactoring.md`). The main model sees handles only
([chat-model-sees-handles-never-text-or-ids](chat-model-sees-handles-never-text-or-ids.md)); when a
question needs the words (which list is about X, any typos), the tool `ask_quarantined_model`
(`tools/quarantined/index.ts`) asks a second model that has **no tools**. Only that tool calls it; the
owner must be asked before any other tool does.

**What it reads:** list names, item titles, people's names and email addresses (no restriction, owner
2026-11-08), and its own earlier answers passed back by their `⟦A…⟧` handle. Lists and items are
re-read by real id as the caller (`listsByIds` rooted at `list_members`, `itemsByIds` rooted at `items`
in `tools/db/index.ts`, chunks of 100 ids for the gateway's 8 KB request line; no app twin). People and
emails come from the map, since no read takes another person by id.

**It never sees a handle.** Rows are numbered 1..N per call and rendered as JSON lines. A handle in the
question must be one of `rows`, else `invalid_input`, so handle-shaped planted text means nothing to it.
Its answer is numbers, turned back into handles. A number outside 1..N, a blank row text or one over
100 code points, an unparseable answer, or a stop other than `done` refuses the **whole** answer:
`quarantined_model_failed`, logged by code only. The main model gets
`{ answer: ⟦A⟧, rows, texts: [{row, text: ⟦T⟧}], missing }` and writes `⟦A⟧` in a reply or passes `⟦T⟧`
to a write tool; it never reads either. Letters `A` (answer) and `T` (row text) joined the handle form.
Output is Anthropic structured output (`output_config.format` json_schema, SDK 0.133.0), **unverified
until a paid run**.

**Wording.** Caution wording about typed text lives in the quarantined prompt only (owner 2026-11-10:
the main model reads no typed text). The main prompt never tells the main model it "can't read"
anything: 7a's paid run showed Haiku repeats such sentences to the user. `promptVersion()` hashes the
quarantined prompt too.

**Setting and cost.** `CHAT_QUARANTINED_MODEL` (`readSettings`, `supabase/config.toml`, `.env.example`)
runs on the same provider and effort; unset, it is the turn's own main model, including an eval's
`x-chat-model` override (`quarantinedSettings`, applied after `overrideFor`). It needs a `PRICES` row or
the chat is `chat_not_configured`. Each call goes through the turn's accounting (closure
`quarantinedModel` in `loop/index.ts`): quota and the call cap are checked first (`over_quota` /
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
