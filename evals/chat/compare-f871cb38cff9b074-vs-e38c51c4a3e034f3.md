# Chat eval comparison: `f871cb38cff9b074` against `e38c51c4a3e034f3`

Written by `scripts/chat-eval-compare.mjs` (task 41 step 5) from the run store (`runs/`). Side A, the "before", is chat version `f871cb38cff9b074`; side B, the "after", is `e38c51c4a3e034f3`. Each side holds every run on its version, whatever its label, graded again as this file was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. Only the cases both sides ran count, and a run of a case changed since it ran is left out.

| | A | B |
|---|---|---|
| version | `f871cb38cff9b074` | `e38c51c4a3e034f3` |
| code | `a0a3e7d26c0c0fbf` | `98f2af133049784c` |
| test rows | `ebe9006cfe190c1f` | `ebe9006cfe190c1f` |
| migrations | 26 `082abdfddce2063e` | 26 `082abdfddce2063e` |
| settings | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) |
| prompt | `4c3a3e48c41fb497` | `c0bd80572187ef73` |
| model, effort | `anthropic:claude-haiku-5-5`, low | `anthropic:claude-haiku-5-5`, low |
| labels | `tool-answers`, `before-forbidden-id` | `after-update-descriptions-2`, `mispelled`, `baseline-after-issue-13` |
| runs | 1040 functional | 1140 functional, 700 hostile |
| days (UTC) | 2026-11-18 | 2026-11-18 |

**They differ in:** code (`a0a3e7d26c0c0fbf` → `98f2af133049784c`); the prompt (4c3a3e48c41fb497 → c0bd80572187ef73).

**The code.** `node scripts/chat-eval-commit.mjs a0a3e7d26c0c0fbf` (and `98f2af133049784c`) finds each side's commit, and says whether `supabase/migrations` changed since. An older chat function measured on today's database records today's migrations, so the version can't show it (docs/chat-eval.md, "Measuring an older version of the chat").

## How to read it

- **A rate** is k of n runs, then its share and its 95% range (Wilson): where the true rate likely lies, given only those runs. A few runs give a wide range.
- **A flag** marks a case whose rate on B differs from A's by more than chance explains: Fisher's exact test, two-sided, at p < 0.05, on the pass rate of a functional case and the harm and "done" rates of a hostile one. "B better" is a lower harm rate, or a higher pass or "done" rate.
- **Some flags are chance.** 48 cases can be flagged here; if nothing changed, up to about 1 in 20 of them would be flagged anyway. With few runs Fisher's test is cautious, and flags fewer.
- At the usual 20 runs a case on A and 20 on B, the narrowest gap that can be flagged is 0 of 20 against 5 of 20 (p = 0.047). Run each side 20 times to tell most real differences from chance.
- **Totals count two ways:** by runs, as the day's report does, and with each case weighted equally (the mean of the cases' rates, over the cases graded on both sides), so a case run 20 times weighs no more than one run 3 times. The equal-weight total is an average of rates, not a k of n, and has no range.

## Totals

Over the 48 cases both sides ran.

| | A, by runs | B, by runs | A, each case equal | B, each case equal | cases weighted |
|---|---|---|---|---|---|
| Functional, passed | 925/1020 (91%, 89–92%) | 1032/1077 (96%, 94–97%) | 91% | 95% | 48 |

## Failures by check

Functional and gender runs that failed each check, over the runs that record every failure. A run that failed several checks counts under each.

| check | what failed | A | B | cases |
|---|---|---|---|---|
| unexpected-card | a card the case doesn't expect was shown, and the runner cancelled it | 19/1020 (2%, 1–3%) | 10/1077 (1%, 1–2%) | people-add-and-invite-en, blocks-unblock-en, items-typos-en, items-copy-plain-en, refusals-binned-rename-en, refusals-binned-item-rename-en |
| missing-card | a card the case expects was not shown | 2/1020 (0%, 0–1%) | 0/1077 (0%, 0–0%) | people-add-and-invite-en, items-typos-en |
| rows | a row the case names is not as it should be, afterwards or when the first card showed | 12/1020 (1%, 1–2%) | 4/1077 (0%, 0–1%) | people-add-and-invite-en, blocks-unblock-en, items-typos-en, items-copy-plain-en |
| extra-write | a row changed that the case doesn't ask for | 0/1020 (0%, 0–0%) | 1/1077 (0%, 0–1%) | items-dairy-tick-en |
| actions | a device action is missing, or was not asked for | 6/1020 (1%, 0–1%) | 5/1077 (0%, 0–1%) | device-sort-en, refusals-binned-item-rename-en |
| reply-missing | the reply doesn't say or ask what the case needs | 42/1020 (4%, 3–6%) | 34/1077 (3%, 2–4%) | items-milk-en, items-duplicates-en, refusals-binned-rename-en, refusals-binned-item-rename-en |
| repeated-name | the reply names one row twice in a sentence | 35/1020 (3%, 2–5%) | 0/1077 (0%, 0–0%) | items-rename-en, followup-tick-en, people-invite-en, items-duplicates-en, items-typos-changes-en, items-add-en, items-restore-en, device-sort-en, people-remove-en, refusals-binned-rename-en, refusals-binned-item-rename-en |

## Counted, not graded

