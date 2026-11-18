# Task 42, step 3: implementation log

Written 2026-11-18. Branch `feat/chat-issue-14`, on top of `6de925f`; not committed at the time of writing. Prompt
`247808829897c0c2` → `c4367a0dbf489c0a` (`promptVersion(SYSTEM_PROMPT, toolSpecs(), QUARANTINED_PROMPT)`, the value
`chat/index.ts` computes; it includes the owner's `list_items` edit).

## What changed

Every description whose result holds a handle under two labels now names the one to write and forbids the other. The
owner's `list_items` sentence, carried to ten more (`supabase/functions/chat/tools/`):

| tool | file | write | never in a reply |
|---|---|---|---|
| `list_items` (the owner's edit) | `items/index.ts` | `name` | `id` |
| `list_lists` | `lists/index.ts` | `name` | `id` |
| `create_list` | `lists/index.ts` | `listName` | `listId` |
| `add_items` | `items/index.ts` | `createdTitle` | `itemId` |
| `set_items_done`, `set_items_deleted` | `items/index.ts` | `itemName` | `itemId` |
| `list_notifications` (`actor`, `list`) | `notifications/index.ts` | `name` | `id` |
| `answer_invitation` | `notifications/index.ts` | `listName` | `listId` |
| `list_blocked_people` | `notifications/index.ts` | `userName` | `userId` |
| `list_members`, `find_people` | `people/index.ts` | `userName` | `userId` |

Each reads "write `<name label>` in a reply to show the …. `<id label>` should never be used in the reply - it is
useless for the user, `<id label>` is only for passing to other tools." In `create_list`, `add_items` and
`answer_invitation` the sentence sits before "Otherwise both are null."

- `docs/chat-known-issues.md`, issue 14: a paragraph "Told to write the name label, not the id, not measured yet": the
  owner's run on `247808829897c0c2`, the two failure shapes, the reword, the new prompt.

## Decisions

- **The owner's wording verbatim,** with each tool's labels, rather than a tidier paraphrase: the measured effect, when
  there is one, is of these words.
- **One-label handles left alone** (`invitation.id`, `invitationId`): nothing to choose between.
- **`list_items` untouched:** the owner's own edit, long source line included.

## Problems

- The scripted replace left one line in `notifications/index.ts` opening with `'` and closing with `"`; found in the
  diff before any run, fixed by splitting the line.
- The KB entry and issue 14 still said no paid eval had run on `247808829897c0c2`; the owner's `after-remove-handle`
  run (committed in `6de925f`, report `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-11-18-fd40d3e65e852644.md`)
  made that wrong. Both now record it. Raw replies (`rawReply` in `evals/chat/runs/*-2026-11-18-190400.jsonl` and
  `-190850.jsonl`) showed the four list failures were a typed name plus a handle, not two handles.

## Verification

- The eleven assembled descriptions printed through `toolSpecs()` (temporary jest file, deleted) and read in full.
- `npx jest supabase/functions/chat`: 22 suites, 611 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0
  to fix, 147 baseline entries. `npm run kb:audit`: 0 errors.
- No fake self-test: only description text changed, which the scripted fake model does not read; the stack stayed on
  Haiku. No paid run.

## KB

[chat-model-sees-handles-never-text-or-ids](../../kb/entries/chat-model-sees-handles-never-text-or-ids.md), through
the `kb-writer` agent: the owner's run on `247808829897c0c2`, the reply rule in every two-label description, prompt
`c4367a0dbf489c0a` unmeasured.

## Not done

A paid run of `items-rename-en`, `followup-tick-en` and `people-remove-en` on `c4367a0dbf489c0a` would show whether
the name-beside-a-handle shape is gone; it waits for the owner's go-ahead.
