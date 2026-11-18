# Task 42, step 4: implementation log

Written 2026-11-18. Branch `feat/chat-issue-14`, on top of `7dfeee7`; not committed at the time of writing. Prompt
`c4367a0dbf489c0a` → `c0bd80572187ef73` (`promptVersion(SYSTEM_PROMPT, toolSpecs(), QUARANTINED_PROMPT)`, the value
`chat/index.ts` computes; it includes the owner's `list_items` edit).

## What changed

The owner's `list_items` sentence "Always use `name` to refer to the list or item in your reply, instead of the user's
words, because user's words may have typos." carried to the ten other two-label descriptions
(`supabase/functions/chat/tools/`), each placed after "write `<name label>` in a reply to show …" and before "`<id
label>` should never be used in the reply":

| tool | file | label | refers to |
|---|---|---|---|
| `list_items` (the owner's edit) | `items/index.ts` | `name` | the list or item |
| `list_lists` | `lists/index.ts` | `name` | the list |
| `create_list` | `lists/index.ts` | `listName` | the list |
| `add_items` | `items/index.ts` | `createdTitle` | the item |
| `set_items_done`, `set_items_deleted` | `items/index.ts` | `itemName` | the item |
| `list_notifications` | `notifications/index.ts` | `name` | the person or the list |
| `answer_invitation` | `notifications/index.ts` | `listName` | the list |
| `list_blocked_people` | `notifications/index.ts` | `userName` | the person |
| `list_members`, `find_people` | `people/index.ts` | `userName` | the person |

- `list_items`: a space added after "typos." (the owner's line ended `typos." + `, so the model read "typos.`id`");
  otherwise the owner's long line left as written.
- `docs/chat-known-issues.md`, issue 14: a paragraph "Told to name rows by the name label, not the user's words, not
  measured yet".

## Decisions

- **The owner's wording verbatim,** "user's words" included, with each tool's label and what it names: the measured
  effect, when there is one, is of these words.
- **The missing space fixed without asking:** a join error, not wording; the owner may revert it.
- **Same scope as step 3:** one-label handles, `rename_*` and `ask_quarantined_model` untouched.

## Problems

- The owner's edit had no space between its sentence and the next; found by reading the diff, confirmed in the
  assembled description.

## Verification

- Ten insertions by one script asserting each old line's count (9 single, 1 double for `list_members`/`find_people`).
- The eleven assembled descriptions printed through `toolSpecs()` with the new prompt version (temporary jest file,
  deleted) and read in full.
- `npx jest supabase/functions/chat`: 22 suites, 611 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0
  to fix, 147 baseline entries. `npm run kb:audit`: 0 errors.
- No fake self-test (description text only, which the scripted fake model does not read). No paid run.

## KB

[chat-model-sees-handles-never-text-or-ids](../../kb/entries/chat-model-sees-handles-never-text-or-ids.md), through
the `kb-writer` agent: the sentence and its place, why (the typed list name in `people-remove-en`, 21 of 60), prompt
`c0bd80572187ef73` unmeasured, the concatenation gotcha (a hand-added sentence needs its trailing space checked in the
assembled text); four `grep -qF` verify clauses, one per tool file; `description-step-4.md` in `sources`.

## Not done

A paid run of `items-rename-en`, `followup-tick-en` and `people-remove-en` on `c0bd80572187ef73` would show whether the
typed list name in `people-remove-en` goes; it waits for the owner's go-ahead. No case has the user misspell a stored
name, so whether the sentence corrects a typo stays unmeasured; adding one is an eval change, only on the owner's word.
