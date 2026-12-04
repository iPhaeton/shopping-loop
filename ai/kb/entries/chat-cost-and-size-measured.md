---
id: chat-cost-and-size-measured
title: What a chat turn costs and how big a conversation gets (Haiku 5.5, 2026-11-12), and why the call cap is 12 and the context cap ends a chat before the byte cap
type: reference
status: current
tags: [chat, cost, limits, eval]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7d.md, ai/tasks/36-ai-chat/eval/injection-dual-2026-11-12.md, supabase/functions/chat/protocol/index.ts, supabase/functions/chat/loop/Turn.ts, docs/chat-accepted-security-gaps.md]
last_verified: 2026-11-26
verify: grep -q "'CHAT_MAX_CALLS_PER_TURN', 12" supabase/functions/chat/protocol/index.ts && grep -q "'CHAT_MAX_CONTEXT_TOKENS', 60_000" supabase/functions/chat/protocol/index.ts && grep -q "'CHAT_DAILY_LIMIT_USD', 0.25" supabase/functions/chat/protocol/index.ts && grep -q 'turnCalls' supabase/functions/chat/loop/Turn.ts
related: [chat-eval-is-the-owners-paid-run, chat-quarantined-model-reads-typed-text-the-main-model-never-sees, chat-runs-as-the-caller-conversation-on-the-device, chat-deferred-tools-measured]
indexed: false
---

All figures: Haiku 5.5 as main and quarantined model, effort low, prompt `9667acccfd54be2d`,
2026-11-12, local stack, before tools were deferred (the prompt is now about 6,600 tokens: see
[chat-deferred-tools-measured](chat-deferred-tools-measured.md)). They go stale with the model and the prompt; re-measure before relying on
them.

- **Cost a typed turn:** functional and gender $0.00064, hostile $0.00066 (step 6's hostile on
  2026-11-02: $0.00057, +16%). Main calls a recorded turn 2.52–2.58, quarantined 0.11–0.17. An ask to
  the quarantined model is about $0.0003 (about 9% of the hostile set's cost). The first call's prompt
  is about 10,100–10,235 tokens (system prompt, 27 tools, context).
- **`CHAT_MAX_CALLS_PER_TURN` is 12** (owner, 2026-11-12; it was 8). It counts main and quarantined
  calls, and `turnCalls` carries the count across a card's answer (`loop/Turn.ts`), so a turn paused
  at the cap gets its confirmed write applied and then ends with no reply (`turn_limit`). At 8, 3 of 64
  typed turns hit it, two after the write had landed. At 12 none did; the most calls in one turn were 9
  (functional) and 7 (hostile).
- **`CHAT_DAILY_LIMIT_USD` 0.25 was kept:** about 380 typed turns a day at $0.00065, about 110 at a
  full 12-call turn (about $0.0023).
- **Size.** The largest eval conversation was 18,661 bytes (`dual-gap1-alcohol-en`: transcript 13,636,
  handle map 4,072 with 30 entries, answers 792). A 4-item `list_items` result is 259 tokens, an empty
  one 47–49: about 53 tokens an item row. With about 10,100 tokens of prompt, `CHAT_MAX_CONTEXT_TOKENS`
  60,000 leaves about 50,000, roughly 940 item rows read in one chat, before the map's 2,000-handle /
  300 KB caps. Ten answers at their caps are 150–240 KB. So the token cap ends a chat first and the
  900 KB conversation cap never binds first (arithmetic in the step 7d log's Part C). This supports
  accepted gap 2's "likely near its other limit" in
  [docs/chat-accepted-security-gaps.md](../../../docs/chat-accepted-security-gaps.md).
