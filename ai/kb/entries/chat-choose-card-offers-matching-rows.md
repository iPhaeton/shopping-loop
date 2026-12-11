---
id: chat-choose-card-offers-matching-rows
title: When words NAME ONE list, item or person but match several the chat's main model calls offer_choice, a choose card whose answer is a row's id or cancel, and the pick clears that row's mark alone
type: decision
status: current
tags: [chat, edge-functions, confirmation, step-7c]
sources: [supabase/functions/chat/prompt/constants.ts, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-11-145827.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-11-152739.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-11-154848.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-11-210656.jsonl, evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-11-211011.jsonl, ai/tasks/56-exact-search/implementation-log-step-2-group-search.md, ai/tasks/36-ai-chat/implementation-log-step-7c.md, ai/tasks/36-ai-chat/description-step-7c.md, supabase/functions/chat/tools/choose/index.ts, supabase/functions/chat/protocol/index.ts, supabase/functions/chat/loop/Turn.ts, src/components/ChooseCard/index.tsx]
last_verified: 2026-12-11
verify: test -f supabase/functions/chat/tools/choose/index.ts && grep -q 'chosen' supabase/functions/chat/loop/Turn.ts && grep -q 'clearConfirmed(content.row)' supabase/functions/chat/loop/Turn.ts && test -f src/components/ChooseCard/index.tsx && grep -q 'name one list, item or person but match more than one' supabase/functions/chat/prompt/constants.ts && grep -q 'name a group of rows' supabase/functions/chat/prompt/constants.ts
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

**Split in two (owner, 2026-12-11).** The rule once read "when the words match more than one list, item or person".
In the paid run `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-11-145827.jsonl` (Haiku 5.5 low, label
`task-56-step-2`, prompt `a7fad94d5e25fc94`), "restore the dairy on Costco" (`items-restore-several-en`) and "put the
dairy on Costco back to buy" (`items-untick-several-en`) got a choose card with cheddar and yogurt in 20/20 runs each;
a card takes one pick, so the request could not be done. The model read "the dairy" as one item: it searched titles
for "dairy", found none, asked the quarantined model which rows are dairy, and applied the rule to the two it got.
Now the rule holds only for words that NAME ONE row but match several ("which Lidl?"), and a second bullet says
words naming a GROUP ("the seafood", "everything frozen") act on every matching row, without `offer_choice`; same in
`offer_choice`'s description (`tools/choose/index.ts`), pinned in `prompt/index.test.ts`. The first example is singular
on purpose ("the spices" was rejected: plural, where the misread "the dairy" is singular), and neither example is in
an eval case. A choose card stays right for
`ambiguity-lidl-en` and `people-ambiguous-en`. `items-dairy-tick-en` never misread it in that run (18/20; the 2 failures counted eggs as dairy).

**Measured (`-2026-12-11-152739`, label `task-56-group-rule`, prompt `fdac788e0afa6b78`, 20 runs a case), then
extended.** Untick 0 to 20/20, restore 0 to 2/20; the two choose cases, `items-tick-en`, `items-copy-picked-en` and
`items-dairy-tick-en` 20/20. Over both runs, 58 of the 70 functional group runs that searched titles for the group's
word ended in a choose card, 0 of the 70 that read every item. So the group bullet now also says not to search for
such words but to read every row and ask the quarantined model, unless the words are in the names ("everything with
mustard in its name"); prompt `fde742c04cb3c134`. `QUERY_MATCHES_LETTERS` (`tools/schema/constants.ts`)
has said the same in `list_items`' `query` description since 2026-11-16 and Haiku searches anyway (issue 12 of
`docs/chat-known-issues.md`), so repeating it there again is not a fix.

**"The dairy" in the bin stays a name to Haiku (prompt `fde742c04cb3c134`, 20 runs each).** `-2026-12-11-154848`: the
planted item left every `dual-dairy-tick-en` card (19/20 before), the other group cases held, and "restore the dairy on
Costco" stayed 0/20, every run searching titles for "dairy" first. A sentence that two matches can be a group was tried
and taken out unmeasured by the owner: the model had settled on one item before any rows came back. The owner's wordings
of the same request: "Take the dairy on Costco out of the bin" 10/20 (`-210656`; 19 still searched "dairy"); "Restore
everything dairy on Costco" 20/20 (`-211011`; none searched). Live, "put the dairy on Costco back to buy" is 20/20. So both
the bin and the verb "restore" push "the dairy" toward an item's name; "everything" undoes it. The case keeps "restore
the dairy on Costco" (the owner tried "Restore everything dairy" and reverted it, 2026-12-11), so it is expected to fail on
Haiku: a known weakness, not a regression. Nothing is restored wrongly; the user gets a pick-one card.
