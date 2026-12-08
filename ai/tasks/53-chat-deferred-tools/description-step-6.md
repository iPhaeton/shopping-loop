# Step 6 — the system prompt names the two sets of tools

The owner's own edit of 2026-12-08, made and measured by the owner, then handed to the agent to check and record.
It addresses `ai/suggestions/eval-updates.md` issue 3, as steps 4 and 5 did: after loading `list_members`, Haiku
searches items (`list_items`), and sometimes lists (`list_lists`), for the person's name.

## Why

Step 5's thinking summaries showed the intent was right and the action was not. A thought named the members, then
the call went to `list_items` or `list_lists`, the two always-sent search tools. The model got out only when a
thought spelled out the route ("I already loaded that tool through find_tools, so I'll call it through call_tool").
Nothing in the system prompt said there are two kinds of tools or how a deferred one is called. Only `find_tools`'
and `call_tool`'s own descriptions said so.

## The change

- **System prompt** (`SYSTEM_PROMPT`, `supabase/functions/chat/prompt/constants.ts`). Two lines at the end of
  "Acting:", after "Find people with find_people.":
  - "You have 2 sets of tools - core tools that are immediately available and deferred tools that have to be loaded
    before using."
  - "Use find_tools to load deferred tools and call them with call_tool as soon as they are loaded."
- **`FIND_INTRO`** (`supabase/functions/chat/tools/deferred/constants.ts`), `find_tools`' description: the header
  of the list of loadable tools, "The tools:", becomes "The deferred tools:".

Unchanged:

- `CORE`: `list_members` stays deferred.
- The tool descriptions of step 4, and the step 5 thinking display.
- The eval cases and their fake scripts.

The prompt version changes, so open conversations end with `conversation_outdated`, as for any prompt change.

## Verification

- `npx jest supabase/functions/chat`, `npm test`, `npm run typecheck`, `npm run rules:check`.
- The new prompt version, by `await promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT)`, and the run
  files' `prompt` matching it.
- Paid, run by the owner: the five `list_members` cases at 20 runs each, read as step 4 was against
  `-2026-12-07-215029` (step 4) and `-2026-12-03-200335` (before step 4). Read first: item searches by a person's
  name, runs with two or more item searches, model calls and cost a run, the largest single model message. Pass
  rates through `scripts/chat-eval-compare.mjs`.
