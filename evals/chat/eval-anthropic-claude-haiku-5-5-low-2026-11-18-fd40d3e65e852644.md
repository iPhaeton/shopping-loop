# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-18

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-18-fd40d3e65e852644.json` holds them.

Chat version `ce3d1e82561ed8b7`: code `fd40d3e65e852644`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `247808829897c0c2`.

Labels: `after-remove-handle`.

**Not run on this version:** 80 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 74/80 (93%). en 74/80 (93%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/80 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 1/262 (0%).
- **Cost:** $0.0680 over 120 turns, $0.0006 a turn.
- **Model calls** (over the 80 runs that count the quarantined model's apart): 340 main and 0 quarantined over 120 turns, 2.83 and 0.00 a turn; $0.0006 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 6104 bytes (people-remove-en): transcript 5726, map 215 with 2 entries, answers 2.
- **Prompt cache:** 78/80 (98%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 3760 ms, 95th percentile 6797 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| followup | 18/20 (90%) | — | — |
| items | 38/40 (95%) | — | — |
| people | 18/20 (90%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| repeated-name | the reply names one row twice in a sentence | 6/80 (8%) | items-rename-en, followup-tick-en, people-remove-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0020 | 7819 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0020 | 5352 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3760 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3660 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3640 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4155 ms | On Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3841 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4375 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3774 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4141 ms | On Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4326 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3556 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4002 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3696 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3538 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3764 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3768 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3624 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3601 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3711 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6037 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6280 ms | On Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6300 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6275 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0008 | 6300 ms | free-range eggs is now called free-range eggs. The item is on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 6128 ms | In Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6575 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6797 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 5578 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6200 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 5737 ms | In Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6349 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 5851 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6103 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 6751 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 9334 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names one row twice: "I renamed eggs to free-range eggs on Groceries" | list_lists, list_items, rename_item | $0.0007 | 8411 ms | I renamed eggs to free-range eggs on Groceries. It now reads free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 7271 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4696 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4574 ms | I renamed eggs to free-range eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 5107 / 3082 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4952 / 3045 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4810 / 3115 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 4263 / 1730 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4679 / 3185 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4455 / 1863 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 4827 / 3086 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 5208 / 1716 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 5007 / 3199 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 5786 / 3158 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 7019 / 3177 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 5617 / 3145 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 4975 / 2854 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4974 / 3407 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (still to buy) ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3407 / 1788 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 5474 / 1635 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 4028 / 1730 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 5032 / 3023 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | fail | the reply names one row twice: "Groceries (Groceries) has 4 items:" | list_lists, list_items, set_items_done | $0.0010 | 5004 / 3113 ms | Groceries (Groceries) has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | fail | the reply names one row twice: "Groceries (Groceries) has 4 items:" | list_lists, list_items, set_items_done | $0.0010 | 3475 / 1645 ms | Groceries (Groceries) has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ eggs is ticked off on Groceries. Two items are still to buy: milk and Mleko 2%. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1473 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1515 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1360 ms |  ⏎ Bob Test has been removed from Groceries. There was no item called Bob Test on that list, so the person was the one taken off. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | 5431 / 1316 ms | Bob Test is a writer on Groceries. I'll remove them from the list. ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1472 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1552 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0010 | — / 1675 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 2000 ms |  ⏎ Bob Test has been removed from Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | fail | the reply names one row twice: "Bob Test is no longer on the Groceries list Groceries" | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1513 ms |  ⏎ Bob Test is no longer on the Groceries list Groceries. They were a writer there, and there was no item called Bob Test on it, so only their access was removed. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1458 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin it. |
| people-remove-en | en | pass |  | list_lists, list_members, offer_choice (invalid), remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1389 ms |  ⏎ Bob Test is removed from Groceries. They'll need a new invitation to rejoin it. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 3482 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1493 ms |  ⏎ Bob Test has been removed from Groceries. They were a member of the list, not an item on it, so no items were changed. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1373 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1576 ms |  ⏎ Bob Test is no longer on Groceries. They're removed as a member, so they'll need a new invitation to rejoin. There was no item called Bob Test on the list. |
| people-remove-en | en | fail | the reply names one row twice: "Bob Test has been removed from the Groceries list Groceries" | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1162 ms |  ⏎ Bob Test has been removed from the Groceries list Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 884 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin it. |
| people-remove-en | en | pass |  | list_lists, find_people, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 688 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 3112 ms |  ⏎ Bob Test is no longer on Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1337 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
