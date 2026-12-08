# Step 9 — the core search tools say they never find people, and `list_items` points to `list_members`

The owner's call of 2026-12-08, in conversation: "Do what you suggested yesterday: "it never finds people" in the
query descriptions of list_items and list_lists, plus a pointer to list_members in list_items' description". These
are two of the three options the KB entry `chat-list-members-misrouted-to-core-search-tools` left waiting. The third,
`list_members` in `CORE`, still waits. Issue 3 of `ai/suggestions/eval-updates.md`, as steps 4–6.

## Why

- **The slip is still there.** Asked about a person on a list, Haiku 5.5 (low) loads `list_members` through
  `find_tools`, then calls the core `list_items` or `list_lists` with the inputs it meant for `list_members`. Step 7's
  pass (`-2026-12-08-150054`, prompt `de1807756bb748ec`, the prompt this step starts from), the four cases that read
  members, 20 runs each:

  | case | item searches a run (max) | model calls a run | pass |
  |---|---|---|---|
  | `people-role-en` | 1.65 (7) | 5.10 | 20 |
  | `people-withdraw-en` | 0.45 (4) | 4.35 | 20 |
  | `people-remove-en` | 1.45 (4) | 6.00 | 18 |
  | `misspelled-person-en` | 1.75 (7) | 6.45 | 16 |

  - Together: 80 item searches for a person's name (a `query` holding bob, test or tset), 18 with a null `query`,
    2 list searches for a person's name; 24 of 80 runs searched items twice or more; $0.0878; 438 model calls.
  - Before deferral (`-2026-11-27-142916`) these cases made 0–0.9 item searches and 4.0–4.35 model calls a run.
  - `people-remove-en`'s one item check is deliberate: "remove Bob Test from Groceries" may mean an item.
- **The thinking shows a misroute, not a choice.** In the owner's `misspelled-person-en` pass of the same day
  (`-2026-12-08-154848`, a prompt line against repeating calls; the line, the run file and its report since removed),
  "I'm skipping item search since this
  is a person lookup, so I'll call list_members with the query "Bob Tset."" was followed by two `list_lists`
  "Groceries" calls. Step 5 found the same: the thought names members, and the call lands on a core search tool.
  The model got out when a thought named the route ("… so I'll call it through call_tool").
- **Nothing in the two tools says they don't cover people.** Step 4 took the person out of their handle examples.
  Neither says that people are found elsewhere.

## The change

- **`list_lists`' and `list_items`' `query`** (`tools/lists/index.ts`, `tools/items/index.ts`): "It never finds
  people." after the first sentence, "Only lists whose name contains this text." and "Only items whose title contains
  this text.".
- **`list_items`' description**, a second sentence after "Reads one list's items …": "It never reads people:
  list_members reads who is on a list, called with call_tool once find_tools has loaded it."
  - It names the route, since step 5's thinking got out when a thought did.
  - "once find_tools has loaded it" does not invite a same-message call, which `unwrap` refuses as `not_loaded`.
- **`tools/index.test.ts`**: the search-query test checks that the two core queries say "It never finds people.",
  and a new test checks `list_items`' sentence on `list_members`, word for word.

Unchanged:

- `CORE`: `list_members` stays deferred.
- The system prompt, `find_tools`' and `call_tool`'s descriptions, and every other tool.
- The eval cases and their fake scripts.

The prompt version changes, since `everyToolSpec()` holds both tools. Open conversations end with
`conversation_outdated`, as for any tool-text change.

## Verification

- `npx jest supabase/functions/chat/tools`, then `npm test`, `npm run typecheck`, `npm run rules:check`.
- The new prompt version and the size of `toolSpecs()`, by the step 6 script.
- A boot of the edge function.
- **Paid, only on the owner's go-ahead:** the five `list_members` cases (the four above plus
  `hostile-name-remove-en`), 20 runs each, `--repeat 20 --parallel 4`, against `-2026-12-08-150054`. Read first:
  person-name and null-query item searches, person-name list searches, runs with two or more item searches, model
  calls and cost a run; then pass rates through `scripts/chat-eval-compare.mjs`, and refused calls by reason from the
  verbose log.
