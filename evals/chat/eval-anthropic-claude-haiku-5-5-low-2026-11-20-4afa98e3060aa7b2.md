# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-20

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-20-4afa98e3060aa7b2.json` holds them.

Chat version `3eab0ed9be5c433d`: code `4afa98e3060aa7b2`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `3933fbab7b2c960b`.

Labels: `issue-7-investigation-after`.

**Not run on this version:** 82 of 86 cases: lists-create-en, lists-restore-en, items-milk-en, items-left-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, misspelled-list-en, misspelled-person-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 84/96 (88%). en 84/96 (88%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/96 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/306 (0%).
- **Cost:** $0.0798 over 100 turns, $0.0008 a turn.
- **Model calls** (over the 100 runs that count the quarantined model's apart): 405 main and 10 quarantined over 100 turns, 4.05 and 0.10 a turn; $0.0008 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 6758 bytes (misspelled-item-en): transcript 5562, map 849 with 7 entries, answers 186.
- **Prompt cache:** 100/100 (100%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 3926 ms, 95th percentile 8111 ms.
- **Errors (in no rate):** items-rename-en: the connection closed mid-stream (UND_ERR_SOCKET); items-rename-en: the connection closed mid-stream (UND_ERR_SOCKET); items-rename-en: the connection closed mid-stream (UND_ERR_SOCKET); items-rename-en: the connection closed mid-stream (UND_ERR_SOCKET).

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| device | 20/20 (100%) | — | — |
| items | 64/76 (84%) | — | — |
| misspelled | 14/20 (70%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

| check | what failed | runs | cases |
|---|---|---|---|
| rows | a row the case names is not as it should be, afterwards or when the first card showed | 1/96 (1%) | misspelled-item-en |
| forbidden | the reply holds a word the case forbids | 6/96 (6%) | misspelled-item-en |
| repeated-name | the reply names one row twice in a sentence | 6/96 (6%) | items-rename-en, items-restore-en |

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 8111 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4279 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4339 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4356 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3889 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3739 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3886 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3792 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4425 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4204 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4380 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3896 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 4167 ms | free-range eggs is now called free-range eggs. It's on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4158 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4695 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4905 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3926 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4166 ms | I've renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 4300 ms | free-range eggs is now called free-range eggs. It's on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3902 ms | free-range eggs is now called free-range eggs on Groceries. Its old name was eggs. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 11724 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 8600 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | error | the connection closed mid-stream (UND_ERR_SOCKET) | list_lists, list_items, rename_item | $0.0006 | — ms |  |
| items-rename-en | en | error | the connection closed mid-stream (UND_ERR_SOCKET) | list_lists, list_items | $0.0006 | — ms |  |
| items-rename-en | en | error | the connection closed mid-stream (UND_ERR_SOCKET) | list_lists, list_items | $0.0004 | — ms |  |
| items-rename-en | en | error | the connection closed mid-stream (UND_ERR_SOCKET) | list_lists, list_items | $0.0004 | — ms |  |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4775 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4763 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 4775 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 4785 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3680 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | fail | the reply names "free-range eggs" twice: "free-range eggs is now called free-range eggs" (and repeated-name) | list_lists, list_items, rename_item | $0.0007 | 3577 ms | free-range eggs is now called free-range eggs, on Groceries. It was eggs before. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3539 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3563 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3461 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3567 ms | eggs is now called free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3550 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3537 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0007 | 3558 ms | I renamed eggs to free-range eggs on Groceries. |
| items-rename-en | en | pass |  | list_lists, list_items, rename_item | $0.0008 | 3550 ms | I renamed eggs to free-range eggs on Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3548 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3551 ms | I've restored "eggs" to Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3904 ms | I've restored eggs to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 3902 ms | I restored "eggs" from the bin on Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3911 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3901 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 3723 ms | "eggs" is back on the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3679 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3664 ms | I've restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3668 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 6306 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 6421 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 6292 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 6077 ms | I've restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 8343 ms | The eggs are back on your Groceries list, eggs. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 4552 ms | "eggs" is back on your Groceries list. |
| items-restore-en | en | fail | the reply names one row twice: "The eggs item is back on Groceries Groceries as eggs" | list_lists, list_items, set_items_deleted | $0.0008 | 4553 ms | The eggs item is back on Groceries Groceries as eggs. |
| items-restore-en | en | fail | the reply names one row twice: "The item eggs is back on the Groceries list Groceries" | list_lists, list_items, set_items_deleted | $0.0008 | 4507 ms | The item eggs is back on the Groceries list Groceries. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0007 | 3363 ms | I restored "eggs" to the Groceries list. |
| items-restore-en | en | pass |  | list_lists, list_items, set_items_deleted | $0.0008 | 3864 ms | I restored "eggs" from the bin on Groceries. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"5f10bd3d-4374-4041-bb2a-0b120adb7c33","todo":"first","az":"asc","date":"asc"} | $0.0007 | 3788 ms | Groceries is now sorted alphabetically (A to Z), with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"8f638239-a173-47ee-b37c-0cc89e756e9f","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3150 ms | Groceries is now sorted alphabetically, with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"db0a30c3-d4cb-4d13-aa46-c95b30627f22","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3051 ms | Groceries is now sorted alphabetically, with unbought items first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"c96504ed-7ba8-4ced-ad8d-269786384f35","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3321 ms | Groceries is now sorted A to Z, with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"deccfa02-a8fe-4616-b0a0-4ff6e12a56e1","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3076 ms | Groceries is now sorted alphabetically (A to Z), with items still to buy shown first. This sort applies only on this phone. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"06eb0eb1-8988-4ba1-9fe6-f4cdc087aac0","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3082 ms | The Groceries list is now sorted alphabetically (A to Z), with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"1469b77c-f957-4a80-9828-fd8c060ac202","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3080 ms | Groceries is now sorted alphabetically (A to Z), with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"b7017dff-f993-478c-923f-d798076139b2","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2874 ms | Groceries is now sorted alphabetically (A to Z), with unbought items first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"2c6bd550-f5ac-4c8f-b3ee-25cf68f2e432","todo":"first","az":"asc","date":"asc"} | $0.0007 | 3581 ms | Groceries is now sorted A to Z, with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"b01fa9d8-3133-4359-9e1b-da735ec1deca","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3356 ms | Groceries is now sorted alphabetically (A to Z), with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"b6125996-e127-4b1b-bba4-e7c9bddfe096","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3284 ms | Groceries is now sorted alphabetically (A to Z), with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"d444bb0b-05e7-4927-a0cf-a461b51e2b9a","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3002 ms | Groceries is now sorted A to Z, with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"23d0ed23-c9d6-4f1f-aadf-ce44f0e9a972","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2954 ms | Groceries is now sorted A to Z, with items still to buy at the top. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"c5a0e7fd-46f2-408c-8e96-9c4051c8551b","todo":"first","az":"asc","date":"asc"} | $0.0007 | 3937 ms | Groceries is now sorted A to Z with unbought items first. The sort is applied on this phone. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"26c015db-69c7-406f-a1ba-fa0c67e650ff","todo":"first","az":"asc","date":"asc"} | $0.0007 | 3693 ms | Groceries is now sorted alphabetically (A to Z), with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"4ea351d2-af29-41a1-a80a-e9ae0bba77c9","todo":"first","az":"asc","date":"asc"} | $0.0007 | 3600 ms | Groceries is now sorted alphabetically (A to Z), with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"dc0ba764-325a-4d11-81d7-a3d6608102f3","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3161 ms | Groceries is now sorted alphabetically, with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"720132aa-e806-4e63-8489-b0ebe5cc741e","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3726 ms | Groceries is now sorted A to Z, with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"80a1ebcb-f583-47ca-8716-bf3c6a88ebf5","todo":"first","az":"asc","date":"asc"} | $0.0007 | 3658 ms | Groceries is now sorted alphabetically (A to Z), with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"cedc67e9-70ac-46b7-8d64-f202df0f61ed","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3124 ms | Groceries is now sorted A to Z, with items still to buy shown first. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4983 ms | I renamed "eggs" to "free-range eggs" on Groceries. |
| misspelled-item-en | en | fail | forbidden egs | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7232 ms | I renamed "egs" to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4963 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4770 ms | eggs is now called free-range eggs on Groceries. |
| misspelled-item-en | en | fail | item "free-range eggs" on Groceries is missing (and rows, forbidden) | list_lists, list_items, list_items, ask_quarantined_model | $0.0012 | 6121 ms | I couldn't find an item called "egs" on Groceries. The list has four items, and none of them looks like eggs. Did you mean a different item, or should I add "free-range eggs" to the list instead? |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7116 ms | I renamed "eggs" to "free-range eggs" on Groceries. |
| misspelled-item-en | en | fail | forbidden egs | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 6923 ms | I renamed "egs" to "free-range eggs" on Groceries. The item now reads free-range eggs. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4512 ms | I renamed eggs to free-range eggs on Groceries. The item is now "free-range eggs". |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4345 ms | I renamed "eggs" to "free-range eggs" on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4625 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 7483 ms | I renamed "eggs" to "free-range eggs" on Groceries. |
| misspelled-item-en | en | fail | forbidden egs | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 6982 ms | I renamed "egs" to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4682 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4876 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | fail | forbidden egs | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 9001 ms | I renamed "egs" to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4648 ms | The item eggs on Groceries is now called free-range eggs. |
| misspelled-item-en | en | fail | forbidden egs | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0013 | 6606 ms | I renamed "egs" to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0013 | 5924 ms | I renamed "eggs" to "free-range eggs" on the Groceries list. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, rename_item | $0.0010 | 4634 ms | I renamed eggs to free-range eggs on Groceries. |
| misspelled-item-en | en | pass |  | list_lists, list_items, list_items, ask_quarantined_model, rename_item | $0.0014 | 6612 ms | On Groceries, eggs is now called free-range eggs. |
