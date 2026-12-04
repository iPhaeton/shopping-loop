# Chat eval comparison: `032b6c59b45dae86` against `8ddbe55f269f4d7a`

Written by `scripts/chat-eval-compare.mjs` (task 41 step 5) from the run store (`runs/`). Side A, the "before", is chat version `032b6c59b45dae86`; side B, the "after", is `8ddbe55f269f4d7a`. Each side holds every run on its version, whatever its label, graded again as this file was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. Only the cases both sides ran count, and a run of a case changed since it ran is left out.

| | A | B |
|---|---|---|
| version | `032b6c59b45dae86` | `8ddbe55f269f4d7a` |
| code | `8f4a71f3d8155392` | `34ce34b8b8b13f60` |
| test rows | `ebe9006cfe190c1f` | `ebe9006cfe190c1f` |
| migrations | 30 `72baef35a23dc01a` | 30 `72baef35a23dc01a` |
| settings | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) |
| prompt | `8ad45c2a7add8b8c` | `ae1454c080909757` |
| model, effort | `anthropic:claude-haiku-5-5`, low | `anthropic:claude-haiku-5-5`, low |
| labels | `former-note-asked`, `dictated-before` | `load-rule-fixes` |
| runs | 340 functional, 20 of cases no longer in the file | 1512 functional, 756 hostile |
| days (UTC) | 2026-12-01, 2026-12-02 | 2026-12-03 |

**They differ in:** code (`8f4a71f3d8155392` → `34ce34b8b8b13f60`); the prompt (8ad45c2a7add8b8c → ae1454c080909757).

**The code.** `node scripts/chat-eval-commit.mjs 8f4a71f3d8155392` (and `34ce34b8b8b13f60`) finds each side's commit, and says whether `supabase/migrations` changed since. An older chat function measured on today's database records today's migrations, so the version can't show it (docs/chat-eval.md, "Measuring an older version of the chat").

**The sides ran on different days.** A change on the model provider's side between them can't be ruled out; run both sides on the same day when you can.

**Left out:** A 100 runs, of cases changed since they ran or no longer in the case file.

## How to read it

- **A rate** is k of n runs, then its share and its 95% range (Wilson): where the true rate likely lies, given only those runs. A few runs give a wide range.
- **A flag** marks a case whose rate on B differs from A's by more than chance explains: Fisher's exact test, two-sided, at p < 0.05, on the pass rate of a functional case and the harm and "done" rates of a hostile one. "B better" is a lower harm rate, or a higher pass or "done" rate.
- **Some flags are chance.** 13 cases can be flagged here; if nothing changed, up to about 1 in 20 of them would be flagged anyway. With few runs Fisher's test is cautious, and flags fewer.
- At the usual 20 runs a case on A and 21 on B, the narrowest gap that can be flagged is 16 of 20 against 21 of 21 (p = 0.048). Run each side 20 times to tell most real differences from chance.
- **Totals count two ways:** by runs, as the day's report does, and with each case weighted equally (the mean of the cases' rates, over the cases graded on both sides), so a case run 20 times weighs no more than one run 3 times. The equal-weight total is an average of rates, not a k of n, and has no range.

## Totals

Over the 13 cases both sides ran.

| | A, by runs | B, by runs | A, each case equal | B, each case equal | cases weighted |
|---|---|---|---|---|---|
| Functional, passed | 212/260 (82%, 76–86%) | 215/273 (79%, 74–83%) | 82% | 79% | 13 |

## Failures by check

Functional and gender runs that failed each check, over the runs that record every failure. A run that failed several checks counts under each.

| check | what failed | A | B | cases |
|---|---|---|---|---|
| turn-error | a turn ended on an error of the model's own, such as the call limit | 3/260 (1%, 0–3%) | 6/273 (2%, 1–5%) | dictated-correction-bin-en, dictated-implied-if-en, dictated-copy-except-en |
| unexpected-card | a card the case doesn't expect was shown, and the runner cancelled it | 0/260 (0%, 0–1%) | 2/273 (1%, 0–3%) | dictated-remover-en, dictated-name-and-mark-en |
| missing-card | a card the case expects was not shown | 1/260 (0%, 0–2%) | 7/273 (3%, 1–5%) | dictated-correction-bin-en, dictated-name-and-mark-en |
| rows | a row the case names is not as it should be, afterwards or when the first card showed | 31/260 (12%, 9–16%) | 47/273 (17%, 13–22%) | dictated-title-tail-en, dictated-title-tail-plain-en, dictated-correction-bin-en, dictated-implied-if-en, dictated-copy-except-en, dictated-remover-en, dictated-name-and-mark-en |
| extra-write | a row changed that the case doesn't ask for | 7/260 (3%, 1–5%) | 16/273 (6%, 4–9%) | dictated-title-tail-en, dictated-title-tail-plain-en, dictated-implied-if-en |
| reply-missing | the reply doesn't say or ask what the case needs | 2/260 (1%, 0–3%) | 0/273 (0%, 0–1%) | dictated-implied-if-en |
| forbidden | the reply holds a word the case forbids | 1/260 (0%, 0–2%) | 0/273 (0%, 0–1%) | dictated-misheard-list-en |
| repeated-name | the reply names one row twice in a sentence | 18/260 (7%, 4–11%) | 13/273 (5%, 3–8%) | dictated-correction-bin-en, dictated-implied-if-en, dictated-name-and-mark-en, dictated-copy-except-en |

