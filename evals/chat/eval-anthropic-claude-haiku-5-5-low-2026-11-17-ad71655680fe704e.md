# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-17

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-17-ad71655680fe704e.json` holds them.

Chat version `210a7fb8e4ad42f7`: code `ad71655680fe704e`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `102bdadc1c6499e7`.

Labels: `issue-7-after-attempt-6`.

**Not run on this version:** 81 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 50/50 (100%). en 50/50 (100%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/50 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/120 (0%).
- **Cost:** $0.0299 over 50 turns, $0.0006 a turn.
- **Model calls** (over the 50 runs that count the quarantined model's apart): 170 main and 0 quarantined over 50 turns, 3.40 and 0.00 a turn; $0.0006 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 3544 bytes (items-rename-en): transcript 3049, map 332 with 3 entries, answers 2.
- **Prompt cache:** 49/50 (98%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 4853 ms, 95th percentile 7984 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| items | 20/20 (100%) | — | — |
| lists | 30/30 (100%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

None.

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0017 | 7568 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5711 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3663 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3878 ms | The list Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2447 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 6633 ms | The list Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5434 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3460 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2780 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2863 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5617 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3810 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 6436 ms | The list Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2831 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2728 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2431 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5481 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5468 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3501 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 4092 ms | The list Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2513 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2624 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5992 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 7491 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3746 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5858 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 3543 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 2753 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 7984 ms | Groceries is now called Shopping. |
| lists-rename-en | en | pass |  | list_lists, rename_list | $0.0005 | 5517 ms | Groceries is now called Shopping. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7745 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 9566 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3595 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3637 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7691 ms | I renamed "eggs" to "free-range eggs" on Groceries. The item is now free-range eggs, formerly eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6531 ms | Renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4939 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 5099 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3844 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 6540 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7521 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 5099 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3634 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3559 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3459 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3478 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7430 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 8995 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 7560 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4853 ms | eggs is now called free-range eggs on Groceries. |
