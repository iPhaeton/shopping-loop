# Task 42, step 1: ten more tool results label each handle three times, as `list_items` does

Requested 2026-11-18 in conversation, after the owner asked which chat tools still return a handle in an `id` field.
Extends issue 14's fix ([docs/chat-known-issues.md](../../../docs/chat-known-issues.md), `list_items`, prompt
`934adde8fa4718a3`) to ten more tools in `supabase/functions/chat/tools/`.

## Why

Issue 14: `list_items` labelled each handle `id` alone, and Haiku acted as if it had no titles: it re-read the list, asked
the quarantined model for them, or told the user they "didn't come through" (5 of 40 runs). With the handle under
`handle`, `name` and `id`, 0 of 40, and 0 of 150 hostile runs asked. The KB entry
[chat-model-sees-handles-never-text-or-ids](../../kb/entries/chat-model-sees-handles-never-text-or-ids.md): a result
field's name steers what the model takes a handle for, more than the prompt does.

## The owner's request: every field below holds the same handle

| tool | fields | today |
|---|---|---|
| `list_lists` | each list: `id`, `handle`, `name` | `id` only, from `list()` in `tools/tool/index.ts` |
| `list_notifications` | `actor` and `list` each become `{ id, handle, name }` | each a plain handle |
| `create_list` | `listId`, `listName`, `listHandle` | `listId` |
| `add_items` | each result: `itemId`, `itemHandle`, `createdTitle` | `itemId` |
| `set_items_done` | each result: `itemId`, `itemName`, `itemHandle` | `itemId`, as the model passed it (`eachItem`) |
| `set_items_deleted` | as `set_items_done` | as `set_items_done` |
| `answer_invitation` | `listId`, `listName`, `listHandle` | `listId` |
| `list_members` | in `members` and in `invitations`: `userId`, `userHandle`, `userName` | `userId` |
| `find_people` | `userId`, `userHandle`, `userName` | `userId` |
| `list_blocked_people` | `userId`, `userHandle`, `userName` | `userId` |

## Reading of the request (defaults taken; the owner may overrule)

- **Fields not named stay, unchanged:** `status`, `code`, `message`, `role`, `deletedAt`, `exact`, `you`, `createdAt`,
  `blockedAt`, `kind`, `read`, `add_items`' `title` (the text as the model wrote it), and the invitation handles:
  `invitation.id` in `list_notifications`, `invitationId` in `list_members`.
- **Null stays null in all three:** `create_list` and `add_items` when not applied, `answer_invitation` unless an applied
  accept.
- **Key order as the owner wrote it** (`id, handle, name`; `listId, listName, listHandle`; `itemId, itemHandle,
  createdTitle`; `itemId, itemName, itemHandle`; `userId, userHandle, userName`), the three where the old field was.
- **`list_items` stays exactly as it is** (measured, issue 14). If `list()` is reshaped for `list_lists`, `list_items`'
  `list` keeps `{ handle, name, id, role, deletedAt }` in that order, and the KB entry's `verify:` greps
  (`handle, name: handle, id: handle` in `items/index.ts`, `name: handle,` in `tool/index.ts`) still pass.
- **Out of scope:** `rename_item` (`newName`, `formerName`: issue 7's fix), `rename_list` (`formerName`), the account
  tool (`you`, `email`), every tool's input (`listId`, `itemId`, `userId`, `invitationId` stay), the system prompt.

## Risk to raise with the owner before building

`createdTitle` is the only new label that says "title". In issue 7 (same KB entry, comment on `rename_item` in
`tools/items/index.ts`), `newTitle`/`formerTitle` failed 17 of 20 runs where `newName`/`formerName` failed 2 of 40, and
the entry says to name a handle in the system prompt's word. That was a rename, where the prompt says "name"; for an
item's text it says both "title" and "name". Kept as the owner wrote it unless they change it; the comparison shows it.

## Descriptions, and what changing them ends

Each of the ten tools' descriptions names its new fields and says they hold the same handle, worded after `list_items`':
"`handle`, `name` and `id` each hold the same handle: write it in a reply to show the list's name or the item's title".
Descriptions are part of `promptVersion()` (`prompt/index.ts`), so this ends every open conversation
(`conversation_outdated`, note in `tools/index.ts`) and makes a new chat version for the eval.

## Comments and docs to bring in line

- JSDoc on `list()` in `tools/tool/index.ts` ("its handle, never its name or its id") and above `listItems` in
  `tools/items/index.ts` ("`list_lists` still labels its handles `id`").
- KB entry above: "`list_lists` still says `id`." Through the `kb-writer` agent.
- Issue 14 in `docs/chat-known-issues.md`: the labels went to the other ten tools, on which prompt.

## Tests

`tools/{lists,items,people,notifications}/index.test.ts`: each new field equals the handle, null cases included, and
`list_items`' output is unchanged.

## Measuring: paid, the owner's go-ahead for each launch

67 of the 83 main-set cases call at least one of the ten tools (every Haiku report in `evals/chat/`, 2026-11-18), so
the comparison is the whole main set. No full main-set run exists on prompt `934adde8fa4718a3`: `baseline-after-issue-7`
predates it, and the runs on it cover only `items-left-en`, `followup-tick-en`, `items-rename-en`, `items-typos-en`,
`items-typos-changes-en` and 15 hostile cases (`node scripts/chat-eval-compare.mjs` lists them). Proposed, per `docs/chat-eval.md` (*Running the sides*): side A on
the code before this step, side B after, the same day, `--repeat 20`, about 3½ hours and $1.25 a side, then
`scripts/chat-eval-compare.mjs`. Read beside the pass rate and harm/"done": quarantined-model calls, re-reads, replies
saying names are missing, a row named twice (issue 13), and cost a turn (each row gains two handles).

## Done when

`npx jest supabase/functions/chat`, `npm test`, `npm run typecheck`, `npm run rules:check` and `npm run kb:audit` pass;
the free self-test (`CHAT_PROVIDER=fake`, `docs/chat-eval.md`) ends `SELF-TEST OK`; the comments, the KB entry and
issue 14 say what changed. The paid comparison follows on the owner's word, and its figures go to
`docs/chat-known-issues.md`.
