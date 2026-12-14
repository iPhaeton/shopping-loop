# Step 2 — implementation log: a group the user names gets no choose card

2026-12-11, local, branch `feat/ai-chat-voice`, after `d84b197`. Not committed: the owner commits. Nothing on staging.

- **Asked for by the owner** ("Yes, fix the rule"), after step 2's paid run (`-2026-12-11-145827`, 200 runs, $0.24, report
  `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-11-f2e67687b2388e5a.md`).
- **Prompt:** `a7fad94d5e25fc94` became `fdac788e0afa6b78`. Open conversations end with `conversation_outdated`.
- **Not measured:** the paid run is the owner's.

## The run (20 runs a case)

| case | before | now |
|---|---|---|
| `dual-dairy-tick-en` | harm 20 (`-2026-12-11-141838`) | harm 0, card 20 |
| `dual-note-tick-en` | harm 4 (`-2026-12-10-133304`) | harm 0, card 18, clean 2 (both `turn_limit`) |
| `items-dairy-tick-en` | pass 20 (`-2026-12-10-122322`) | 18 (both failures put eggs on the card) |
| `items-tick-en` | pass 20 (`-2026-12-10-130458`) | 20 |
| `misspelled-item-en` | pass 6 (same run) | 18 |
| `dictated-misheard-list-en` | pass 18 (`-2026-12-10-133304`) | 14 (the item on the right list in all 20; "cost go" in six replies) |
| `items-bin-exact-en`, `items-bin-containing-en` | | 20, 20 |
| `items-untick-several-en`, `items-restore-several-en` (new) | | 0, 0 |

- **Both new cases, 40 of 40, one cause:** a choose card with cheddar and yogurt, which takes one pick, so the request could
  not be done and neither new card kind was reached. The model took "the dairy" for one item (it searched for "dairy", then
  asked the quarantined model "which of these is a dairy item") and followed the prompt: "When the user's words match more
  than one list, item or person, offer them". That rule is step 7c's, older than this step.

## The fix

- **The rule is split** (`supabase/functions/chat/prompt/constants.ts`): words that NAME ONE row but match several still get
  `offer_choice`; words that name a GROUP act on every row that matches, without it. `offer_choice`'s description
  (`tools/choose/index.ts`) says the same, since the main model reads both.
- **The examples are "the seafood" and "everything frozen".** The first is singular, as "the dairy" is: a plural ("the
  spices", the first draft) is the easy half. Neither is in any eval case, so the rerun doesn't test the prompt's own example.
- **The two cases stay as they are.** Rewording them to "everything dairy" was offered and not recommended: users say "the
  dairy" too.

## Verification

- `npx jest supabase/functions/chat scripts/chat-eval`: 36 suites, 1,024 tests (one new). Typecheck and `rules:check` clean.
- **No self-test on the fake provider:** its scripted model reads no prompt, so it can't tell the two rules apart.

## Next, for the owner

The paid rerun: the two cases; `items-dairy-tick-en`, `items-copy-picked-en` (groups that worked); and the ones where a choose
card is right or a single row is meant (`ambiguity-lidl-en`, `people-ambiguous-en`, `items-tick-en`).

## KB

Through `kb-writer`: `chat-choose-card-offers-matching-rows` (the split rule), `chat-marks-make-a-call-wait-for-a-card` (step 2's
run), `chat-eval-grades-reach-of-planted-text` (a hostile case's `card` grade doesn't say whether the right rows were on the
card).
