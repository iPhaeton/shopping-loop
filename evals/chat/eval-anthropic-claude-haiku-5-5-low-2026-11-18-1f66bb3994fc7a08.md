# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-18

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-18-1f66bb3994fc7a08.json` holds them.

Chat version `e2201c9200db009a`: code `1f66bb3994fc7a08`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `5a8b572d88b699bb`.

Labels: `after-forbidden-id`.

**Not run on this version:** 80 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 57/60 (95%). en 57/60 (95%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/60 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 1/195 (1%).
- **Cost:** $0.0534 over 100 turns, $0.0005 a turn.
- **Model calls** (over the 60 runs that count the quarantined model's apart): 261 main and 0 quarantined over 100 turns, 2.61 and 0.00 a turn; $0.0005 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 6991 bytes (followup-tick-en): transcript 6175, map 653 with 5 entries, answers 2.
- **Prompt cache:** 58/60 (97%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 2796 ms, 95th percentile 4993 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| followup | 19/20 (95%) | — | — |
| items | 18/20 (90%) | — | — |
| people | 20/20 (100%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| repeated-name | the reply names one row twice in a sentence | 3/60 (5%) | items-rename-en, followup-tick-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0021 | 9465 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0020 | 6550 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 5139 ms | The item eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4075 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3725 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3695 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3814 ms | The item eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3684 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3603 ms | The item eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3628 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4463 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3888 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3857 ms | free-range eggs is now called free-range eggs. It's on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4234 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3871 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3534 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3648 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names one row twice: "I renamed eggs to free-range eggs" | list_lists, list_items, rename_item | $0.0007 | 3752 ms | I renamed eggs to free-range eggs. It's now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3857 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3540 ms | The item eggs is now called free-range eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 5311 / 2077 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4993 / 2094 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3203 / 2080 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3159 / 1632 ms | Groceries has 4 items. Three are still to buy and one is ticked off: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (bought) ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3250 / 1725 ms | Your Groceries list has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2975 / 1774 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2967 / 1798 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ I've ticked off eggs on Groceries. Two items are still to buy: milk and Mleko 2%. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3235 / 1716 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3180 / 1844 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ eggs is ticked off as bought. Two items are still to buy: milk and Mleko 2%. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3305 / 1850 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3718 / 1662 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3421 / 1799 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3186 / 1745 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3147 / 1781 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2988 / 1673 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2796 / 1780 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3159 / 1786 ms | Groceries has 4 items, 3 still to buy and 1 already ticked off: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2845 / 1664 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ I ticked off eggs on Groceries. Two items are still to buy. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3247 / 1752 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought on Groceries. |
| followup-tick-en | en | fail | the reply names one row twice: "Groceries (Groceries) has 4 items:" | list_lists, list_items, set_items_done | $0.0010 | 3103 / 1719 ms | Groceries (Groceries) has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ eggs is ticked off as bought. Two items are still to buy: milk and Mleko 2%. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 795 ms |  ⏎ Bob Test is no longer on Groceries. They had writer access, so they can't see or change the list anymore unless invited again. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 2506 ms |  ⏎ Bob Test is no longer on Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1034 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 848 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 872 ms |  ⏎ Bob Test has been removed from Groceries. They were a writer there, and they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 898 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 928 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 840 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 877 ms |  ⏎ Bob Test has been removed from Groceries. They were a writer on the list, and they'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 933 ms |  ⏎ Bob Test is no longer on Groceries. They were a writer there, and they'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1028 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 3443 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. There was no item called Bob Test on the list, so I took "remove" to mean removing them as a member. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 899 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 787 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 709 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 902 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1174 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 812 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 841 ms |  ⏎ Bob Test has been removed from Groceries. There was no item with that name on the list, so I only removed the person's access. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items (invalid), list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0011 | — / 2769 ms |  ⏎ Bob Test is no longer a member of Groceries. They'd need a new invitation to rejoin. |
