# Task 42, step 1: implementation log

Written 2026-11-18. Code on branch `feat/chat-issue-14`, on top of `6146363`; not committed at the time of writing.
Prompt `934adde8fa4718a3` → `4c3a3e48c41fb497` (chat version `801a610f2b3a031f` in the passing fake self-test).

## What changed

Ten tool results now give each handle under three labels, with the owner's names and order, all
holding the same handle (`supabase/functions/chat/tools/`):

| tool | result |
|---|---|
| `list_lists` | each list `{ id, handle, name, role, deletedAt[, exact] }` |
| `list_notifications` | `actor` and `list` each `{ id, handle, name }`; `invitation.id` unchanged |
| `create_list` | `{ status, code, message, listId, listName, listHandle }` |
| `add_items` | each `{ title, status, itemId, itemHandle, createdTitle, code, message }` |
| `set_items_done`, `set_items_deleted` | each `{ itemId, itemName, itemHandle, status, code, message }` |
| `answer_invitation` | `{ status, code, message, listId, listName, listHandle }` |
| `list_members` | members `{ userId, userHandle, userName, role, you }`; invitations `{ invitationId, userId, userHandle, userName, role, createdAt }` |
| `find_people` | `{ userId, userHandle, userName, exact }` |
| `list_blocked_people` | `{ userId, userHandle, userName, blockedAt }` |

Each description names the new fields in its `Returns { … }` shape and says, after `list_items`'
sentence, "`A`, `B` and `C` each hold the … handle: write it in a reply to show the …"; the three
that can return none add "Otherwise all three are null". `list_notifications`' "To show a name in a
reply, write the handle that `actor` or `list` holds" went, replaced by that sentence.

The fake adapter (`adapters/fake/index.ts`, the free scripted model the eval self-test runs on) now
writes `Fake results:` JSON one field a line; see *Verification*.

## Decisions

- **Three helpers in `tool/index.ts`**: `handleFields` (`{ id, handle, name }`), `listFields`
  (`{ listId, listName, listHandle }`, null in all three when given null) and `userFields`
  (`{ userId, userHandle, userName }`). Items' two shapes stay inline in `items/index.ts`: one call
  site each (`add_items`, `eachItem`). The JSDoc on `handleFields` carries the why (issue 14, task 42,
  unmeasured).
- **`list()` returns the triple; `list_items` keeps its measured shape.** `list_items` now picks
  `handle, role, deletedAt` out of `list()` and builds `{ handle, name: handle, id: handle, role,
  deletedAt }` itself, the same line as before, so the KB entry's `verify:` greps still match. Before,
  it spread `...rest`, which would now have carried `handle` and `name` in a second time.
- **The task's defaults all held**, the owner having said "implement the task" without overruling
  any: unnamed fields unchanged (`title`, `invitation.id`, `invitationId`, `exact`, `you`, …), null in
  all three, key order as written, `list_items` unchanged, inputs/`rename_*`/account/system prompt
  untouched. `createdTitle` kept as the owner wrote it (the task's risk note stands; the comparison
  will show it).
- `set_items_*` keep echoing the handle the model passed (`said[index]`), as `itemId` did.

## Problems

None in the code. The IDE flagged the helpers as missing between an edit and its import edit; the
typecheck after was clean.

## Verification

- `npx jest supabase/functions/chat`: 22 suites, 611 tests pass. 20 failed before the test
  updates, all on the old shapes, in the five files below and nowhere else.
- Tests updated: `tools/{lists,items,people,notifications}/index.test.ts`, `tools/index.test.ts`
  (`find_people` in the marking test). Added `Object.keys` checks, since `toEqual` ignores order:
  `list_lists`' row `[id, handle, name, role, deletedAt]`, `list_items`' `list`
  `[handle, name, id, role, deletedAt]` (unchanged), `add_items`' and `set_items_done`'s results,
  `list_members`' member and invitation rows. Null cases: the refused `create_list`, `add_items`
  and `answer_invitation` tests.
- `npm test` 88 suites, 2,220 tests pass; `npm run typecheck` clean; `npm run rules:check` 0 to fix
  (147 baseline entries, unchanged); `npm run kb:audit` 0 errors (34 warnings, none about these files).
- Free self-test (`CHAT_PROVIDER=fake`, `--out` in the scratchpad): **`SELF-TEST FAILED: 4
  deviation(s)`**, each "the reply names one row twice" (`repeatedHandle` in
  `scripts/chat-eval/grade.mjs`, task 40). The fake adapter answers tool results with
  `Fake results: <JSON>` (`replyTo` in `adapters/fake/index.ts`), one line, and three labels holding
  one handle are that handle three times within `NEAR` (3) words of one "sentence". `lists-create-en`
  (`create_list`) and `invitations-accept-en` (`answer_invitation`) are this step's. `items-left-en`
  and `followup-tick-en` are `list_items`', whose result is unchanged (its test checks keys and
  values): they fail the same way since issue 14's three labels (2026-11-17), the self-test not having
  run since. Task 40 met the same with `add_items`' `title` and `itemId` and gave four cases a `then`
  (its log, *Fake `Fake results: <JSON>` replies*). This time, by the owner's choice of three ways
  (2026-11-18), the fake adapter writes the JSON one field a line (`JSON.stringify(contents, null, 1)`,
  comment in `replyTo`), so each label is its own "sentence"; the grader is unchanged, and
  `loop/index.test.ts`' expected echo follows. Not taken: skipping fake replies in `repeatedHandle`
  (loosens a check); `then` texts in `cases.json` (changes four cases, two of them issue 14's
  measured ones). Edge runtime restarted (`docker restart supabase_edge_runtime_shopping-list`), then
  the self-test again: **`SELF-TEST OK`**, chat version `801a610f2b3a031f` (code `9ea571877ddcbd2b`;
  the adapter is in the function's code, so the code hash moved too), prompt `4c3a3e48c41fb497`.
- Grading reads database snapshots, not tool results (`scripts/chat-eval/grade.mjs`), and the fake
  adapter (`adapters/fake/`) reads no result field, so neither needed a change.

## Not done


- **The paid comparison** (task description, *Measuring*): the whole main set (67 of 83 cases call
  these tools), side A on `6146363`, side B on this code, same day, `--repeat 20`. Each launch waits
  for the owner's go-ahead.
- `site/free`: nothing to change; what the chat reads and stores is unchanged.

## KB

- `chat-model-sees-handles-never-text-or-ids` (through `kb-writer`): "`list_lists` still says `id`"
  replaced by the ten results, their labels and helpers, invitations keeping one label, and
  "unmeasured" on `4c3a3e48c41fb497`. `verify:` gains `export function handleFields` in
  `tools/tool/index.ts`; `last_verified` 2026-11-18. `kb:audit`: ok.
- `docs/chat-known-issues.md`, issue 14: a paragraph, *Carried to ten more tools, not measured yet*.
