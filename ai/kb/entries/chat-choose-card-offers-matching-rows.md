---
id: chat-choose-card-offers-matching-rows
title: When words match several lists, items or people the chat's main model calls offer_choice, a choose card whose answer is a row's id or cancel, and the pick clears that row's mark alone
type: decision
status: current
tags: [chat, edge-functions, confirmation, step-7c]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7c.md, ai/tasks/36-ai-chat/description-step-7c.md, supabase/functions/chat/tools/choose/index.ts, supabase/functions/chat/protocol/index.ts, supabase/functions/chat/loop/index.ts, src/components/ChooseCard/index.tsx]
last_verified: 2026-11-12
verify: test -f supabase/functions/chat/tools/choose/index.ts && grep -q 'chosen' supabase/functions/chat/loop/index.ts && grep -q 'clearConfirmed(content.row)' supabase/functions/chat/loop/index.ts && test -f src/components/ChooseCard/index.tsx
related: [chat-confirmation-cards-name-only-what-was-read, chat-marks-make-a-call-wait-for-a-card, chat-model-sees-handles-never-text-or-ids]
indexed: false
---

Task 36 step 7c, design point 11 of `backlog/chat-refactoring.md`. When the user's words match more than one list, item or person, the main
model calls `offer_choice { question, rows }` instead of asking in text (the system prompt says so, for people too; it replaced step 1's "ask which, naming the candidates" and step 3's "list them and ask which").

- **Input:** 2–10 L/I/P handles, a question of 1–200 code points, and `keepsHandles`. The call always waits on a card of kind `choose` (the 15th of `CARD_KINDS`); it can wait in `pending` beside confirmation cards of the same model message.
- **The card shows rows by name only**, each with its real id from the handle map; the question has its handles swapped as in a reply (`swapReply`). Two rows with one name look alike: accepted gap 3, the owner's choice.
- **The answer is the picked row's real id, or `cancel`, never `confirm`.** `checkInput` (`protocol/index.ts`) accepts only an id that card showed, and refuses a `choose` card not made by `offer_choice` and the reverse.
- **The loop turns the id back into its handle** (`chosen`); the result is `{ status: 'chosen', row: <handle> }` and **that row's mark alone clears** ([chat-marks-make-a-call-wait-for-a-card](chat-marks-make-a-call-wait-for-a-card.md)). Cancel, or a message typed instead, answers `cancelled` and clears nothing.
- **App:** `src/components/ChooseCard/` fills the picked row with a check and fades the others; Cancel is labelled "Don't pick any" for VoiceOver and is half a row wide.
