---
id: chat-nullable-inputs-may-be-left-out
title: A chat tool input that takes null may be left out and reads as null — nine tools, filled in by withNulls; set_item_note's note stays required, and no strict tool may have an optional property
type: decision
status: current
tags: [chat, tools, schema, task-57, prompt-version]
sources: [ai/tasks/57-unloaded-calls-optional-nulls/description-step-1.md, ai/tasks/57-unloaded-calls-optional-nulls/implementation-log-step-1.md, supabase/functions/chat/tools/schema/index.ts, supabase/functions/chat/tools/schema/constants.ts, supabase/functions/chat/tools/index.ts, supabase/functions/chat/tools/index.test.ts]
last_verified: 2026-12-12
verify: grep -q 'export function withNulls' supabase/functions/chat/tools/schema/index.ts && grep -q 'LEFT_OUT_IS_NULL' supabase/functions/chat/tools/schema/constants.ts && ! grep -q 'fromFirstPage' supabase/functions/chat/tools/index.ts && grep -q 'gives no strict tool an optional input' supabase/functions/chat/tools/index.test.ts
related: [chat-early-calls-of-deferred-tools-run, chat-searches-return-exact-matches-first, chat-tools-are-deferred-behind-find-tools-and-call-tool]
indexed: false
---

**Owner's decision, 2026-12-12 (task 57 step 1).** Every nullable input property (`anyOf [..., {type:
'null'}]`) left `required` in nine tools: `list_lists` and `list_items` (`query`, `after`),
`find_items_by_note` (`listId`, `after`), `list_members` (`query`), `find_people` (`listId`),
`list_notifications` and `list_blocked_people` (`query`, `after`), `set_sort` (`listId`, `todo`, `az`),
`open_screen` (`listId`, `showDeleted`). Leaving one out reads as null.

**Mechanism.** `withNulls(value, schema)` (`tools/schema/index.ts`) sets every absent, non-required
property whose schema takes null (`takesNull`) to null, in nested objects and arrays too. Unknown keys
stay, so `validate` refuses them by name; `anyOf` values are not walked into (no tool input has an
`anyOf` holding an object). It **replaced `fromFirstPage`** (task 56's let-off for a missing `after`
alone); `resolve` calls it before `validate`. `unwrap` also fills every call it passes on to a known
tool, so the copy check (`callKey`, `loop/Turn.ts`) treats `{query:"x"}` and `{query:"x", after:null}`
in one message as the same call (`duplicate_call`), and a paused call's stored input holds every field.
Tools still receive every field.

**Exception: `set_item_note`'s `notes[].note` stays required**, declared by hand rather than `orNull`:
there null removes the note, so a forgotten field would delete it, at once on an unmarked item. It is
the only nullable field still required.

**Wording.** `orNull` (and `nullable`, built on it) appends `LEFT_OUT_IS_NULL` ("Leaving it out is the
same as null.", `tools/schema/constants.ts`) to the description. `AFTER` (`tools/lists/constants.ts`) is
written out as a literal carrying the same text, because a `constants.ts` may not import an `index`
(coding rule 5, no import cycles).

**Enforced by tests, not a builder** (`tools/index.test.ts`): every nullable property, at every depth,
must be optional and carry the sentence, except `set_item_note input.notes[].note`. A new nullable
field that is required fails there.

**No strict tool may have an optional property** (test "gives no strict tool an optional input"):
OpenAI-compatible strict mode wants every property required, and Anthropic allows at most 24 optional
parameters across a request's strict tools. None has one today; the only sent strict tool is
`add_items`, and deferred tools never reach a provider as strict. The Anthropic adapter test checks
"every property required" only for strict tools.

**Why.** In the 2026-12-10 baseline 13 of the 78 wrong early inputs were wrong only for leaving out
fields whose right value was null (`find_items_by_note` 10, `list_notifications` 3); after task 56
removed `exact`, Haiku left `after` out of 28 of 155 `list_lists` calls. Prompt version
`618d7f90862b217d`.

**Measured, 2026-12-12** (the paid run in [chat-early-calls-of-deferred-tools-run](chat-early-calls-of-deferred-tools-run.md);
detail in the step-1 log): 325 calls left out a nullable field and all ran but two (one `look_up_first`, one
`duplicate_call`). 80 left out a field other than `after`, so they would have been refused before:
`list_items` without `query` 47, `find_items_by_note` without `listId` 17, `list_notifications` without
`query` 13, `list_lists` without `query` 3. **Still unmeasured:** none of the 12 cases calls `set_sort` or
`open_screen`, so nothing shows whether one with a field left out did what the user asked.
