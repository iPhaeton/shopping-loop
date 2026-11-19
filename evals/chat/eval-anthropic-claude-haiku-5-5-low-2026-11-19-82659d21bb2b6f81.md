# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-19

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-19-82659d21bb2b6f81.json` holds them.

Chat version `b4e656241b7cc9ed`: code `82659d21bb2b6f81`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `892cb68a5c69b11d`.

Labels: `commit-8295d`.

**Not run on this version:** 83 of 86 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, misspelled-list-en, misspelled-person-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 56/60 (93%). en 56/60 (93%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/60 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 2/215 (1%).
- **Cost:** $0.0572 over 60 turns, $0.0010 a turn.
- **Model calls** (over the 60 runs that count the quarantined model's apart): 275 main and 13 quarantined over 60 turns, 4.58 and 0.22 a turn; $0.0010 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 10311 bytes (misspelled-item-en): transcript 8853, map 892 with 8 entries, answers 405.
- **Prompt cache:** 59/60 (98%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 3767 ms, 95th percentile 7796 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| items | 56/60 (93%) | — | — |
| misspelled | 19/20 (95%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| forbidden | the reply holds a word the case forbids | 1/60 (2%) | misspelled-item-en |
| repeated-name | the reply names one row twice in a sentence | 3/60 (5%) | items-restore-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0022 | 6422 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3707 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3794 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3257 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3737 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3256 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3426 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3658 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3425 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3341 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3494 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3284 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3362 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3618 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3793 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3778 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4050 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3700 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3487 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3470 ms | eggs is now called free-range eggs on Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 3548 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 4311 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to the Groceries list "Groceries"" | list_lists, list_items, set_items_deleted | $0.0007 | 4323 ms | I restored "eggs" to the Groceries list "Groceries". |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 4265 ms | I restored "eggs" to Groceries from the bin. |
| items-restore-en | en | fail | the reply names one row twice: "I've restored "eggs" to the Groceries list (Groceries)" | list_lists, list_items, set_items_deleted | $0.0007 | 4058 ms | I've restored "eggs" to the Groceries list (Groceries). |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 4618 ms | I've restored "eggs" from the bin to Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3547 ms | "eggs" is back on your Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3493 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3520 ms | I've restored eggs to Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3492 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3767 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3504 ms | I've restored eggs to Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 3607 ms | Restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3557 ms | I've restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3654 ms | I've restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3271 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | fail | the reply names one row twice: "I've restored "eggs" to the Groceries list (Groceries)" | list_lists, list_items, set_items_deleted | $0.0008 | 3344 ms | I've restored "eggs" to the Groceries list (Groceries). |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3261 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3495 ms | I've restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3493 ms | I restored "eggs" to the Groceries list. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4547 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7387 ms | Done. On Groceries, eggs is now called free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, ask_quarantined_model, offer_choice (invalid), rename_item | $0.0020 | 10318 ms | In Groceries, eggs is now called free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7394 ms | eggs is now called free-range eggs on Groceries. The item is now "free-range eggs". |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 6830 ms | I renamed "eggs" to "free-range eggs" on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 6395 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 5516 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7062 ms | On Groceries, eggs is now called free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4903 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7085 ms | The item eggs on Groceries is now called free-range eggs. Its new name is free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 5974 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7796 ms | The item eggs on Groceries is now called free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7394 ms | I renamed "eggs" to "free-range eggs" on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, offer_choice (invalid), rename_item | $0.0016 | 7734 ms | The item eggs on Groceries is now called free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7212 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4782 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4628 ms | eggs is now called free-range eggs on Groceries. |
| misspelled-item-en | en | fail | forbidden egs | list_lists, list_items, list_items, rename_item | $0.0010 | 5116 ms | I renamed "egs" to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 9366 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 8707 ms | eggs is now called free-range eggs on Groceries. |
