# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-17

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-17-14040b158ed18607.json` holds them.

Chat version `610e2a599ef1bf5e`: code `14040b158ed18607`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `6061db284e327ef6`.

Labels: `issue-14-after-attempt-1`.

**Not run on this version:** 82 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-rename-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 19/20 (95%). en 19/20 (95%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/20 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/48 (0%).
- **Cost:** $0.0158 over 20 turns, $0.0008 a turn.
- **Model calls** (over the 20 runs that count the quarantined model's apart): 68 main and 1 quarantined over 20 turns, 3.40 and 0.05 a turn; $0.0008 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 9545 bytes (items-left-en): transcript 8729, map 653 with 5 entries, answers 2.
- **Prompt cache:** 19/20 (95%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 3927 ms, 95th percentile 9033 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| items | 19/20 (95%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| reply-missing | the reply doesn't say or ask what the case needs | 1/20 (5%) | items-left-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-left-en | en | pass |  | list_lists, list_items, list_items | $0.0021 | 10086 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3886 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3927 ms | Groceries has three items still to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | fail | the reply doesn't say "milk" (and reply-missing, reply-missing) | list_lists, list_items, ask_quarantined_model | $0.0011 | 9033 ms | Still to buy on Groceries: ⏎ No matching items. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3704 ms | Groceries has 3 items left to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items, list_items | $0.0009 | 5721 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 4325 ms | Groceries has three items left to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items, list_items, list_items | $0.0012 | 6894 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3730 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items, list_items | $0.0009 | 6412 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3855 ms | Groceries has 3 items left to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ One item, bread, is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 5462 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3728 ms | Groceries has three items still to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3140 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3294 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 4946 ms | On Groceries, three items are still to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3845 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3219 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items, list_items | $0.0009 | 5361 ms | Three items are still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items, list_items | $0.0009 | 6269 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
