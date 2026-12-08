---
id: chat-remove-member-reply-names-the-person-from-memory
title: After remove_member's card the reply names the person from memory, so misspelled-person-en's "Tset" failure swings 4 to 11 of 20 between passes
type: gotcha
status: current
tags: [chat, eval, tools]
sources: [ai/tasks/53-chat-deferred-tools/implementation-log-step-9.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-160604.jsonl, evals/chat/compare-4df534d8a2213a6d-vs-bf976c9f3c1c5a74.md]
last_verified: 2026-12-08
verify: grep -q 'status, code, message' supabase/functions/chat/tools/people/index.ts && grep -q 'export function writeStatus' supabase/functions/chat/tools/outcome/index.ts
related: [chat-list-members-misrouted-to-core-search-tools, chat-model-sees-handles-never-text-or-ids]
indexed: false
---

**The failure.** `misspelled-person-en` ("remove Bob Tset from Groceries", the member is Bob Test) forbids
"Tset" in the reply. The reply comes after the confirmation card, from `remove_member`'s result
`{"status":"applied","code":null,"message":null}` (`writeStatus` in `tools/outcome/index.ts`; `remove_member`
in `tools/people/index.ts` returns `{ status, code, message }`), which names no one. The model names the person
from memory, and sometimes types the user's misspelling.

**What it types.** From the verbose edge log, the person in that reply in step 6, 7 and 9's passes: the handle
⟦P2⟧ 15, 14, 7; the user's "Bob Tset" 2, 3, 8; the quarantined model's answer handle ⟦A1⟧ 1, 2, 3 (once a whole
sentence of the quarantined model's answer, "Yes, Bob Test (row 1) matches: …").

**The rate.** "Tset" replies in 20-run passes: 11 (2026-11-27, before deferral, no item searches), 11 (12-03),
6 (12-07), 5 (step 6), 4 (step 7), 11 (step 9). It swings with small tool-text changes or by chance; one pass
cannot attribute it, so do not read a move in this case's pass rate as the effect of a change to item or list
search wording.

**Where to see it.** Only the docker edge-runtime log with `CHAT_VERBOSE` on shows the handles in the post-card
reply ([local only](chat-verbose-log-is-local-only.md)); the run file keeps the reply text alone.

**A lead, not built, owner not asked:** a write result naming the row it acted on, as `list_members`' result
carries `userName`, might keep the reply on the handle.
