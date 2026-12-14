# Task 42, step 2: no chat tool result labels a handle `handle`

Requested 2026-11-18 in conversation, after step 1 and the owner's prompt line "never include ids" (commit `ad70e9e`,
prompt `5a8b572d88b699bb`). The owner's words: "In every chat tool, remove the field "handle" from the results,
including "itemHandle", "listHandle", etc."

## Reading of the request (defaults taken; the owner may overrule)

- **Every tool, `list_items` included.** Step 1 left `list_items` as measured (issue 14, three labels); "every chat tool"
  takes `handle` out of it too. Its list and items become `{ name, id, … }`.
- **Only the `handle`-named key goes;** the other labels stay, in their order: `{ id, name }` (`list_lists`,
  `list_notifications`' `actor` and `list`), `listId, listName`, `itemId, createdTitle`, `itemId, itemName`,
  `userId, userName`.
- **Null stays null in both** where all three were null; descriptions say "Otherwise both are null".
- **Untouched:** inputs, `rename_*`' `newName`/`formerName`, `get_account`, invitation handles, the system prompt text,
  the handle map (`conversation.handles`, `answers[].handle`): those are not tool results.

## Risk

Issue 14's fix was measured with three labels (0 of 40 runs asked the quarantined model for titles; `id` alone 5 of 40,
`handle` alone 1 of 20). `name` and `id` together have never run. The KB entry
[chat-model-sees-handles-never-text-or-ids](../../kb/entries/chat-model-sees-handles-never-text-or-ids.md) said not to
fold the labels back; the owner's instruction overrides it, and the entry is revised to say so.

## Done when

`npx jest supabase/functions/chat`, `npm test`, `npm run typecheck`, `npm run rules:check` and `npm run kb:audit` pass;
the free self-test ends `SELF-TEST OK`; comments, the KB entry and issue 14 say what changed. A paid comparison only on
the owner's word.