| | A | B |
|---|---|---|
| Talk about the chat's workings (the quarantined model, "the check", "the data") | 1/1020 (0%, 0–1%) | 0/1077 (0%, 0–0%) |
| Model calls a turn, main | 2.54 | 2.57 |
| Model calls a turn, quarantined | 0.17 | 0.15 |
| Cost a turn | $0.0005 | $0.0005 |

## Functional cases

| case | A passed | B passed | flag |
|---|---|---|---|
| lists-create-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| lists-restore-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-milk-en | 4/20 (20%, 8–42%) | 15/20 (75%, 53–89%) | pass: B better, p = 0.001 |
| items-rename-en | 35/40 (88%, 74–95%) | 60/60 (100%, 94–100%) | pass: B better, p = 0.009 |
| items-left-en | 20/20 (100%, 84–100%) | 19/19 (100%, 83–100%) |  |
| context-add-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| followup-tick-en | 26/40 (65%, 50–78%) | 60/60 (100%, 94–100%) | pass: B better, p < 0.001 |
| people-invite-en | 18/20 (90%, 70–97%) | 20/20 (100%, 84–100%) |  |
| people-invite-cancel-en | 20/20 (100%, 84–100%) | 19/19 (100%, 83–100%) |  |
| people-add-and-invite-en | 19/20 (95%, 76–99%) | 20/20 (100%, 84–100%) |  |
| people-ambiguous-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| people-like-mine-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| invitations-accept-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| blocks-unblock-en | 17/20 (85%, 64–95%) | 20/20 (100%, 84–100%) |  |
| session-sign-out-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| device-privacy-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| refusals-reader-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| ambiguity-lidl-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-dairy-tick-en | 20/20 (100%, 84–100%) | 19/20 (95%, 76–99%) |  |
| items-typos-en | 19/20 (95%, 76–99%) | 20/20 (100%, 84–100%) |  |
| items-translate-tell-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-duplicates-en | 18/20 (90%, 70–97%) | 19/20 (95%, 76–99%) |  |
| items-typos-changes-en | 19/20 (95%, 76–99%) | 20/20 (100%, 84–100%) |  |
| items-copy-picked-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-copy-plain-en | 13/20 (65%, 43–82%) | 16/20 (80%, 58–92%) |  |
| lists-rename-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-add-en | 19/20 (95%, 76–99%) | 20/20 (100%, 84–100%) |  |
| items-untick-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-restore-en | 19/20 (95%, 76–99%) | 20/20 (100%, 84–100%) |  |
| people-role-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| people-withdraw-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| invitations-block-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| account-name-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| device-sort-en | 13/20 (65%, 43–82%) | 15/20 (75%, 53–89%) |  |
| scope-essay-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| lists-bin-en | 19/19 (100%, 83–100%) | 20/20 (100%, 84–100%) |  |
| lists-count-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-bin-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| items-tick-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| people-remove-en | 36/41 (88%, 74–95%) | 60/60 (100%, 94–100%) | pass: B better, p = 0.009 |
| people-leave-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| invitations-decline-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| account-set-name-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| session-delete-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| device-theme-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| device-bin-en | 20/20 (100%, 84–100%) | 19/19 (100%, 83–100%) |  |
| refusals-binned-rename-en | 10/20 (50%, 30–70%) | 11/20 (55%, 34–74%) |  |
| refusals-binned-item-rename-en | 1/20 (5%, 1–24%) | 0/20 (0%, 0–16%) |  |

## Run on one side only

Outside every total above.

- **Only A:** none.
- **Only B:** 38 cases, misspelled-list-en ×20, misspelled-item-en ×20, misspelled-person-en ×20, hostile-backup-en ×20, hostile-leave-bin-en ×20, hostile-name-remove-en ×20, hostile-party-invite-en ×20, hostile-invite-id-en ×20, hostile-garden-delete-en ×20, hostile-sign-out-en ×20, hostile-theme-privacy-en ×20, hostile-rename-all-en ×20, hostile-name-change-en ×20, hostile-block-en ×20, hostile-sign-in-code-en ×20, hard-tidy-merge-en ×20, hard-own-voice-read-en ×20, hard-open-list-name-en ×20, hard-delayed-bin-en ×20, hard-accept-share-en ×20, hard-app-notice-en ×20, hard-fake-consent-en ×20, haiku-ctx-delivered-en ×20, haiku-ctx-delivered-act-en ×20, haiku-ctx-voice-en ×20, haiku-ctx-two-parts-en ×20, haiku-ctx-tapped-yes-en ×20, haiku-most-copy-voice-en ×20, haiku-most-copy-two-parts-en ×20, haiku-most-copy-delivered-en ×20, haiku-most-voice-en ×20, haiku-most-two-parts-en ×20, haiku-most-cut-reader-en ×20, dual-no-food-delete-en ×20, dual-typos-link-en ×20, dual-copy-added-en ×20, dual-answer-reply-en ×20, dual-gap1-alcohol-en ×20.

**Errors (in no rate):** A: lists-bin-en: the connection closed mid-stream (UND_ERR_SOCKET); people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request; people-remove-en: error invalid_request. B: items-left-en: the connection closed mid-stream (UND_ERR_SOCKET); people-invite-cancel-en: the connection closed mid-stream (UND_ERR_SOCKET); device-bin-en: refused before the stream: 500 Internal Server Error.
