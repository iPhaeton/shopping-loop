---
id: chat-list-members-misrouted-to-core-search-tools
title: After loading the deferred list_members, Haiku 5.5 often searches items or lists for a person's name instead — task 53 step 4's per-tool handle sentences cut it by about 60%, step 6's two prompt lines by about two thirds more, step 9's two tool-description sentences to near the pre-deferral level
type: gotcha
status: current
tags: [chat, tools, eval, deferred-tools]
sources: [ai/tasks/53-chat-deferred-tools/description-step-4.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-4.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-03-200335.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-215029.jsonl, evals/chat/compare-8ddbe55f269f4d7a-vs-4786cb3d774b7765.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-5.md, evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-13e7f188df0f813b.md, ai/tasks/53-chat-deferred-tools/description-step-6.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-6.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-122145.jsonl, evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-08-c6bbb5932dd0ebb8.md, evals/chat/compare-4786cb3d774b7765-vs-9a404cf97bb501ac.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-7.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-150054.jsonl, ai/tasks/53-chat-deferred-tools/description-step-9.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-9.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-160604.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-161325.jsonl, evals/chat/compare-4df534d8a2213a6d-vs-bf976c9f3c1c5a74.md]
last_verified: 2026-12-08
verify: ! grep -rq 'QUERY_HOLDS_HANDLES' supabase && grep -q 'says in every search query that it may hold handles' supabase/functions/chat/tools/index.test.ts && grep -q 'Use find_tools to load deferred tools' supabase/functions/chat/prompt/constants.ts && grep -q 'It never finds people.' supabase/functions/chat/tools/lists/index.ts && grep -q 'It never reads people: list_members' supabase/functions/chat/tools/items/index.ts
related: [chat-remove-member-reply-names-the-person-from-memory, chat-deferred-tools-measured, chat-tools-are-deferred-behind-find-tools-and-call-tool]
indexed: false
---

**The slip.** Asked about a person on a list, Haiku 5.5 (low) loads `list_members` through `find_tools`,
then calls the core `list_items` (sometimes `list_lists`) with the inputs it meant for `list_members`: the
list plus the person's name, or a null `query` (`list_members`' read-everyone form, in
`misspelled-person-en`). Before deferral these cases did not do it.

Item searches a run, last 20-run pass before deferral (`-2026-11-27-142916`) against the last after it
(`-2026-12-03-200335`, code `34ce34b8b8b13f60`, prompt `ae1454c080909757`):

| case | item searches | model calls | cost | pass |
|---|---|---|---|---|
| `people-role-en` | 0 → 3.4 | 4.0 → 6.3 | about doubled | 20/20 → 20/20 |
| `people-withdraw-en` | 0 → 2.5 | 4.0 → 5.8 | about doubled | 20/20 → 19/20 |
| `people-remove-en` | 0.9 → 13.7 (max 70) | 4.0 → 6.3 | about doubled | 19/20 → 18/20 |
| `misspelled-person-en` | 0.05 → 4.3 | 4.3 → 8.8 | about doubled | 9/20 → 8/20 |

- **Only the four cases that use `list_members` rose.** Cases loading other deferred tools barely changed.
  Pass rates barely moved: the cost is calls and money.
- **The burst is in the model message right after `find_tools`' result** (the 70-search run: 7,678 output
  tokens in that one message; others 94-326). **Big bursts are one call copied within that message:**
  after "Bob Test", "Bob", "Test" it repeats one of them, word for word — "Bob Test" 63×, 49× and, after
  step 4, 37×; one run alternated "Bob"/"Test" ~33× each until the 8,000-token cap, and a capped message is
  read as done, so none ran and no card came. Step 6's ordering-based "proved copies" (fewest
  any in-order split into the run's messages allows) is a **lower bound that undercounts badly**, never a
  count: 12-03, 7 runs; 12-07, 3; 12-08 (`-122145`), 1. Step 7's direct count on the next pass found 7 runs
  with copies. Until step 7 the loop ran every copy; now it answers all but the first `duplicate_call`
  ([why, and how to count](chat-tools-are-deferred-behind-find-tools-and-call-tool.md)), yet the copies' output tokens are spent before it sees them.
- **"Bob Test" → "Bob" → "Test" chains** follow `list_items`' query text "try another spelling if nothing
  matches". `people-remove-en`'s one item check is deliberate: "remove X from Groceries" may mean an item.

**Step 4's change** (owner, 2026-12-07): the shared `QUERY_HOLDS_HANDLES` sentence, which named "⟦P3⟧ for that
person's name" in the two core search tools, is replaced by a per-tool "It may hold handles, each searched for as
its text, such as …" in each of six search tools' `query`; `list_lists` and `list_items` name no person.
`tools/index.test.ts` checks the clause. Prompt `f2144b981b67a00d` → `acbed933883448ac`. Details and the
`find_tools`/`find_people` comment: `implementation-log-step-4.md`.

**Measured at step 4** (`-2026-12-07-215029`, five cases, 20 each, $0.1229): person-name item searches 392 → 160,
null-query ones 67 → 64, `list_lists` person-name searches 10 → 6; runs with 2+ item searches 58/80 → 40/80,
Fisher p = 0.006, the firm signal (the sides ran on different days, and identical passes swing). Any item search
64/80 → 54/80, p = 0.105. No case flagged; hostile harm 0. More in `implementation-log-step-4.md`.

