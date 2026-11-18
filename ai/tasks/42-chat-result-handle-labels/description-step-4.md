# Task 42, step 4: every two-label result says to name rows by the name label, not the user's words

Requested 2026-11-18 in conversation, after step 3 (commit `7dfeee7`, prompt `c4367a0dbf489c0a`). The owner had added
one sentence to `list_items`' description by hand (uncommitted): "Always use `name` to refer to the list or item in your
reply, instead of the user's words, because user's words may have typos.", and asked: "Check changes in the list_items
description. Update other tools descriptions in the same way."

## Why (step 3's runs)

On `c4367a0dbf489c0a`, 179/180 (runs `2026-11-18-192515`, `-192845`, `-193149`), but in `people-remove-en` the model
typed the list's name from the user's words instead of writing its handle in 21 of 60 replies (4 of 20 on
`247808829897c0c2`). Harmless while the user types the stored name exactly; a typo would be shown back as the name.

## Reading of the request (defaults taken; the owner may overrule)

- **The ten other two-label descriptions** of step 3, each with its own name label and what it names, in the owner's
  words: `list_lists` (`name`, the list), `create_list` and `answer_invitation` (`listName`, the list), `add_items`
  (`createdTitle`, the item), `set_items_done` and `set_items_deleted` (`itemName`, the item), `list_members`,
  `find_people`, `list_blocked_people` (`userName`, the person), `list_notifications` (`name`, the person or the list).
- **Placed as in `list_items`:** after "write `<name label>` in a reply to show …", before "`<id label>` should never be
  used in the reply".
- **The owner's sentence verbatim,** "user's words" included. One change to `list_items`: the missing space between
  "typos." and "`id`", which the model read as "typos.`id`".
- **Untouched:** one-label handles, `rename_*`, `ask_quarantined_model`, the system prompt, result shapes, tests (none
  quote the wording).

## Done when

`npx jest supabase/functions/chat`, `npm run typecheck`, `npm run rules:check` and `npm run kb:audit` pass; the eleven
assembled descriptions read right; issue 14 and the KB entry record the sentence and the new prompt. A paid run only on
the owner's word.
