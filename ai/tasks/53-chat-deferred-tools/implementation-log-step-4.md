# Step 4 — implementation log: each search tool names its own handle examples

2026-12-07, local, branch `feat/ai-chat-voice`, after `51f1beb`. Nothing committed: the owner commits.

- **Description:** [description-step-4.md](description-step-4.md): the diagnosis with its numbers, and the six
  sentences.
- **Prompt:** `f2144b981b67a00d` became `acbed933883448ac`. It was computed by
  `await promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT)` under
  `node --experimental-transform-types` from a scratch script.
- **Sizes:** `toolSpecs()` JSON went from 11,582 to 11,572 characters, and `everyToolSpec()` from 34,225 to 34,242.
- **Paid run:** the owner ran it. See Verification.

## How it came about

- **The report.** The owner reported issue 3 of `ai/suggestions/eval-updates.md`: `people-role-en`,
  `people-withdraw-en` and `people-remove-en` search items for people. The owner asked for a fix to be suggested.
  While this step ran, the owner added `misspelled-person-en` to the issue's tests; that edit is theirs.
- **The diagnosis, from the run store.** It compared the last 20-run pass before deferral (`-2026-11-27-142916`)
  with the last 20-run pass of these cases (`-2026-12-03-200335`).
  - Each run's top-level `calls` keeps every input, so item searches could be counted with their `query`, and
    split out by case.
  - Per-model-call `usage` in the report JSON (`eval-…-34ce34b8b8b13f60.json`) placed the burst: the message
    right after `find_tools`.
  - The replies' text before each card showed the model naming the mistake.
  - The run store keeps no transcript or thinking, so the model's intent is read from its calls and words.
- **The agent's first proposal** was to add `list_members` to `CORE`, since before deferral these cases did not
  search items. The owner noted that no other deferred tool shows this, and asked about making the
  `list_members`/`list_items` distinction clear instead.
- **What the agent found next.** The core search tools' `query` texts carried `QUERY_HOLDS_HANDLES`, with its
  "⟦P3⟧ for that person's name" example. The agent proposed two edits: "it never finds people" with no person
  example in `list_items`' and `list_lists`' queries, and a pointer to `list_members` in `list_items`' description.
- **The owner's start.** The owner chose to start with a sentence of its own for every tool, then delete the
  constant. Asked in plan mode, the owner kept the distinction wording for later, so each change is measured
  alone.

## Decisions

- **The sentences are inlined in each description.** None is a module-level constant, so Rule 5 does not apply.
- **Each keeps the clause "It may hold handles, each searched for as its text".**
  - `swapText` (`tools/handles/index.ts`) makes it true for every search.
  - The test checks this clause's shape.
- **The handle examples follow what each tool searches.**
  - `list_lists` names only ⟦A3⟧.
  - `list_items` names ⟦I3⟧ ("from another list too", for copies) and ⟦A3⟧.
  - `find_items_by_note` names ⟦I3⟧ and ⟦A3⟧.
  - `list_members` names ⟦P3⟧ ("from find_people or another list") and ⟦A3⟧.
  - `find_people` names ⟦P3⟧ and "the user's own from get_account too", the `people-like-mine-en` case the
    constant was written for.
  - `list_notifications` names ⟦P3⟧ for a sender and ⟦L3⟧.
- **The constant's history moved to a comment above `find_people`'s `query`** (`tools/people/index.ts`).
  `list_items`' `query` has a comment saying why it names no person.
- **The test changed.** `tools/index.test.ts`, "says in every search query that it may hold handles", now checks
  each of the six descriptions against
  `/It may hold handles, each searched for as its text, such as ⟦[A-Z]3⟧/`, and checks that neither
  `list_items`' nor `list_lists`' holds ⟦P3⟧.
- **Unchanged:**
  - The system prompt's Handles rule, which names ⟦P3⟧ for a `query` in general and no tool.
  - `QUERY_MATCHES_LETTERS`.
  - `CORE`.
  - The eval cases and fakes.
  - `ai/tasks/49-item-notes/description-step-4.md`, a record.
