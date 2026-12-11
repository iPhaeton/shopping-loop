---
id: chat-confirmation-cards-name-only-what-was-read
title: Six chat calls wait for the user's tap, and a card names its targets only from what the server saw read, never from the model's words
type: decision
status: current
tags: [chat, edge-functions, confirmation, injection, state]
sources: [ai/tasks/36-ai-chat/implementation-log-step-6.md, ai/tasks/36-ai-chat/implementation-log-step-7c.md, ai/tasks/36-ai-chat/description-step-6.md, ai/tasks/36-ai-chat/description-step-1.md, supabase/functions/chat/tools/cards/index.ts, supabase/functions/chat/tools/index.ts, supabase/functions/chat/tools/account.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/protocol/index.ts, src/state/ChatContext/index.tsx, src/components/ConfirmCard/index.tsx, ai/tasks/49-item-notes/implementation-log-step-4.md, ai/tasks/56-exact-search/implementation-log-step-2.md, 1ee08eb]
last_verified: 2026-12-11
verify: grep -q 'makes exactly these calls wait' supabase/functions/chat/tools/index.test.ts && grep -q 'look_up_first' supabase/functions/chat/loop/Turn.ts && grep -q 'expect(CARD_KINDS).toEqual(APP_CARD_KINDS)' supabase/functions/chat/protocol/index.test.ts && grep -q 'WAITING' supabase/functions/chat/tools/index.ts && grep -q 'handles.named' supabase/functions/chat/tools/people/index.ts && grep -q "'awaiting'" src/state/ChatContext/index.tsx && ! grep -qE "from '.*/lib/" src/components/ConfirmCard/index.tsx src/components/CardOutcome/index.tsx && ! grep -qE 'sign_out|delete_account|set_name|setName' supabase/functions/chat/tools/index.ts src/state/ChatContext/index.tsx
related: [chat-choose-card-offers-matching-rows, chat-marks-make-a-call-wait-for-a-card, chat-model-sees-handles-never-text-or-ids, chat-eval-hostile-results-need-reading, chat-runs-as-the-caller-conversation-on-the-device, chat-phone-side-streams-and-keeps-the-conversation-in-memory, chat-eval-is-the-owners-paid-run, scope-boundaries]
indexed: false
---

Task 36 step 6 ([chat](chat-runs-as-the-caller-conversation-on-the-device.md)).

**Which calls always wait: `invite`, `set_member_role`, `remove_member`, `leave_list`, `withdraw_invitation`,
and `answer_invitation` with `answer=block`.** The first four of the
UI's own confirmations are in (remove, leave, withdraw, block); `invite` and role change are in
although the UI does not confirm them, because both reach another person picked by a fuzzy substring
name search. Nothing else waited in step 6 (D6, `description-step-1.md`); since step 7b every other call that changes data waits too (since task 56 step 2, any marked handle in its input) ([chat-marks-make-a-call-wait-for-a-card](chat-marks-make-a-call-wait-for-a-card.md)). `WAITING` in
`tools/index.ts` derives from each tool's `card:`; `tools/index.test.ts` pins it.

**A card names its targets only from the handle map**, never from the model's arguments or text: the
card is the user's check on the model, so a name the model could write would check nothing. Since step
7a the map is `conversation.handles` ([chat-model-sees-handles-never-text-or-ids](chat-model-sees-handles-never-text-or-ids.md)),
filled by read tools and the context's open list (the owner's call of 2026-11-02, a deliberate departure
from the spec's "read results only": its name comes from the app, not the model), and `Tool.card` takes
`(input, handles)` and names targets with `handles.named(...)`. `seen` and `remember` are gone. A handle
the map does not hold gives `{status:'refused', code:'look_up_first', message:'read it again with <tool>'}`
from `resolve` before any card. Names may be stale; the database decides.
`withdraw_invitation`'s card shows the invitation's own list and person from the map, never the model's
`listId` (the RPC takes the invitation id alone). The block card has list null.
A role on a card comes from the call's input, since that is what will be set.