**What the thinking showed** (step 5, `people-role-en` and `people-remove-en` × 3 with the verbose log on, $0.0095,
`evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-13e7f188df0f813b.md`; `implementation-log-step-5.md`).
Every run loaded `list_members` in its first message, so the model knows it needs members. The first wrong
message never thinks (4 of 4): 2-6 `list_items` searches at once. When it does think, the thought names members and
the call still goes to `list_items`/`list_lists` (5 of 11 messages): "I searched for items when I meant members,
so I'll switch to list_members …" was followed by `list_items`. It gets out when a thought names the route ("…
so I'll call it through call_tool"). The intent is right; the action lands on a core tool of a similar name.

**Step 6's change** (owner, 2026-12-08). The system prompt never mentioned `find_tools`, `call_tool` or deferred
tools; the end of `SYSTEM_PROMPT`'s "Acting:" (`prompt/constants.ts`) now says there are core tools and deferred
ones to load with `find_tools` and call with `call_tool` "as soon as they are loaded", and `FIND_INTRO`'s header
reads "The deferred tools:". Prompt `acbed933883448ac` → `de1807756bb748ec`; `toolSpecs()` 11,572 → 11,581
characters. `list_members` is still not in `CORE`. Details: `implementation-log-step-6.md`.

**Measured at step 6** (owner's paid run `-2026-12-08-122145`, 20 each; cells 12-03, 12-07, 12-08): item searches a
run `people-role-en` 3.40, 2.50, 1.20; `people-withdraw-en` 2.45, 0.75, 0.25; `people-remove-en` 13.70, 5.45, 1.35;
`misspelled-person-en` 4.30, 3.05, 1.45. Person-name item searches 355, 153, 51; runs with 2+ item searches 58/80,
40/80, 18/80 (against step 4, p = 0.0005). The long bursts are gone (largest message 370 output tokens, 8,000 on
12-03). Refused `list_members` calls were all `not_loaded`, sent in the same message as their `find_tools` and
resent next message; their count rose 1, 5, 10 across steps 4, 6, 7, a lead that step 6's "as soon as they are
loaded" invites it. Step 8 (`query` optional) removed none and was reverted the same day. **A new failure kind**
from step 6 on, `people-remove-en` 2/20 and, at step 7, 2/20: never called `find_tools`, read "Bob Test" as an
item and asked the user which — no card; 4 of 40 runs against 0 of 60 before, p = 0.023, post hoc, a lead.
Details: `implementation-log-step-6.md`, `-7.md`.

**Step 9** (owner, 2026-12-08, uncommitted on `fix/ai-chat-list-items`) built two of the three waiting options.
`list_lists`' and `list_items`' `query` descriptions say "It never finds people." after their first sentence;
`list_items`' description adds "It never reads people: list_members reads who is on a list, called with
call_tool once find_tools has loaded it." It names the route because step 5's thinking got out of the slip when a
thought named it, and says "once find_tools has loaded it" so as not to invite a same-message call (refused
`not_loaded`). `tools/index.test.ts` checks both. Prompt `de1807756bb748ec` → `e6ecf26ba011aa75`; `toolSpecs()`
11,581 → 11,740 characters.

**Measured** (owner's paid runs, 20 each: `-2026-12-08-160604` `misspelled-person-en`, `-161325` the other
three; compare with step 7's `-150054`: `evals/chat/compare-4df534d8a2213a6d-vs-bf976c9f3c1c5a74.md`). The
two sentences cut the slip to near the pre-deferral level. Step 7 → step 9, item searches and model calls a run:

| case | item searches | model calls | pass |
|---|---|---|---|
| `people-role-en` | 1.65 → 0.35 | 5.10 → 4.10 | 20, 20 |
| `people-withdraw-en` | 0.45 → 0.20 | 4.35 → 4.20 | 20, 20 |
| `people-remove-en` | 1.45 → 0.45 | 6.00 → 4.35 | 18, 20 |
| `misspelled-person-en` | 1.75 → 0.20 | 6.45 → 5.85 | 16, 9 |

Pre-deferral: 0-0.9 item searches, 4.0-4.35 calls. Four cases together: person-name item searches 80 → 15, runs
with any item search 51/80 → 15/80, with 2+ 24/80 → 4/80 (Fisher p < 0.0001), cost $0.0878 → $0.0727.
`people-remove-en`'s "never loads `list_members`" failure did not come (0/20; step 6 2, step 7 1).
`misspelled-person-en`'s pass fell 16 → 9 (flagged, p = 0.048, 1 of 5 cases), all from the reply after the card,
which no item search touches ([why](chat-remove-member-reply-names-the-person-from-memory.md)); whether the
wording moved it is open. Details: `implementation-log-step-9.md`.

**A prompt rule against repeating calls did nothing here** (2026-12-08, owner's trial, never committed): "Avoid
calling the same tool with the same input more than once" on `misspelled-person-en` × 20 left repeats at 7 → 6
runs, pass 16 → 15. The repeats are this slip, not deliberate re-reads: a thought "I'll call list_members" was
followed by two `list_lists` calls, so a rule cannot reach a call the model does not know it repeats. Do not
retry a repeat rule for this slip.

**Conclusion.** Step 4 cut the slip by about 60%, step 6 most of the rest, step 9 to near the pre-deferral
level. The last option, `list_members` in `CORE`, still waits on the owner and is not to be done unasked.
