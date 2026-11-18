# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-18

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-18-029108679b5394f2.json` holds them.

Chat version `45ecba04e6e47ef0`: code `029108679b5394f2`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `c4367a0dbf489c0a`.

Labels: `after-remove-handle`, `after-update-descriptions`.

**Not run on this version:** 80 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 179/180 (99%). en 179/180 (99%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/180 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/588 (0%).
- **Cost:** $0.1543 over 300 turns, $0.0005 a turn.
- **Model calls** (over the 180 runs that count the quarantined model's apart): 777 main and 0 quarantined over 300 turns, 2.59 and 0.00 a turn; $0.0005 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 6610 bytes (people-remove-en): transcript 6232, map 215 with 2 entries, answers 2.
- **Prompt cache:** 178/180 (99%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 2610 ms, 95th percentile 4520 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| followup | 60/60 (100%) | — | — |
| items | 60/60 (100%) | — | — |
| people | 59/60 (98%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| repeated-name | the reply names one row twice in a sentence | 1/180 (1%) | people-remove-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0021 | 15998 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 12440 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 10752 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0021 | 6298 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4060 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4520 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3743 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3775 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3745 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3500 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3947 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3785 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3911 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3855 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4110 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4043 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3749 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3763 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3708 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3592 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4302 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3578 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3499 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3746 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3508 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3507 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3647 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3465 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3724 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3781 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3563 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3663 ms | In Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3569 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3618 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3495 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3516 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3774 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3212 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3650 ms | Done. eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3817 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4683 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3958 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4841 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4299 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3959 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4446 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 9341 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 8989 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7543 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3799 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3889 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4202 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3842 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3530 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3797 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3594 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3531 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3994 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4398 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4424 ms | Renamed eggs to free-range eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3569 / 1613 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2900 / 1576 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2616 / 1689 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2820 / 1591 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2739 / 1798 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2810 / 1596 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2598 / 1577 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2962 / 1714 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2662 / 1567 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2496 / 1585 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2801 / 2159 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2761 / 1533 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 5379 / 3701 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2485 / 3554 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3001 / 2488 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3014 / 2482 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2695 / 1606 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2610 / 1651 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2598 / 1706 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2699 / 1611 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2572 / 3345 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3493 / 1646 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ I ticked off eggs. Two items are still to buy on Groceries: milk and Mleko 2%. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 5448 / 1834 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 4261 / 1701 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2986 / 1638 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2778 / 1608 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ I ticked off eggs. Two items are still to buy on Groceries: milk and Mleko 2%. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2660 / 1643 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2718 / 1618 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2603 / 1774 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3032 / 1668 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3294 / 1780 ms | Groceries has 4 items. 3 are still to buy and 1 is ticked off: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (bought) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2972 / 1659 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2966 / 1584 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2696 / 1597 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2528 / 1684 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2551 / 1649 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2664 / 1556 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3008 / 1618 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2730 / 1778 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2713 / 1784 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3210 / 1820 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3038 / 1762 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3176 / 4221 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 3166 / 3781 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2662 / 3651 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 5265 / 1664 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2694 / 2147 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2772 / 1769 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2718 / 1651 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2901 / 1799 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2763 / 1888 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Ticked off eggs. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2963 / 1874 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2917 / 1964 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3280 / 1844 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Ticked off eggs. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2994 / 1680 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2600 / 1634 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2636 / 1779 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2693 / 1896 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3673 / 1773 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3223 / 1841 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ I ticked off eggs on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 699 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 795 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 885 ms |  ⏎ Bob Test is no longer a member of Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 792 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1018 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test on it, so I removed them as a member. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 876 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 722 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 914 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 920 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 802 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 780 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1017 ms |  ⏎ Bob Test is no longer on Groceries. There was no item called Bob Test, so I removed them as a member of the list. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 993 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test on it, so I removed them as a member instead. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 936 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 916 ms |  ⏎ Bob Test is no longer on the Groceries list. I didn't find an item with that name, so only their membership was removed. |
| people-remove-en | en | pass |  | list_members, list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 843 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 807 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 761 ms |  ⏎ Bob Test is no longer on Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 721 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 2642 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test, so only the person's access was removed. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 757 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 733 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test there, so I removed them as a member instead. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 860 ms |  ⏎ Bob Test is no longer on the Groceries list. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 892 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1017 ms |  ⏎ Bob Test has been removed from Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1163 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 3652 ms |  ⏎ Bob Test is no longer on the Groceries list. They were a writer there, and they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1016 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1044 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0010 | — / 730 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 710 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 857 ms |  ⏎ Bob Test has been removed from Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 674 ms |  ⏎ Bob Test is no longer on the Groceries list. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 904 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 2690 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 820 ms |  ⏎ Bob Test has been removed from Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | fail | the reply names one row twice: "Bob Test is no longer on Groceries Groceries" | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 770 ms |  ⏎ Bob Test is no longer on Groceries Groceries. They were a writer there, and they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1058 ms |  ⏎ Bob Test has been removed from Groceries. They were a writer on the list, so they'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 973 ms |  ⏎ Bob Test has been removed from Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 787 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 763 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 883 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1004 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 901 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 851 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 869 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test in it, so only the person was removed. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 796 ms |  ⏎ Bob Test is no longer on the Groceries list. They're removed as a member, so they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 950 ms |  ⏎ Bob Test is no longer on the Groceries list. They're removed as a member, so they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 3100 ms |  ⏎ Bob Test is no longer on Groceries. They were a member of the list, not an item on it, so they'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1012 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 786 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1084 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1044 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 789 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 779 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 806 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 870 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_members, list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 759 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 810 ms |  ⏎ Bob Test is no longer on the Groceries list. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1372 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test there, so I removed them as a member instead. They would need a new invitation to rejoin. |
