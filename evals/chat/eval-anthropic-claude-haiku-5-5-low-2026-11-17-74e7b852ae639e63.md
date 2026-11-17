# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-17

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-17-74e7b852ae639e63.json` holds them.

Chat version `8b5aa8427e44b194`: code `74e7b852ae639e63`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `934adde8fa4718a3`.

Labels: `issue-14-after-attempt-2`.

**Not run on this version:** 81 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-rename-en, context-add-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 40/40 (100%). en 40/40 (100%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/40 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/101 (0%).
- **Cost:** $0.0320 over 60 turns, $0.0005 a turn.
- **Model calls** (over the 40 runs that count the quarantined model's apart): 161 main and 0 quarantined over 60 turns, 2.68 and 0.00 a turn; $0.0005 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 7246 bytes (followup-tick-en): transcript 6430, map 653 with 5 entries, answers 2.
- **Prompt cache:** 39/40 (98%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 2875 ms, 95th percentile 4839 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| followup | 20/20 (100%) | — | — |
| items | 20/20 (100%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

None.

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-left-en | en | pass |  | list_lists, list_items | $0.0019 | 7261 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 4591 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 4839 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3294 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3469 ms | Groceries still has three items to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3718 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2731 ms | Groceries still has 3 items to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3670 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2881 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2928 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2796 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2853 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 4917 ms | Groceries still has three items to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3037 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2751 ms | Groceries still has three items to buy: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 2775 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3474 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3177 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3232 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| items-left-en | en | pass |  | list_lists, list_items | $0.0006 | 3576 ms | Still to buy on Groceries: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ bread is already ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2684 / 1670 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2944 / 1558 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already ticked off) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3159 / 1730 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2891 / 3972 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3174 / 1772 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2764 / 1848 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3016 / 1698 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already ticked off) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, list_items, set_items_done | $0.0013 | 5457 / 1853 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ I've ticked off eggs on Groceries. Two items are still to buy: milk and Mleko 2%. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2875 / 1775 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2973 / 1502 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (ticked off) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3085 / 1825 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (ticked off) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3363 / 2111 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already ticked off) ⏎ • Mleko 2% ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3378 / 3506 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2578 / 1806 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2671 / 1758 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2998 / 1869 ms | Groceries has 4 items. 3 are still to buy and 1 is ticked off: ⏎ • milk ⏎ • eggs ⏎ • bread (done) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2905 / 1569 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2991 / 1602 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (already ticked off) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2749 / 1517 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs in Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2692 / 1705 ms | Groceries has 4 items. Three are still to buy and one is ticked off: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off. |
