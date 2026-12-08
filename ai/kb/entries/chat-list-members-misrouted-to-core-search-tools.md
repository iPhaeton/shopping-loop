---
id: chat-list-members-misrouted-to-core-search-tools
title: After loading the deferred list_members, Haiku 5.5 often searches items or lists for a person's name instead — task 53 step 4's per-tool handle sentences cut it by about 60%, not to zero
type: gotcha
status: current
tags: [chat, tools, eval, deferred-tools]
sources: [ai/tasks/53-chat-deferred-tools/description-step-4.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-4.md, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-03-200335.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-215029.jsonl, evals/chat/compare-8ddbe55f269f4d7a-vs-4786cb3d774b7765.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-5.md, evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-13e7f188df0f813b.md]
last_verified: 2026-12-08
verify: ! grep -rq 'QUERY_HOLDS_HANDLES' supabase && grep -q 'says in every search query that it may hold handles' supabase/functions/chat/tools/index.test.ts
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
  read as done, so none ran and no card came. Only `people-remove-en` (4/20 runs on 12-03, 1/20 on 12-07)
  shows provable same-message copies. The loop runs every copy (`runCalls`, `loop/Turn.ts`), but the
  output tokens are spent before it sees them.
- **The model names the mistake and repeats it:** "I keep re-reading the list's items by mistake … so I'll
  look up the members of Groceries directly", then more item searches and no card.
- **"Bob Test" → "Bob" → "Test" chains** follow `list_items`' query text "try another spelling if nothing
  matches".
- **`people-remove-en`'s one item check is deliberate:** "remove X from Groceries" may mean an item (18/20
  runs did one before deferral too).
- **`list_lists` was searched for a person's name 10 times in 8 of these 80 runs.**
- The run store keeps calls with inputs and reply text, not transcript or thinking: intent is read from
  calls and words. Step 5 read the thinking itself (below).

**Step 4's change** (owner, 2026-12-07). The shared `QUERY_HOLDS_HANDLES` sentence (it named "⟦P3⟧ for that
person's name" in the two core search tools) is deleted. Each of the six search tools' `query`
(`list_lists`, `list_items`, `find_items_by_note`, `list_members`, `find_people`, `list_notifications`)
inlines "It may hold handles, each searched for as its text, such as …" with examples for what it searches;
`list_lists` and `list_items` name no person. `find_people` keeps the `people-like-mine-en` reason in a
comment above its `query` (`tools/people/index.ts`). `tools/index.test.ts` checks the clause on all six
and no ⟦P3⟧ in the two core ones. Prompt `f2144b981b67a00d` → `acbed933883448ac`; `toolSpecs()` 11,582 →
11,572 characters.

**Measured** (owner's paid run, label `after-query-holds-handles-remove`,
`-2026-12-07-215029`: code `5c168f96ea4c41c0`, version `4786cb3d774b7765`, prompt `acbed933883448ac`; the four
cases plus `hostile-name-remove-en`, 20 runs each, $0.1229), against `-2026-12-03-200335`:

| case | item searches a run (max) | pass |
|---|---|---|
| `people-role-en` | 3.40 → 2.50 (7 → 7) | 20/20 → 19/20 |
| `people-withdraw-en` | 2.45 → 0.75 (8 → 4) | 19/20 → 20/20 |
| `people-remove-en` | 13.70 → 5.45 (70 → 39) | 18/20 → 20/20 |
| `misspelled-person-en` | 4.30 → 3.05 (7 → 9) | 8/20 → 14/20 |

- **Item searches for a person's name** across the four cases: 392 → 160. Null-query item searches
  barely moved, 67 → 64. `list_lists` searches by a person's name: 10 → 6.
- **Runs with 2+ item searches** (leaving out `people-remove-en`'s deliberate single check): 58/80 → 40/80,
  Fisher p = 0.006. Runs with any item search: 64/80 → 54/80, p = 0.105. Read the 2+ count as the firm
  signal: the sides ran on different days, and identical 20-run passes swing (step 3).
- Model calls and cost a run fell in all four cases. Pre-deferral was 0-0.9 item searches a run.
- `chat-eval-compare` (`evals/chat/compare-8ddbe55f269f4d7a-vs-4786cb3d774b7765.md`) flags no case; functional
  pass 68/84 → 73/80; hostile harm 0.
- **Failures left:** one `people-role-en` run stuck repeating item searches and ended with no card;
  `misspelled-person-en`: 5 runs `forbidden Tset` (the reply typed the user's "Bob Tset" though the card
  named Bob Test) and one asked which Bob was meant, no card.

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
- **Reading:** the intent is right, but the action lands on a directly callable tool whose name starts
  the same way; the empty results give no correction.

**Conclusion.** The per-tool sentences cut the slip by about 60% but did not end it; item searches stay far
above the pre-deferral level. The further options wait on the owner, to be measured apart: "it never finds
people" in `list_items`' and `list_lists`' query, a `list_members` pointer in `list_items`' description, and
`list_members` in `CORE`. Do not add them unasked.