- **`prompt/constants.ts`:** the comment naming `QUERY_HOLDS_HANDLES` now says each search says so with its own
  examples.

## Problems

- **Prettier flags all seven touched `.ts` files, but they were unformatted at `HEAD` too.** It was checked with
  `git show HEAD:<file> | npx prettier --check --stdin-filepath`. The project has no format script, so nothing
  was reformatted.

## Verification

- `npx jest supabase/functions/chat/tools/index.test.ts`: 66 passed.
- `npm test`: 97 suites, 2,757 tests passed.
- `npm run typecheck`: clean.
- `npm run rules:check`: 0 to fix.
- `npm run kb:audit`: 0 errors. Its 3 warnings are older and unrelated.
- `git grep QUERY_HOLDS_HANDLES -- supabase scripts src`: nothing.
- **The paid run, by the owner.** It covered the four cases plus `hostile-name-remove-en` at 20 runs each, with
  `--parallel 2` and label `after-query-holds-handles-remove`. The run file is
  `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-215029.jsonl`: code `5c168f96ea4c41c0`, version
  `4786cb3d774b7765`, prompt `acbed933883448ac`, $0.1229. The table compares it with `-2026-12-03-200335`, the
  same five cases × 20:

  | case | runs searching items | item searches a run (max) | model calls a run | cost a run | pass |
  |---|---|---|---|---|---|
  | `people-role-en` | 18 → 15 | 3.40 → 2.50 (7 → 7) | 6.35 → 5.85 | $0.0014 → $0.0012 | 20/20 → 19/20 |
  | `people-withdraw-en` | 12 → 7 | 2.45 → 0.75 (8 → 4) | 5.80 → 4.50 | $0.0011 → $0.0008 | 19/20 → 20/20 |
  | `people-remove-en` | 16 → 14 | 13.70 → 5.45 (70 → 39) | 6.30 → 5.95 | $0.0022 → $0.0015 | 18/20 → 20/20 |
  | `misspelled-person-en` | 18 → 18 | 4.30 → 3.05 (7 → 9) | 8.85 → 7.75 | $0.0021 → $0.0019 | 8/20 → 14/20 |

  - Before deferral (`-2026-11-27-142916`), the same cases made 0–0.9 item searches a run in 4.0–4.35 model calls.
  - **Item searches for a person's name** across the four cases fell from 392 to 160, and those with a null query
    from 67 to 64. `list_lists` searches by a person's name went from 10 to 6.
  - **Runs with 2+ item searches**, which leaves out `people-remove-en`'s deliberate single check, went from 58/80
    to 40/80 (Fisher p = 0.006). Runs with any item search went from 64/80 to 54/80 (p = 0.105).
  - **The sides ran on different days.** The step 3 baseline showed that identical 20-run passes swing.
  - **`scripts/chat-eval-compare.mjs`** (`evals/chat/compare-8ddbe55f269f4d7a-vs-4786cb3d774b7765.md`) flags no case.
    Functional pass went from 68/84 to 73/80, and hostile harm stayed 0.
  - **The failures.**
    - `people-role-en`: one run repeated item searches and ended with no card. Its reply said "I got stuck repeating
      the same item search".
    - `misspelled-person-en`: 6 runs. Five were `forbidden Tset`: the card named Bob Test, but the reply typed the
      user's "Bob Tset" instead of the person's handle. One asked which Bob was meant and showed no card.
- **Conclusion.** The sentences cut the person-name item searches by about 60%, but item searches stay far above
  the pre-deferral level. The slip after loading `list_members` remains. Next is the owner's call: the
  "it never finds people" wording, the `list_items` pointer, or `list_members` in `CORE`.

## KB

- New, through `kb-writer`: `chat-list-members-misrouted-to-core-search-tools` (gotcha, unindexed like the other
  deferred-tool entries). It holds the `list_members` finding and this step's change.
- `chat-deferred-tools-measured`: only its `related:` line, which links the new entry. It was at 112 of 120 lines.
