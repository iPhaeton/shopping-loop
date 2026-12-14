# Task 42, step 3: every two-label result says which label goes in a reply

Requested 2026-11-18 in conversation, after step 2 (commit `6a90a9e`, prompt `247808829897c0c2`). The owner had
reworded `list_items`' description by hand (uncommitted) to "write `name` in a reply to show the list's name or the
item's title … `id` should never be used in the reply - it is useless for the user, `id` is only for passing to other
tools", and asked: "Check the change in the list_items tool description. It says explicitely to use `name` in the reply
to show the name, and not to use the id. Update other tools description in the same way."

## Why (the owner's run on step 2)

Label `after-remove-handle`, prompt `247808829897c0c2`: `items-rename-en` 38/40, `followup-tick-en` 18/20,
`people-remove-en` 18/20. All six failures `repeated-name`; four were the model typing the list's name from the user's
words with the handle beside it as an id (`Groceries (⟦L1⟧) has 4 items` ×2, `the Groceries list ⟦L1⟧` ×2). The
other two were `rename_item` (`⟦I1⟧ is now called free-range eggs`; `It now reads ⟦I1⟧`), not labels.

## Reading of the request (defaults taken; the owner may overrule)

- **The ten other descriptions with two labels,** each with its own pair, in the owner's words: `list_lists` and
  `list_notifications` (`name`/`id`), `create_list` and `answer_invitation` (`listName`/`listId`), `add_items`
  (`createdTitle`/`itemId`), `set_items_done` and `set_items_deleted` (`itemName`/`itemId`), `list_members`,
  `find_people`, `list_blocked_people` (`userName`/`userId`).
- **The owner's sentence verbatim,** hyphen and "useless for the user" included; `list_items`' own wording is left as
  the owner wrote it.
- **Untouched:** handles with one label (`invitation.id`, `invitationId`), `rename_*`, the quarantined model's
  `answer`, the system prompt, result shapes, tests (none quote the wording).

## Done when

`npx jest supabase/functions/chat`, `npm run typecheck`, `npm run rules:check` and `npm run kb:audit` pass; the eleven
assembled descriptions read right; issue 14 and the KB entry record the owner's run and the new prompt. A paid run only
on the owner's word.
