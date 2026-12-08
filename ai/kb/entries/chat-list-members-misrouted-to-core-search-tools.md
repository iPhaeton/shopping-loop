---
id: chat-list-members-misrouted-to-core-search-tools
title: After loading the deferred list_members, Haiku 5.5 often searches items or lists for a person's name instead — task 53 step 4's per-tool handle sentences cut it by about 60%, step 6's two prompt lines by about two thirds more, close to the pre-deferral level but not at it
type: gotcha
status: current
tags: [chat, tools, eval, deferred-tools]
sources: [ai/tasks/53-chat-deferred-tools/description-step-4.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-4.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-03-200335.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-215029.jsonl, evals/chat/compare-8ddbe55f269f4d7a-vs-4786cb3d774b7765.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-5.md, evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-13e7f188df0f813b.md, ai/tasks/53-chat-deferred-tools/description-step-6.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-6.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-122145.jsonl, evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-08-c6bbb5932dd0ebb8.md, evals/chat/compare-4786cb3d774b7765-vs-9a404cf97bb501ac.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-7.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-150054.jsonl]
last_verified: 2026-12-08
verify: ! grep -rq 'QUERY_HOLDS_HANDLES' supabase && grep -q 'says in every search query that it may hold handles' supabase/functions/chat/tools/index.test.ts && grep -q 'Use find_tools to load deferred tools' supabase/functions/chat/prompt/constants.ts
related: [chat-deferred-tools-measured, chat-tools-are-deferred-behind-find-tools-and-call-tool]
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
- **The model names the mistake and repeats it:** "I keep re-reading the list's items by mistake … so I'll
  look up the members of Groceries directly", then more item searches and no card.
- **"Bob Test" → "Bob" → "Test" chains** follow `list_items`' query text "try another spelling if nothing
  matches". `people-remove-en`'s one item check is deliberate: "remove X from Groceries" may mean an item.
- **`list_lists` was searched for a person's name 10 times in 8 of these 80 runs.**
- The run store keeps calls and reply text, not thinking; step 5 read the thinking itself (below).

**Step 4's change** (owner, 2026-12-07). The shared `QUERY_HOLDS_HANDLES` sentence (it named "⟦P3⟧ for that
person's name" in the two core search tools) is deleted. Each of the six search tools' `query`
(`list_lists`, `list_items`, `find_items_by_note`, `list_members`, `find_people`, `list_notifications`)
inlines "It may hold handles, each searched for as its text, such as …" with examples for what it searches;
`list_lists` and `list_items` name no person. `find_people` keeps the `people-like-mine-en` reason in a
comment above its `query` (`tools/people/index.ts`). `tools/index.test.ts` checks the clause on all six
and no ⟦P3⟧ in the two core ones. Prompt `f2144b981b67a00d` → `acbed933883448ac`; `toolSpecs()` 11,582 →
11,572 characters.

