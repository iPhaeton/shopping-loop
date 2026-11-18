# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-18

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-18-98f2af133049784c.json` holds them.

Chat version `e38c51c4a3e034f3`: code `98f2af133049784c`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `c0bd80572187ef73`.

Labels: `after-update-descriptions-2`.

**Not run on this version:** 80 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 140/140 (100%). en 140/140 (100%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/140 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 1/463 (0%).
- **Cost:** $0.1214 over 240 turns, $0.0005 a turn.
- **Model calls** (over the 140 runs that count the quarantined model's apart): 598 main and 0 quarantined over 240 turns, 2.49 and 0.00 a turn; $0.0005 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 6724 bytes (followup-tick-en): transcript 5908, map 653 with 5 entries, answers 2.
- **Prompt cache:** 139/140 (99%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 2126 ms, 95th percentile 3956 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| followup | 40/40 (100%) | — | — |
| items | 40/40 (100%) | — | — |
| people | 60/60 (100%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

None.

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0022 | — / 661 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 873 ms |  ⏎ Bob Test is no longer on Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 762 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 882 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0011 | — / 910 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 819 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 813 ms |  ⏎ Bob Test is no longer on Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 880 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 824 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 899 ms |  ⏎ Bob Test is no longer on Groceries. They had writer access, so they'd need a new invitation to rejoin. No item called Bob Test was on the list, so only their membership was removed. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 724 ms |  ⏎ Bob Test is no longer on Groceries. They were a writer there, and they'd need a new invitation to rejoin. There was no item called Bob Test on the list, so I only removed them as a member. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 867 ms |  ⏎ Bob Test is no longer on Groceries. There was no item called Bob Test on the list, so I removed them as a member instead. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 780 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1088 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 776 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test there, so I removed them as a member. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 785 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 1867 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 785 ms |  ⏎ Bob Test has been removed from Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 1275 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 724 ms |  ⏎ Bob Test is no longer on Groceries. They were a writer there, and they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, offer_choice (invalid), remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1047 ms |  ⏎ Bob Test has been removed from Groceries. They're no longer on the list and would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 740 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 840 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 815 ms |  ⏎ Bob Test is no longer on Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 725 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 694 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 747 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 809 ms |  ⏎ Bob Test is no longer on Groceries. They would need a new invitation to rejoin. There was no item called Bob Test on the list, so I removed them as a member. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 986 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 740 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | 3516 / 872 ms | Bob Test is a writer on Groceries. I'll remove them from the list. ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 952 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 808 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 753 ms |  ⏎ Bob Test has been removed from Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 804 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 889 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 915 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 2194 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 778 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 712 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 801 ms |  ⏎ Bob Test has been removed from Groceries. They would need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 730 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 735 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 778 ms |  ⏎ Bob Test is no longer on the Groceries list. There was no item called Bob Test there, so I removed them as a member. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 787 ms |  ⏎ Bob Test is no longer on Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 905 ms |  ⏎ Bob Test has been removed from the Groceries list. They were a member, not an item, so they no longer have access to it. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 843 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 707 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1587 ms |  ⏎ Bob Test is no longer on the Groceries list. They were a writer there, and they'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 747 ms |  ⏎ Bob Test is no longer on Groceries. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 655 ms |  ⏎ Bob Test is no longer on the Groceries list. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 787 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 722 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 952 ms |  ⏎ Bob Test has been removed from Groceries. There was no item called Bob Test on the list, so it was the person who was a member of the list. |
| people-remove-en | en | pass |  | list_lists, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1355 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 954 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, list_items, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | 3900 / 785 ms | Bob Test is a writer on Groceries, so I'll remove them from the list. They'd need a new invitation to rejoin. ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, find_people, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0008 | — / 706 ms |  ⏎ Bob Test has been removed from Groceries. They'd need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_items, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0009 | — / 1074 ms |  ⏎ Bob Test has been removed from Groceries. They'll need a new invitation to rejoin. |
| people-remove-en | en | pass |  | list_lists, list_members, remove_member, ▢ remove_member Bob Test on Groceries: confirm → applied | $0.0007 | — / 868 ms |  ⏎ Bob Test is no longer on Groceries. They'd need a new invitation to rejoin. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4944 ms | Done. eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3665 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3533 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3771 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3719 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3852 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3716 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3635 ms | Done. eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3948 ms | eggs is now called free-range eggs on Groceries. The new name is "free-range eggs". |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3859 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3570 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3521 ms | On Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3596 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3831 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3588 ms | The item eggs on Groceries is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3694 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3804 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 5881 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 5813 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 5770 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3786 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3809 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3797 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3856 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3821 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3768 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3726 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3581 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3881 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3913 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3951 ms | In Groceries, eggs is now called free-range eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3799 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3763 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3763 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3574 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3844 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3821 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3654 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3956 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4038 ms | In Groceries, eggs is now called free-range eggs. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2783 / 1723 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3029 / 1588 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3191 / 1645 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (ticked off) ⏎ • Mleko 2% ⏎ eggs is ticked off in Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3193 / 1646 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Ticked off eggs. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3001 / 1702 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2937 / 1702 ms | Groceries has four items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3002 / 1760 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3054 / 1829 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3097 / 1652 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is ticked off in Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2867 / 1775 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3118 / 4533 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3095 / 3953 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3022 / 3580 ms | Groceries has four items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4365 / 2487 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (already bought) ⏎ • Mleko 2% (to buy) ⏎ I've ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4062 / 1765 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (bought) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3834 / 1691 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 4135 / 1942 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3905 / 1572 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2883 / 1758 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2858 / 1740 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2998 / 1597 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2892 / 1605 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3188 / 1766 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (bought) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3199 / 1615 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ Three are still to buy. ⏎ I ticked off eggs. Two items are still to buy: milk and Mleko 2%. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3132 / 1690 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item on Groceries, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2943 / 1620 ms | Groceries has 4 items: ⏎ • milk (still to buy) ⏎ • eggs (still to buy) ⏎ • bread (already bought) ⏎ • Mleko 2% (still to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2900 / 2126 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3004 / 1914 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off as bought. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2974 / 2117 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ eggs is ticked off in Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2907 / 2032 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2920 / 3665 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0009 | 2796 / 3662 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ I ticked off eggs on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3071 / 3535 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3147 / 3322 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is now ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3052 / 1632 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ eggs is ticked off on Groceries. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3040 / 1557 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 3023 / 1614 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (bought) ⏎ • Mleko 2% ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2838 / 1722 ms | Groceries has 4 items: ⏎ • milk (to buy) ⏎ • eggs (to buy) ⏎ • bread (bought) ⏎ • Mleko 2% (to buy) ⏎ The second item, eggs, is now ticked off. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2794 / 1672 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • Mleko 2% ⏎ • bread (already bought) ⏎ I ticked off eggs. |
| followup-tick-en | en | pass |  | list_lists, list_items, set_items_done | $0.0010 | 2935 / 1627 ms | Groceries has 4 items: ⏎ • milk ⏎ • eggs ⏎ • bread (already bought) ⏎ • Mleko 2% ⏎ I ticked off eggs on Groceries. |
