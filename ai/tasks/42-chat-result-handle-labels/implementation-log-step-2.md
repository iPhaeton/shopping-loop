# Task 42, step 2: implementation log

Written 2026-11-18. Code on branch `feat/chat-issue-14`, on top of `ad70e9e`; not committed at the time of writing.
Prompt `5a8b572d88b699bb` → `247808829897c0c2` (chat version `5dbf428b7822962c`, code `fd40d3e65e852644`, in the
passing fake self-test).

## What changed

No chat tool result has a `handle`-named key. Each handle comes under two labels, both holding it
(`supabase/functions/chat/tools/`):

| tool | result |
|---|---|
| `list_items` | `list` `{ name, id, role, deletedAt }`; items `{ name, id, done, createdAt, deletedAt[, exact] }` |
| `list_lists` | each list `{ id, name, role, deletedAt[, exact] }` |
| `list_notifications` | `actor` and `list` each `{ id, name }`; `invitation.id` unchanged |
| `create_list`, `answer_invitation` | `{ status, code, message, listId, listName }` |
| `add_items` | each `{ title, status, itemId, createdTitle, code, message }` |
| `set_items_done`, `set_items_deleted` | each `{ itemId, itemName, status, code, message }` |
| `list_members` | members `{ userId, userName, role, you }`; invitations `{ invitationId, userId, userName, role, createdAt }` |
| `find_people` | `{ userId, userName, exact }` |
| `list_blocked_people` | `{ userId, userName, blockedAt }` |

- `tool/index.ts`: `handleFields` → `{ id, name }`, `listFields` → `{ listId, listName }`, `userFields` →
  `{ userId, userName }`, `item()` drops `handle`. JSDoc on `handleFields` carries both steps' history; `list()`'s and
  `item()`'s JSDoc follow.
- `items/index.ts`: `list_items` takes the handle from `list()`'s `id` and builds `{ name: handle, id: handle, role,
  deletedAt }`; `add_items` and `eachItem` drop `itemHandle`; the JSDoc above `listItems` adds step 2 and drops "this
  result's shape is kept as measured".
- All eleven descriptions: the `Returns { … }` shape without the key; "`A` and `B` each hold …"; "Otherwise both are
  null" for `create_list`, `add_items`, `answer_invitation`.
- `adapters/fake/index.ts`: comment "three labels" → "several labels" (the one-field-a-line JSON stays).

## Decisions

- Helper names kept (`handleFields` etc.): the KB entry's `verify:` greps `export function handleFields`, and the name
  still says what it is.
- `list_items` keeps `name` before `id` (its measured order, less `handle`); the others keep `id`/`listId`/`userId`
  first, as step 1 had them.

## Problems

- A `perl` substitution in a double-quoted zsh string lost its backticks to command substitution, so one test comment
  was left unchanged; fixed by hand. No code effect.
- The self-test needs the stack on the fake provider, and the running stack held the owner's Anthropic key
  (`CHAT_PROVIDER=anthropic`, `CHAT_MODEL=claude-haiku-5-5`, `CHAT_VERBOSE` unset). Switched with
  `sh scripts/run-db/run_db.sh fake`, then restored with `sh scripts/run-db/run_db.sh claude-haiku-5-5` (key from
  `scripts/run-db/chat-keys.env`); checked after: anthropic, haiku, verbose unset, key set. Data kept (`stop` without
  `--no-backup`).

## Verification

- `npx jest supabase/functions/chat`: 22 suites, 611 tests pass. Tests changed in
  `tools/{lists,items,people,notifications}/index.test.ts` and `tools/index.test.ts` (`find_people` in the marking
  test): every expected shape loses its `handle` key, and the `Object.keys` order checks follow
  (`list_items`' `list` now `[name, id, role, deletedAt]`).
- `npm test`: 89 suites, 2,233 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0 to fix, 147 baseline
  entries (unchanged).
- `grep -rnE "itemHandle|listHandle|userHandle|'handle'" supabase/functions/chat`: nothing.
- Free self-test (`node scripts/chat-eval.mjs --out <scratchpad>`, fake provider): **`SELF-TEST OK`**, functional
  48/48, chat version `5dbf428b7822962c`, prompt `247808829897c0c2`. The fake costs are the fake's, no spend.
- `npm run kb:audit` before the KB revision: 1 error, this entry's `verify:` (`handle, name: handle, id: handle` in
  `items/index.ts`, gone by design).

## Not done

- **Paid measurement.** `name` + `id` has never run; `list_items` was measured only with three labels (issue 14). Smallest
  check: `items-left-en` and `followup-tick-en`, `--repeat 20`, against issue 14's figures. Whole main set for the other
  ten tools. Each launch waits for the owner's go-ahead.
- `site/free`: nothing to change; what the chat reads and stores is unchanged.

## KB

- `chat-model-sees-handles-never-text-or-ids` (through `kb-writer`): the three-label paragraphs rewritten to the two-label
  shapes; "don't fold them back into one" replaced by the owner's decision (step 2, unmeasured); `verify:` greps
  `content.list = { name: handle, id: handle` in `items/index.ts` and `return { id: handle, name: handle }` in
  `tool/index.ts`; `last_verified` 2026-11-18.
- `docs/chat-known-issues.md`, issue 14: a paragraph, *`handle` taken out of every result, not measured yet*.
