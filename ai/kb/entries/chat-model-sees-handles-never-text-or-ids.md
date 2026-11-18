---
id: chat-model-sees-handles-never-text-or-ids
title: The chat's main model sees every list, item, person, invitation and email as a handle like `⟦L3⟧`, never as typed text or an id; a per-conversation map turns them back
type: decision
status: current
tags: [chat, edge-functions, injection, handles, step-7a]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7a.md, ai/tasks/36-ai-chat/implementation-log-step-7d.md, supabase/functions/chat/tools/items/index.ts, supabase/functions/chat/tools/lists/index.ts, ai/tasks/36-ai-chat/description-step-7a.md, supabase/functions/chat/tools/handles/HandleMap.ts, supabase/functions/chat/tools/handles/ReplySwap.ts, supabase/functions/chat/tools/handles/index.ts, supabase/functions/chat/tools/handles/constants.ts, supabase/functions/chat/tools/Resolver.ts, supabase/functions/chat/tools/index.ts, supabase/functions/chat/protocol/index.ts, supabase/functions/chat/protocol/constants.ts, docs/chat-known-issues.md, ai/tasks/42-chat-result-handle-labels/implementation-log-step-2.md]
last_verified: 2026-11-18
verify: grep -q "former: 'F'" supabase/functions/chat/tools/handles/constants.ts && grep -q 'MAX_ENTRIES = 2000' supabase/functions/chat/tools/handles/constants.ts && grep -q 'MAX_HANDLE_BYTES = 300_000' supabase/functions/chat/tools/handles/constants.ts && grep -q 'MAX_CONVERSATION_BYTES = 900_000' supabase/functions/chat/protocol/constants.ts && grep -q "handles === null) return 'conversation_outdated'" supabase/functions/chat/protocol/index.ts && grep -q 'parseMemory' supabase/functions/chat/protocol/index.ts && test -f supabase/functions/chat/tools/handles/ReplySwap.ts && grep -q 'content.list = { name: handle, id: handle' supabase/functions/chat/tools/items/index.ts && grep -q 'name: handle,' supabase/functions/chat/tools/tool/index.ts && grep -q 'export function handleFields' supabase/functions/chat/tools/tool/index.ts && grep -q 'return { id: handle, name: handle }' supabase/functions/chat/tools/tool/index.ts
related: [chat-quarantined-model-reads-typed-text-the-main-model-never-sees, chat-marks-make-a-call-wait-for-a-card, chat-confirmation-cards-name-only-what-was-read, chat-open-list-name-poses-as-system-text, chat-eval-is-the-owners-paid-run, chat-runs-as-the-caller-conversation-on-the-device]
indexed: false
---

Task 36 step 7a (design points 1, 2, 6, 7, 8 of `backlog/chat-refactoring.md`). It replaced step 6's
`conversation.seen`.

**The rule.** A name or title a user typed never reaches the main model, and neither does an id: a
list, item, person, invitation or email is `⟦L3⟧` (letters `L` list, `I` item, `P` person, `V`
invitation, `E` email, `N` next page; step 7b adds `A` quarantined answer and `T` row text, see [the quarantined model](chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md); step 7d adds `F` former name, below). `HandleMap` (`tools/handles/HandleMap.ts`) holds handle → id/name
for one conversation; it rides in `conversation.handles`, which the phone keeps and sends back. A
planted name therefore cannot pose as an instruction, and a card's names come from the map
([chat-confirmation-cards-name-only-what-was-read](chat-confirmation-cards-name-only-what-was-read.md)).

**Coming back.**
- `resolve()` (`tools/index.ts`, walking the input with `tools/Resolver.ts`) turns id arguments into ids
  before any card or run. A handle the map lacks gives `look_up_first` ("read it again with <tool>"); a
  raw UUID fails the schema `pattern`.
- Text arguments (`title`, `titles`, `name`, `query`) are swapped in **one pass** (`swapText`), so a name
  that holds handle-shaped text stays literal. `V` and `N` in text are `invalid_input`. The 100-code-point
  limit is checked **after** the swap.
- Replies: `ReplySwap` writes names into the streamed events and holds back a partial handle across
  deltas. The transcript keeps the handles as the model wrote them.