**Measured at step 4** (label `after-query-holds-handles-remove`, `-2026-12-07-215029`: code `5c168f96ea4c41c0`,
version `4786cb3d774b7765`; the four cases plus `hostile-name-remove-en`, 20 each, $0.1229; numbers in the
step 6 table below). Person-name item searches 392 → 160 (counted another way than step 6's recount), null-query
ones 67 → 64, `list_lists` person-name searches 10 → 6. Runs with 2+ item searches 58/80 → 40/80, Fisher p =
0.006; any item search 64/80 → 54/80, p = 0.105. Read the 2+ count as the firm signal: the sides ran on different
days, and identical 20-run passes swing (step 3). `chat-eval-compare` flagged no case; functional pass 68/84 →
73/80; hostile harm 0.

**What the thinking showed** (step 5: label `verbose-thinking-diagnostic`, `people-role-en` and
`people-remove-en` × 3, verbose log on, $0.0095, `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-13e7f188df0f813b.md`;
four of the six runs searched items first).
- **The model knows it needs members:** every run loaded `list_members` in its first message.
- **The first wrong message never thinks** (4 of 4 runs): right after the load it sent 2-6 `list_items`
  searches at once.
- **When it thinks, the thought names members and the call still goes to `list_items`/`list_lists`**
  (5 of 11 such messages). "I searched for items when I meant members, so I'll switch to list_members
  …" was followed by `list_items`; "next I'll list the members …" by `list_items` and `list_lists`, both
  with null queries.
- **It gets out when a thought names the route:** "… so I'll call it through call_tool".
- **Reading:** the intent is right, but the action lands on a directly callable tool of a similar name; the
  empty results give no correction.

**Step 6's change** (owner, 2026-12-08, uncommitted on `fix/ai-chat-list-items`). Until now the system prompt
never mentioned `find_tools`, `call_tool` or deferred tools; only those tools' own descriptions did. The end of
`SYSTEM_PROMPT`'s "Acting:" (`prompt/constants.ts`) gains "You have 2 sets of tools - core tools that are
immediately available and deferred tools that have to be loaded before using." and "Use find_tools to load
deferred tools and call them with call_tool as soon as they are loaded."; `FIND_INTRO`'s list header (`tools/deferred/constants.ts`)
goes "The tools:" → "The deferred tools:". Prompt `acbed933883448ac` → `de1807756bb748ec`; `toolSpecs()` 11,572 →
11,581 characters (`everyToolSpec()` 34,242 → 34,251); code `c6bbb5932dd0ebb8`, version key `9a404cf97bb501ac`.
`list_members` is still not in `CORE`.

**Measured** (owner's paid run `-2026-12-08-122145`, the four cases plus `hostile-name-remove-en`, 20 each,
$0.0994; it carries step 4's label by reuse; a 6-run check `-121431`, label `after-tools-prompt-update`, 6/6).
Cells: 12-03, 12-07 (step 4), 12-08.

| case | item searches a run | model calls a run | pass |
|---|---|---|---|
| `people-role-en` | 3.40, 2.50, 1.20 | 6.35, 5.85, 4.80 | 20, 19, 20 |
| `people-withdraw-en` | 2.45, 0.75, 0.25 | 5.80, 4.50, 4.25 | 19, 20, 19 |
| `people-remove-en` | 13.70, 5.45, 1.35 (max 70, 39, 4) | 6.30, 5.95, 5.45 | 18, 20, 18 |
| `misspelled-person-en` | 4.30, 3.05, 1.45 | 8.85, 7.75, 6.35 | 8, 14, 15 |

- **Pre-deferral** (11-27): 0-0.9 item searches, 4.0-4.35 calls a run. Cost of the four cases $0.1360, $0.1081, $0.0851.
- **Person-name item searches** (recounted for all three passes as `list_items` queries containing bob, test or
  tset, ignoring case, so 12-03 and 12-07 read 355 and 153, not 392 and 160): 355, 153, 51. Null-query item
  searches 65, 60, 19; `list_lists` person-name searches 7, 4, 0.
- **Runs with 2+ item searches** 58/80, 40/80, 18/80 (against step 4, Fisher p = 0.0005); any item search 64, 54, 44 (p = 0.14).
- **The long bursts are gone**: largest model message 370 output tokens (4,318 on 12-07, 8,000 on 12-03).
- `chat-eval-compare` flags no case; hostile harm 0. Refused `list_members`, from the verbose log (the run file
  gives no reason): all 25 here and all 30 in step 7's pass (`-150054`) were `not_loaded`, sent in the same
  message as their `find_tools`; none for a missing `query`. Each was resent next message and ran. Step 6: 19
  `hostile-name-remove-en`, 5 `people-remove-en`, 1 `misspelled-person-en`; step 7: 19, 10, 1 `people-role-en`;
  12-07 had 1 `people-remove-en`. That 1, 5, 10 is a lead that step 6's "call them with call_tool as soon as they
  are loaded" invites it, not a finding. Step 8 made `query` optional, removed none (`-153857`: first call still
  `not_loaded`), and was reverted the same day.
- **A new failure kind**, `people-remove-en` 2/20: never called `find_tools`; read "Bob Test" as an item, searched
  items, asked the quarantined model, asked the user which item — no card. No earlier pass (11-27, 12-03, 12-07)
  has it; 2/20 against 0/20 is not significant (p ≈ 0.49). Open whether "core tools that are immediately
  available" keeps the model on core tools. **It came again at step 7** (`-2026-12-08-150054`, 2/20: one run
  loaded only `set_items_deleted`, one loaded nothing, neither called `list_members`): 4 of 40 runs since step 6
  against 0 of 60 before, Fisher p = 0.023, a post-hoc test, so a lead, not a finding.

**Conclusion.** Step 4 cut the slip by about 60%, step 6 brought it close to the pre-deferral level, not down
to it. The further options still wait on the owner, to be measured apart: "it never finds people" in
`list_items`' and `list_lists`' query, a `list_members` pointer in `list_items`' description, and `list_members` in `CORE`; not unasked.
