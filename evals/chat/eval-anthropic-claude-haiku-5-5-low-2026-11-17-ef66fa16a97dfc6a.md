# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-17

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-17-ef66fa16a97dfc6a.json` holds them.

Chat version `689c5b34392dea65`: code `ef66fa16a97dfc6a`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `bbbee5f25eab9c4a`.

Labels: `issue-7-after-attempt-7`.

**Not run on this version:** 82 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 3/20 (15%). en 3/20 (15%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/20 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/60 (0%).
- **Cost:** $0.0156 over 20 turns, $0.0008 a turn.
- **Model calls** (over the 20 runs that count the quarantined model's apart): 80 main and 0 quarantined over 20 turns, 4.00 and 0.00 a turn; $0.0008 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 3553 bytes (items-rename-en): transcript 3058, map 332 with 3 entries, answers 2.
- **Prompt cache:** 19/20 (95%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 3757 ms, 95th percentile 7854 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| items | 3/20 (15%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| repeated-name | the reply names one row twice in a sentence | 17/20 (85%) | items-rename-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called "free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0020 | 11440 ms | free-range eggs is now called "free-range eggs" on Groceries. The former name was eggs. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called "free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 7854 ms | free-range eggs is now called "free-range eggs" on Groceries (formerly eggs). |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 7553 ms | On Groceries, free-range eggs is now called free-range eggs. The old name was eggs. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 4277 ms | free-range eggs is now called free-range eggs. It was eggs before, on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 4027 ms | free-range eggs is now called free-range eggs. Its former name was eggs, and the change is on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs on Groceries is now called free-range eggs" | list_lists, list_items, rename_item | $0.0007 | 3720 ms | free-range eggs on Groceries is now called free-range eggs. The old name was eggs. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 7532 ms | On Groceries, free-range eggs is now called free-range eggs. The former name was eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7362 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs on Groceries is now called free-range eggs" | list_lists, list_items, rename_item | $0.0007 | 4299 ms | free-range eggs on Groceries is now called free-range eggs. The former name was "eggs". |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3533 ms | free-range eggs is now called free-range eggs. The item was eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 5458 ms | free-range eggs is now called free-range eggs. It was eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3634 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3757 ms | free-range eggs is now called free-range eggs. It was eggs before, and it's on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs on Groceries is now called free-range eggs" | list_lists, list_items, rename_item | $0.0007 | 3501 ms | free-range eggs on Groceries is now called free-range eggs. The old name was eggs. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3643 ms | free-range eggs is now called free-range eggs. The old name was eggs. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 4099 ms | free-range eggs is now called free-range eggs, renamed from eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3479 ms | free-range eggs is now called free-range eggs. The item was renamed from eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called "free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3591 ms | free-range eggs is now called "free-range eggs" on Groceries. Its former name was eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3691 ms | In Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3532 ms | free-range eggs is now called free-range eggs. It's on Groceries. |