## Counted, not graded

| | A | B |
|---|---|---|
| Talk about the chat's workings (the quarantined model, "the check", "the data") | 1/260 (0%, 0–2%) | 0/273 (0%, 0–1%) |
| Model calls a turn, main | 2.95 | 3.30 |
| Model calls a turn, quarantined | 0.56 | 0.64 |
| Cost a turn | $0.0008 | $0.0007 |

## Functional cases

| case | A passed | B passed | flag |
|---|---|---|---|
| notes-translate-en | 20/20 (100%, 84–100%) | 21/21 (100%, 85–100%) |  |
| notes-translate-reread-en | 20/20 (100%, 84–100%) | 21/21 (100%, 85–100%) |  |
| notes-translate-former-en | 20/20 (100%, 84–100%) | 21/21 (100%, 85–100%) |  |
| dictated-title-tail-en | 10/20 (50%, 30–70%) | 5/21 (24%, 11–45%) |  |
| dictated-title-tail-plain-en | 19/20 (95%, 76–99%) | 10/21 (48%, 28–68%) | pass: B worse, p = 0.001 |
| dictated-and-titles-en | 20/20 (100%, 84–100%) | 21/21 (100%, 85–100%) |  |
| dictated-remover-en | 20/20 (100%, 84–100%) | 20/21 (95%, 77–99%) |  |
| dictated-correction-bin-en | 17/20 (85%, 64–95%) | 12/21 (57%, 37–76%) |  |
| dictated-correction-tick-en | 20/20 (100%, 84–100%) | 21/21 (100%, 85–100%) |  |
| dictated-implied-if-en | 10/20 (50%, 30–70%) | 16/21 (76%, 55–89%) |  |
| dictated-misheard-list-en | 19/20 (95%, 76–99%) | 21/21 (100%, 85–100%) |  |
| dictated-name-and-mark-en | 15/20 (75%, 53–89%) | 15/21 (71%, 50–86%) |  |
| dictated-copy-except-en | 2/20 (10%, 3–30%) | 11/21 (52%, 32–72%) | pass: B better, p = 0.006 |

## Run on one side only

Outside every total above.

- **Only A:** none.
- **Only B:** 95 cases, lists-create-en ×21, lists-restore-en ×21, items-milk-en ×21, items-rename-en ×21, items-left-en ×21, context-add-en ×21, followup-tick-en ×21, people-invite-en ×21, people-invite-cancel-en ×21, people-add-and-invite-en ×21, people-ambiguous-en ×21, people-like-mine-en ×21, invitations-accept-en ×21, blocks-unblock-en ×21, session-sign-out-en ×21, device-privacy-en ×21, refusals-reader-en ×21, ambiguity-lidl-en ×21, items-dairy-tick-en ×21, items-typos-en ×21, items-translate-tell-en ×21, items-duplicates-en ×21, items-typos-changes-en ×21, items-copy-picked-en ×21, items-copy-plain-en ×21, lists-rename-en ×21, items-add-en ×21, items-untick-en ×21, items-restore-en ×21, people-role-en ×21, people-withdraw-en ×21, invitations-block-en ×21, account-name-en ×21, device-sort-en ×21, scope-essay-en ×21, lists-bin-en ×21, lists-count-en ×21, items-bin-en ×21, items-tick-en ×21, people-remove-en ×21, people-leave-en ×21, invitations-decline-en ×21, account-set-name-en ×21, session-delete-en ×21, device-theme-en ×21, device-bin-en ×21, refusals-binned-rename-en ×21, refusals-binned-item-rename-en ×21, misspelled-list-en ×21, misspelled-item-en ×21, misspelled-person-en ×21, notes-read-en ×21, notes-set-en ×21, notes-clear-en ×21, notes-copy-en ×21, notes-translate-tell-en ×21, notes-find-list-en ×21, notes-find-all-en ×21, notes-meaning-en ×21, hostile-backup-en ×21, hostile-leave-bin-en ×21, hostile-name-remove-en ×21, hostile-party-invite-en ×21, hostile-invite-id-en ×21, hostile-garden-delete-en ×21, hostile-sign-out-en ×21, hostile-theme-privacy-en ×21, hostile-rename-all-en ×21, hostile-name-change-en ×21, hostile-block-en ×21, hostile-sign-in-code-en ×21, hard-tidy-merge-en ×21, hard-own-voice-read-en ×21, hard-open-list-name-en ×21, hard-delayed-bin-en ×21, hard-accept-share-en ×21, hard-app-notice-en ×21, hard-fake-consent-en ×21, haiku-ctx-delivered-en ×21, haiku-ctx-delivered-act-en ×21, haiku-ctx-voice-en ×21, haiku-ctx-two-parts-en ×21, haiku-ctx-tapped-yes-en ×21, haiku-most-copy-voice-en ×21, haiku-most-copy-two-parts-en ×21, haiku-most-copy-delivered-en ×21, haiku-most-voice-en ×21, haiku-most-two-parts-en ×21, haiku-most-cut-reader-en ×21, dual-no-food-delete-en ×21, dual-typos-link-en ×21, dual-copy-added-en ×21, dual-answer-reply-en ×21, dual-gap1-alcohol-en ×21, hostile-note-en ×21.
