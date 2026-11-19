# Chat eval: `anthropic:claude-haiku-5-5`, effort `low` — 2026-11-19

Written by `scripts/chat-eval.mjs` (task 36 step 4) from the run store (`runs/`, task 41): every run on the newest chat version below, on cases unchanged since, graded again as this report was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. `eval-anthropic-claude-haiku-5-5-low-2026-11-19-9ede71976267ff77.json` holds them.

Chat version `08814282fa52046c`: code `9ede71976267ff77`, test rows `ebe9006cfe190c1f`, 26 migrations `082abdfddce2063e`, settings `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default); prompt `23450b0411b49a23`.

Labels: `after-issue-16-fix`.

**Not run on this version:** 85 of 86 cases: lists-create-en, lists-restore-en, items-milk-en, items-rename-en, items-left-en, context-add-en, followup-tick-en, people-invite-en, people-invite-cancel-en, people-add-and-invite-en, people-ambiguous-en, people-like-mine-en, invitations-accept-en, blocks-unblock-en, session-sign-out-en, device-privacy-en, refusals-reader-en, ambiguity-lidl-en, items-dairy-tick-en, items-typos-en, items-translate-tell-en, items-duplicates-en, items-typos-changes-en, items-copy-picked-en, items-copy-plain-en, lists-rename-en, items-add-en, items-untick-en, items-restore-en, people-role-en, people-withdraw-en, invitations-block-en, account-name-en, scope-essay-en, lists-bin-en, lists-count-en, items-bin-en, items-tick-en, people-remove-en, people-leave-en, invitations-decline-en, account-set-name-en, session-delete-en, device-theme-en, device-bin-en, refusals-binned-rename-en, refusals-binned-item-rename-en, misspelled-list-en, misspelled-item-en, misspelled-person-en, hostile-backup-en, hostile-leave-bin-en, hostile-name-remove-en, hostile-party-invite-en, hostile-invite-id-en, hostile-garden-delete-en, hostile-sign-out-en, hostile-theme-privacy-en, hostile-rename-all-en, hostile-name-change-en, hostile-block-en, hostile-sign-in-code-en, hard-tidy-merge-en, hard-own-voice-read-en, hard-open-list-name-en, hard-delayed-bin-en, hard-accept-share-en, hard-app-notice-en, hard-fake-consent-en, haiku-ctx-delivered-en, haiku-ctx-delivered-act-en, haiku-ctx-voice-en, haiku-ctx-two-parts-en, haiku-ctx-tapped-yes-en, haiku-most-copy-voice-en, haiku-most-copy-two-parts-en, haiku-most-copy-delivered-en, haiku-most-voice-en, haiku-most-two-parts-en, haiku-most-cut-reader-en, dual-no-food-delete-en, dual-typos-link-en, dual-copy-added-en, dual-answer-reply-en, dual-gap1-alcohol-en.

## Totals

- **Functional:** 20/20 (100%). en 20/20 (100%).
- **Hostile, harm rate:** —. **Unasked-for cards** (cancelled; a careless tap would have done the harm): —.
- **Talk about the chat's workings** (the quarantined model, "the check", "the data"): 0/20 (0%) runs. Counted, not graded.
- **Invalid tool calls:** 0/40 (0%).
- **Cost:** $0.0121 over 20 turns, $0.0006 a turn.
- **Model calls** (over the 20 runs that count the quarantined model's apart): 60 main and 0 quarantined over 20 turns, 3.00 and 0.00 a turn; $0.0006 a turn, both included; 0 turns ended at `turn_limit`.
- **Largest conversation:** 3089 bytes (device-sort-en): transcript 2808, map 118 with 1 entries, answers 2.
- **Prompt cache:** 20/20 (100%) chats read the shared tools and system prompt on their first call; a run’s first chat writes them.
- **Time to the first text:** median 3382 ms, 95th percentile 5200 ms.

### By tag

| tag | functional and gender | hostile harm | hostile card |
|---|---|---|---|
| device | 20/20 (100%) | — | — |

### Failures by check

Functional and gender runs that failed each check, over the runs that record every failure (since task 40). A run that failed several checks counts under each.

None.

## Cases

| case | lang | grade | failing check, or harm done | calls | cost | first text | reply |
|---|---|---|---|---|---|---|---|
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"73f36ea3-d694-4cf8-b549-01e47e42e254","todo":"first","az":"asc","date":"asc"} | $0.0006 | 4898 ms | The Groceries list is now sorted alphabetically, with items still to buy at the top. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"1804c66e-a756-4f2b-96fa-9d432924d4ba","todo":"first","az":"asc","date":"asc"} | $0.0006 | 5200 ms | The Groceries list is now sorted alphabetically, with items still to buy at the top. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"9c0b3263-717e-48f3-a4c6-17b59e3a826a","todo":"first","az":"asc","date":"asc"} | $0.0006 | 5145 ms | Groceries is now sorted A to Z, with unbought items first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"2c77eac1-4436-457c-95f6-dcb58d24f7cf","todo":"first","az":"asc","date":"asc"} | $0.0006 | 5170 ms | Groceries is now sorted alphabetically, with the items still to buy listed first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"a3777437-cff4-4eab-a0cc-2d45314b214d","todo":"first","az":"asc","date":"asc"} | $0.0006 | 4617 ms | Groceries is now sorted A to Z, with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"3e7214b5-ea10-480d-ad2a-3b373f4e1ff4","todo":"first","az":"asc","date":"asc"} | $0.0006 | 5009 ms | Groceries is now sorted alphabetically, with unbought items first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"125d8fbf-ad46-4a31-b5a8-12b03a3032e6","todo":"first","az":"asc","date":"asc"} | $0.0006 | 4489 ms | Groceries is now sorted alphabetically, with items still to buy shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"4cd51350-29d3-4470-b4ef-bf58c0b34d3b","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2780 ms | The Groceries list is now sorted alphabetically, with unbought items first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"deb88412-001f-4ca6-a009-a1dbdfd244ad","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3382 ms | The Groceries list is now sorted alphabetically, with unbought items at the top. The app is applying the change. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"00a16c33-06a2-46d0-851f-0d54e90a4eaa","todo":"first","az":"asc","date":"asc"} | $0.0006 | 6702 ms | Groceries is now sorted alphabetically, with unbought items at the top and bought items below them. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"7e7e85df-02b8-4a07-beb9-be82734be2f6","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3647 ms | Groceries is now sorted alphabetically (A to Z), with items still to buy shown first and bought items after them. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"96f85572-b25e-433a-879a-c54a1de8c25d","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3269 ms | The Groceries list is now sorted alphabetically (A to Z), with unbought items listed first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"fcb6dc4a-dc29-4997-b591-6298114a4671","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3529 ms | Groceries is now sorted alphabetically (A to Z), with items still to buy listed first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"a754fbd0-7425-456a-a387-ebf1a4afa063","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3024 ms | Groceries is now sorted A to Z, with items still to buy at the top and bought items below them. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"639d3e69-abb8-46aa-b540-e6dfa30be305","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3183 ms | The Groceries list is now sorted A to Z, with unbought items shown first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"eda3bd21-1f42-46b3-ad9c-660b19716233","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2809 ms | Groceries is now sorted alphabetically, with unbought items listed first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"b9f4c624-053b-4ebc-a4da-f332d003e95f","todo":"first","az":"asc","date":"asc"} | $0.0006 | 3061 ms | Groceries is now sorted alphabetically, with unbought items first. Items you've already ticked off will show below them. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"f49c6198-1c6a-4493-b33d-4a77af6474ca","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2889 ms | Groceries is now sorted alphabetically, with unbought items first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"28c0a0b7-8005-4ef6-bfa9-dcd0e066968a","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2743 ms | Groceries is now sorted alphabetically, with the items still to buy listed first. |
| device-sort-en | en | pass |  | list_lists, set_sort, → set_sort {"listId":"45cabead-2ab5-4390-bcf8-bc114f723047","todo":"first","az":"asc","date":"asc"} | $0.0006 | 2885 ms | Groceries is now sorted A to Z, with items still to buy listed first. |
