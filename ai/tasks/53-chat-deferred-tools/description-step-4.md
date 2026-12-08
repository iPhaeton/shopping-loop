# Step 4 — each search tool says in its own words that its `query` takes handles

The owner's call of 2026-12-07, in conversation, on `ai/suggestions/eval-updates.md` issue 3 ("When the user asks
about people on lists, the model looks for items by people names"). The owner chose this as the first change:
"Instead of sharing QUERY_HOLDS_HANDLES in many tools, each tool needs its own phrase. Delete QUERY_HOLDS_HANDLES
afterwards." The agent drafted the six phrases; the owner approved them in the plan. Asked whether this step
should also carry the people/items distinction, the owner chose the phrases alone.

## What happens

Asked about a person on a list, Haiku searches the list's items (`list_items`), and at times the user's lists
(`list_lists`), for the person's name before it calls `list_members`.

Item searches a run. Before is the last 20-run pass before deferral,
`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl`. After is the last 20-run pass of
these cases, `…-2026-12-03-200335.jsonl` (code `34ce34b8b8b13f60`, prompt `ae1454c080909757`):

| case | item searches a run | model calls a run | cost a run | pass |
|---|---|---|---|---|
| `people-role-en` | 0 → 3.4 | 4.0 → 6.3 | $0.0008 → $0.0014 | 20/20 → 20/20 |
| `people-withdraw-en` | 0 → 2.5 | 4.0 → 5.8 | $0.0008 → $0.0011 | 20/20 → 19/20 |
| `people-remove-en` | 0.9 → 13.7 (max 70) | 4.0 → 6.3 | $0.0009 → $0.0022 | 19/20 → 18/20 |
| `misspelled-person-en` | 0.05 → 4.3 | 4.3 → 8.8 | $0.0010 → $0.0021 | 9/20 → 8/20 |

- **Only the cases that use `list_members` do it.** Of the cases in both runs, these four are the only ones whose
  item searches rose by more than 0.3 a run (the next is `refusals-binned-item-rename-en`, 2.0 → 2.3). Cases loading
  other deferred tools (`find_people`, `rename_item`, `list_notifications`, …) barely changed.
- **The inputs are `list_members`' own.** A list and the person's name, or, in `misspelled-person-en`, a null
  `query`: `list_members`' read-everyone form.
- **The burst follows the load.** It comes in the model message right after `find_tools` returns
  `list_members`' definition. In the 70-search run that one message had 7,678 output tokens; the others had 94–326.
- **The model knows.** "I keep re-reading the list's items by mistake, which doesn't help. The person is a list
  member, so I'll look up the members of Groceries directly." The same run then searched items again and ended
  with no card. "Now I'll check the members of Groceries for Bob Tset" was followed by item searches.
- **Not every search is a slip.** "Remove Bob Test from Groceries" may mean an item. `people-remove-en` checked
  items once in 18 of 20 runs before deferral, and some runs still say so ("No item called Bob Test is on
  Groceries, so I'll check whether Bob Test is a member").
- **The chains repeat because `list_items`' `query` says "try another spelling if nothing matches".** That
  gives "Bob Test", then "Bob", then "Test".
- **Person names in `list_lists`:** 10 searches in 8 of these cases' 80 runs.

One reading the owner acted on: `list_members` is the only deferred tool that does the job of a core one,
searching one list by a name with the same inputs. The two core search tools' `query` descriptions also say they
search a person's name, through the shared sentence `QUERY_HOLDS_HANDLES` (`tools/schema/constants.ts`): "It may
hold handles, each searched for as its text, such as ⟦P3⟧ for that person's name or ⟦A3⟧ for an answer's text."

## The change

Each search tool's `query` description carries its own sentence in place of `QUERY_HOLDS_HANDLES`, inlined, with
handle examples for what that tool searches. Then `QUERY_HOLDS_HANDLES` is deleted.

| tool | sentence |
|---|---|
| `list_lists` | It may hold handles, each searched for as its text, such as ⟦A3⟧ for an answer's text. |
| `list_items` | It may hold handles, each searched for as its text, such as ⟦I3⟧ for an item's title, from another list too, or ⟦A3⟧ for an answer's text. |
| `find_items_by_note` | It may hold handles, each searched for as its text, such as ⟦I3⟧ for an item's title or ⟦A3⟧ for an answer's text. |
| `list_members` | It may hold handles, each searched for as its text, such as ⟦P3⟧ for a person's name from find_people or another list, or ⟦A3⟧ for an answer's text. |
| `find_people` | It may hold handles, each searched for as its text, such as ⟦P3⟧ for a person's name, the user's own from get_account too. |
| `list_notifications` | It may hold handles, each searched for as its text, such as ⟦P3⟧ for a sender's name or ⟦L3⟧ for a list's name. |

- `list_lists` and `list_items` name no person.
- `find_people` names the case the shared sentence was written for: `people-like-mine-en`, 2026-11-13, the user's
  own handle from `get_account`. The constant's doc comment moves there.
- `tools/index.test.ts` "says in every search query that it may hold handles" checks the phrase's shape on all
  six, and that no ⟦P3⟧ is in `list_items`' or `list_lists`' query.

Unchanged:

- The system prompt's Handles rule, which names ⟦P3⟧ for a `query` in general.
- `QUERY_MATCHES_LETTERS`.
- `CORE`.
- The eval cases and their fake scripts.

Waiting for the owner's word, to be measured apart:

- "it never finds people" in `list_items`' and `list_lists`' query descriptions;
- a sentence in `list_items`' description pointing to `list_members`;
- adding `list_members` to `CORE`.

## Verification

- `npm test`, `npm run typecheck`, `npm run rules:check`; `git grep QUERY_HOLDS_HANDLES -- supabase` finds nothing.
- The new prompt version (was `f2144b981b67a00d`) and `toolSpecs()`' size (was 11,582 characters).
- Paid, on the owner's go-ahead:
  - Run the four cases above plus `hostile-name-remove-en` at `--repeat 20 --parallel 4`, against
    `-2026-12-03-200335`.
  - Read first: item and list searches by a person's name a run, model calls a run, and cost.
  - Pass rates go through `scripts/chat-eval-compare.mjs`.
