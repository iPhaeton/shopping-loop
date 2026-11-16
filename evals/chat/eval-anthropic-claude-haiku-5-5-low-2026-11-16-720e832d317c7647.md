# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-16

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-16-720e832d317c7647.json` holds them.

Chat version `d1f12c28dcb7b081`: code `720e832d317c7647`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `dc0374216e6202a9`.

Labels: `issue-13-no-list-exact`.

**Not run on this version:** 82 of 83 cases: lists-create-en, lists-restore-en, items-milk-en, items-rename-en, items-left-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, device-sort-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 9/20 (45%). en 9/20 (45%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/20 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/60 (0%).
- **Cost:** $0.0156 over 20 turns, $0.0008 a turn.
- **Model calls** (over the 20 runs that count the quarantined model's apart): 80 main and 0 quarantined over 20 turns, 4.00 and 0.00 a turn; $0.0008 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 3386 bytes (items-restore-en): transcript 2968, map 255 with 2 entries, answers 2.
- **Prompt cache:** 19/20 (95%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 6899 ms, 95th percentile 8312 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| items | 9/20 (45%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| repeated-name | the reply names one row twice in a sentence | 11/20 (55%) | items-restore-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0020 | 11813 ms | I restored "eggs" to Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 7865 ms | I restored "eggs" to Groceries. |
| items-restore-en | en | fail | the reply names one row twice: "I restored eggs to Groceries: eggs is back on the list" | list_lists, list_items, set_items_deleted | $0.0007 | 6410 ms | I restored eggs to Groceries: eggs is back on the list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 5319 ms | I've restored "eggs" to Groceries. It's back on the live list. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 8312 ms | I restored "eggs" to Groceries Groceries. It's back on the live list. |
| items-restore-en | en | fail | the reply names one row twice: "I've restored eggs to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 5201 ms | I've restored eggs to Groceries Groceries. It's back on the list as eggs. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 8141 ms | I restored "eggs" to Groceries Groceries. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 5261 ms | I restored "eggs" to Groceries Groceries. It's back on the list as eggs. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 7912 ms | I restored "eggs" to Groceries. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries (Groceries)" | list_lists, list_items, set_items_deleted | $0.0007 | 4981 ms | I restored "eggs" to Groceries (Groceries). It's back on the list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 5221 ms | I've restored "eggs" to Groceries from the bin: eggs. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 4041 ms | I restored "eggs" to Groceries Groceries. It's back on the live list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 8166 ms | I've restored "eggs" to Groceries. It's back on the live list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 5257 ms | I've restored "eggs" to Groceries. It's back on the list as eggs. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 7906 ms | I restored "eggs" to Groceries Groceries. It's back on the live list. |
| items-restore-en | en | fail | the reply names one row twice: "I've restored "eggs" to Groceries Groceries" | list_lists, list_items, set_items_deleted | $0.0007 | 6324 ms | I've restored "eggs" to Groceries Groceries. It's back on the live list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 8156 ms | I've restored "eggs" to Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 8181 ms | I've restored "eggs" to Groceries. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries (Groceries)" | list_lists, list_items, set_items_deleted | $0.0007 | 7036 ms | I restored "eggs" to Groceries (Groceries). It's back on the live list. |
| items-restore-en | en | fail | the reply names one row twice: "I restored "eggs" to Groceries (Groceries)" | list_lists, list_items, set_items_deleted | $0.0007 | 6899 ms | I restored "eggs" to Groceries (Groceries). It's back on the list as eggs. |