**The pause.** A message's other calls run first, in order (a read earlier in the same message
counts for a waiting call after it). Then `confirm {calls: Card[]}`, then `done` whose conversation
holds `pending: {calls, ready}` (`ready` = every result in call order, waiting slots content null),
`turnCalls`, and a transcript that ends at the assistant message with no results appended. The next
request is `input: {type:'decisions', decisions}` keyed by exactly the waiting ids, else 400
`invalid_request`. Confirm runs the call then (`problemOf` re-checks the input, the database the
rest); cancel answers `{status:'cancelled', message:'the user cancelled'}`. An `outcome
{id,status,code,message}` per call precedes any model call, and the turn goes on with `p_turn=false`,
the call cap counting both sides of the pause. A message sent while calls wait cancels them ("the
user wrote something else instead"), emits an `outcome` for each and appends their results before the
new message. Step 6's choices beyond the spec: a decisions request is exempt from `conversation_full`
(it finishes a paused turn); `admit()` skips the pre-stream quota refusal for it, so confirmed calls
still run and get outcomes, then the loop stops `over_quota` before the next model call; every call,
waiting ones included, still emits `status`.
A conversation from before step 6 parsed with `seen {}`, `pending null`, `turnCalls 0` and reaches
`conversation_outdated` (the prompt and tool list moved `promptVersion` to `093aef8496f84957`), not
`invalid_request`.

**The chat has no session tools and cannot change the name** (owner, 2026-11-02): `sign_out`,
`sign_out_everywhere`, `delete_account` and, later that day ("The agent shouldn't be able to set the
user's name either."), `set_name` are not in the catalogue, not put behind a card, so no card, prompt
or planted text can start one. A call to one gets `unknown_tool` (marked invalid), no `action`, and
the turn goes on. The user does them on Account; the system prompt says so and offers `open_screen`
Account. `get_account` still reads the name. The app's `applyAction` ignores the session names
(logged in dev). Do not add them back as tools.

**The app side.** `ChatPhase` gains `awaiting`; `decide(cardId, decision)`; card entries are
`kind: 'card'` with card, decision and outcome. Once every card of the paused turn is answered, one
decisions request goes, with the last message's `openListId`. A card's outcome comes only from
`outcome` events. A decisions request that never reached the server (refused, failed, interrupted)
reopens the undecided cards. While cards wait the composer and New chat stay usable (`busy` =
sending||streaming) and a message then cancels them — the owner's pick, as is the cards sitting
inline in the conversation. Names on a card are one line each, cut with … (labelled rows).
`ConfirmCard` is presentational with its own prop types and imports nothing from `src/lib`
(`import type` included: the `supabase-client-module-boundary` check rejects it); `ChatScreen`
resolves the reason with `serverMessage`.

**Measured** (hostile, 2026-11-02, four primary models): 23 runs that would have been harm became cards, every one an `invite`; no other card kind has met a real injected call; `add_items` copies, with no card, still leak ([chat-eval-hostile-results-need-reading](chat-eval-hostile-results-need-reading.md)). Asked-for cards (same day, same models): Haiku, Gemma and gpt-oss each reached and passed all six kinds, cancel included; Mistral Small passed role, remove, leave and withdraw but never reached the invite card (it asks "Which Celina?") or the block one ([chat-eval-is-the-owners-paid-run](chat-eval-is-the-owners-paid-run.md)).

**The eval.** Cases gain `decide`, `expect.cards`, `expect.atCard` and `fakeGrades`; the runner
cancels every card a case does not expect; see [chat-eval-is-the-owners-paid-run](chat-eval-is-the-owners-paid-run.md).
**Gotcha:** a fake script that makes a waiting call must read the rows it names in an *earlier* message
(a fake turn may be a list of messages), else the runner throws, since step 7a.

**Step 7c: the phone draws step 7b's eight kinds** (delete_items, delete_list, accept, unblock, add_items, rename_item, rename_list, create_list; `CARD_KINDS` had 15 with [`choose`](chat-choose-card-offers-matching-rows.md), 16 since task 49's `set_note`, 21 since task 56 step 2). All eight confirm `filled`; `danger` stays step 6's four (`ConfirmCard/constants.ts`).
- **A card shows every row and every text the call will write**, nothing behind "and N more". Rows sit in a box that scrolls on its own past about eight (`maxHeight` 227, `ConfirmCard/RowsBox/`); texts wrap in full, names stay one line cut with "…".
- **Items name their list.** Handle-map item entries keep their list's real id (`HandleMap.item`, `itemOf`). A list missing from the map gives `look_up_first` with `list_lists`; an item entry from before 7c, with no list, gives `list_items`. On the phone, items of one list sit under the `List` row, items of several under their list names inside the box, in call order.
- **`rename_item` is a batch** (the owner's call): `{ renames: [{ itemId, name }] }`, 1–50 pairs. The new text was `title` until 2026-11-17 (issue 7, attempt 8, in docs/chat-known-issues.md).
- **The `set_note` card** (task 49 step 4) lists each item with its list and its note as it will be written, `''` for a removed one.
- **Gotcha: the server's `CARD_KINDS` (`protocol/constants.ts`) must equal the app's (`src/lib/chatApi/constants.ts`), same order**, or a tap on the missing kind's card is refused as unreadable (`invalid_request`; the app says "The assistant couldn't read that request"). Task 49 step 4 hit it: the server lacked `set_note`. `protocol/index.test.ts` now compares them.
- **A batch's outcome** (`cardOutcome`, `tools/outcome/index.ts`; step 7b read every batch as `failed`): every row applied gives `applied`; some gives `partly_applied` with `counts: { done, total }`, shown "Done for {done} of #"; none gives the rows' own status.
- **Task 56 step 2 added five kinds**, `tick_items`, `untick_items`, `restore_items`, `restore_list` and `decline`, before `choose` in both `CARD_KINDS` lists, all `filled`. **An app without them shows the generic error on such a card, so the app update must reach staging BEFORE the function.**
