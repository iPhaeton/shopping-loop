---
id: chat-marks-make-a-call-wait-for-a-card
title: A handle the quarantined model has touched is marked, a mark spreads through tool calls, and a marked target makes eight more calls wait for a card until a confirmed card clears it
type: decision
status: current
tags: [chat, edge-functions, injection, confirmation, step-7b]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7b.md, ai/tasks/36-ai-chat/implementation-log-step-7c.md, ai/tasks/36-ai-chat/description-step-7b.md, docs/chat-accepted-security-gaps.md, supabase/functions/chat/tools/handles/HandleMap.ts, supabase/functions/chat/tools/handles/MarkingStore.ts, supabase/functions/chat/tools/index.ts, supabase/functions/chat/tools/Resolver.ts, supabase/functions/chat/tools/cards/index.ts]
last_verified: 2026-11-12
verify: grep -q 'marked' supabase/functions/chat/tools/handles/HandleMap.ts && grep -q 'clearConfirmed' supabase/functions/chat/tools/handles/HandleMap.ts && test -f supabase/functions/chat/tools/handles/MarkingStore.ts && grep -q 'markedText' supabase/functions/chat/tools/Resolver.ts
related: [chat-quarantined-model-reads-typed-text-the-main-model-never-sees, chat-confirmation-cards-name-only-what-was-read, chat-model-sees-handles-never-text-or-ids]
indexed: false
---

Task 36 step 7b (design point 4). A mark says "words the quarantined model read may have steered this".

**What is marked** (`marked: true` on a map entry, `HandleMap.ts`; it drops with its entry): every row
the quarantined model was shown (once it was called, whatever it answered), its `⟦A⟧` and its `⟦T⟧`s.
`runTool` (`tools/index.ts`) spreads marks through `MarkingStore`: when any handle in a call's input
(an id, inside text, or `N`) is marked, every handle the output mints or reuses is marked. A re-read
keeps the mark. Marks last across turns; a new chat has none.

**Only the user's choice on a card clears marks**: a confirmed card clears the L/I/P/V/E handles in
that call's arguments (`clearConfirmed`), before it runs; `A` and `T` keep theirs. Since step 7c a pick
on a choose card clears the picked row's mark alone (design point 4's own rule). Cancel, a typed message and a turn's end
clear nothing. An accept clears only the **invitation's** mark, not its list's or person's (owner
2026-11-10): clearing those would let the same person's other invitations, whose lists were never
shown, be accepted later with no card. The phone can edit marks (accepted gap 4,
`docs/chat-accepted-security-gaps.md`).

**Eight calls wait only on marks** (step 6's six still always wait):
- `set_items_deleted` binning, any item marked (card `delete_items`, listing every item);
- `set_list_deleted` binning, list marked (`delete_list`);
- `answer_invitation` accept, when the invitation, **its list or its person** is marked. Owner
  2026-11-10: the quarantined model is shown an invitation's list and person, never the invitation, so
  the literal rule let a planted list name steer an accept;
- `unblock_person`, person marked;
- the text writes `add_items`, `rename_item`, `rename_list`, `create_list`, when a text argument holds a
  marked handle (`Resolved.markedText`, set in `tools/Resolver.ts`), **whoever can read the list written
  to**: "fix the typos in Family" still waits, since the typed words came from the quarantined model.
Cards show the text after the swap. Restoring, ticking, declining and a write of plain text run at once.
`Card` gained `items` and `texts`; `CARD_KINDS` has 14, and 15 since step 7c's `choose`. The app (`src/lib/chatApi` `cardOf`) treats an
unknown kind as an unexpected confirm and shows the generic error until step 7c draws them.