- `next`/`after` is an `N` handle standing for the keyset (the owner chose the spec's `N` over the
  design's last-row handle, 2026-11-09).
- Strict tool schemas carry `pattern` (`^⟦L[1-9][0-9]*⟧$`); the owner allowed it, 2026-11-09, after an
  adapter test had forbidden it. Anthropic accepted the non-ASCII literal in the paid functional run
  on Haiku 5.5, 2026-11-09 (log request 13): every strict tool ran, 0 of 104 calls invalid.

**Caps and refusals.** `MAX_ENTRIES = 2000` and `MAX_HANDLE_BYTES = 300_000` (`MAP_WRAPPER_BYTES` is 160 since 7b: `next` has nine letters since 7d, ~150 bytes at nine digits each), whichever comes first;
oldest dropped first; an invitation goes with its list or person; numbers are never reused (`next` only
grows). `parseMemory` (map and step 7b's answers together) refuses a forged one as `invalid_request`. A conversation with no `handles`
(step 6's) is `conversation_outdated` (`checkConversation`). `MAX_CONVERSATION_BYTES = 900_000` gives
`conversation_full`, but a decisions request (a card tap) is exempt so the tap still lands (the owner,
2026-11-09).

**A renamed row's handle shows its new name** (`rename_item` and `rename_list` update the map), so no
handle names the old one, and Haiku wrote the row's handle for it: "flashlight was renamed to
flashlight", "Lista Zakupy ma teraz nazwę Zakupy" (2 of 3 single-row renames, under two prompt wordings
that forbade it, step 7d log Part B 3b–3d). Since 2026-11-13 (the owner, "Fix the code") an applied
rename returns the old name as a **former name**, `⟦F…⟧` (`formerName` in both tools' results; entry
`{ kind: 'former', row, name }`, `HandleMap.former`): no id, swapped like a name in replies and text, not
cleared by a card, marked like any minted handle (`MarkingStore`, when the rename's input held a mark:
the owner chose "like any handle" over never marking, which would let a marked row's text reach another
list with no card by renaming it and then writing its `F`). A prompt sentence alone did not hold the
model back; the handle did at first: 12 of 12 rename replies wrote "⟦F1⟧ is now called ⟦I1⟧" (four
cases ×3, Haiku 5.5, prompt `39d4b659`, 2026-11-13). It did not hold in `items-rename-en`, which later
wrote the item's handle for the old name in most runs. Since 2026-11-16 (the owner) `rename_item`'s
result labels the item's handle `newName`, not `itemId` (`[{ newName, formerName, … }]`), which made
it rare (4 of 60), where four wordings of a prompt line repeating the rule had not; the line was taken
out. Since 2026-11-17 its input takes the new text as `name`, and its description says what
`formerName` shows in a sentence of its own: 0 of 60, and the owner marked issue 7 fixed. **A result
field's name steers what the model takes a handle for**, more than the prompt does: name a handle by
what it shows, in the system prompt's word for it. `newTitle` and `formerTitle` failed 17 of 20 where
`newName` and `formerName` failed 2 of 40. Moving a renamed row to a new handle, so the one the model
passed in keeps the old name, was dropped (the owner, 2026-11-17): the model goes on writing that
handle for the row. Issue 7 in `docs/chat-known-issues.md` holds the figures. Issue 14 is the same
lesson: `list_items` gives the list's and each item's handle three times, as `handle`, `name` and
`id` (the owner, 2026-11-17, marked fixed). Labelled `id` alone, Haiku re-read the list and asked the
quarantined model for titles it had, or said they were missing, in 5 of 40 runs; `handle` alone, 1 of
20; all three, 0 of 40, and 1 of 40 re-read the list against 23. Those three labels were the measured shape. Since 2026-11-18 (the owner, task 42 step 2) every chat tool's result puts each handle under two labels holding the same handle, and `handle` is gone everywhere, `list_items` included; two labels, `name` and `id`, have never been measured, so that is the owner's decision, not a result. `list_items`: the list `{ name, id, role, deletedAt }` (`content.list = { name: handle, id: handle, … }`) and each item `{ name, id, done, createdAt, deletedAt[, exact] }` (`item()` in `tools/tool/index.ts`). `list_lists` rows and `list_notifications`' `actor` and `list`: `{ id, name }` (`handleFields`). `create_list` and `answer_invitation`: `listId`, `listName` (`listFields`, both null when nothing was made or joined). `add_items`: `itemId`, `createdTitle` (both null when not applied). `set_items_done` and `set_items_deleted`: `itemId`, `itemName`. `list_members`, `find_people` and `list_blocked_people`: `userId`, `userName` (`userFields`). An invitation's handle keeps one label. Step 1 of task 42 had given those ten results three labels (`listHandle`, `itemHandle`, `userHandle`). **Unmeasured:** no paid eval has run on prompt `247808829897c0c2`; `items-left-en` and `followup-tick-en` would show whether issue 14 returns, the whole main set (67 of 83 cases call these tools) whether the rest changed; each paid run waits for the owner's go-ahead.
fold them back into one. Since 2026-11-18 (task 42 step 1) ten more results do the same, each handle under three labels holding the same handle: `list_lists` rows and `list_notifications`' `actor` and `list` as `{ id, handle, name }` (`handleFields` in `tools/tool/index.ts`); `create_list` and `answer_invitation` as `listId`, `listName`, `listHandle` (`listFields`, all null when nothing was made or joined); `add_items` as `itemId`, `itemHandle`, `createdTitle`; `set_items_done` and `set_items_deleted` as `itemId`, `itemName`, `itemHandle`; `list_members`, `find_people` and `list_blocked_people` as `userId`, `userHandle`, `userName` (`userFields`). An invitation's handle keeps one label. **Unmeasured:** no paid eval has run on prompt `4c3a3e48c41fb497`; the main set (67 of 83 cases call these tools) waits for the owner's go-ahead.

**Gotcha.** A list's handle moves to the end of the map only when the list itself is read again. Paging
its items past page 1 does not, so about 1,600 newer rows drop it.

**A row the model can't name is found by a `query`, or not at all.** The 2026-11-09 paid run lost two
cases to an invited list (`list_lists` reads only the user's own lists) and stretched a member removal
to six calls (`list_members` showed only handles). So `list_notifications` and `list_members` took a
`query` on 2026-11-10 (the owner). Their database calls take no search, as the app's twins call them,
so both match after the read: the roster whole, the notifications page by page with `next` from every
row read, so a page may match nothing while `next` is set. A new read that returns rows the user
names needs a `query` too.

**Measured 2026-11-09** (log "Size"; a fake chat reading two lists of 1,000 items, the transcript holding
each result once): a full 300 KB map of 100-character names holds ~1,640 rows (ASCII) or ~1,080
(Cyrillic), not 2,000 — the byte cap binds first. The conversation with it is ~520 KB (map ~300 KB,
transcript ~220 KB), leaving ~380 KB before 900 KB; a real model's transcript should meet
`CHAT_MAX_CONTEXT_TOKENS` (60,000, ~180–240 KB of JSON at 3–4 bytes a token, an estimate) first. No
number was changed. Re-measure before raising either cap.
