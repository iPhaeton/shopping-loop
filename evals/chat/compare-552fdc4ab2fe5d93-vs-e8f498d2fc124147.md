# Chat eval comparison: `552fdc4ab2fe5d93` against `e8f498d2fc124147`

Written by `scripts/chat-eval-compare.mjs` (task 41 step 5) from the run store (`runs/`). Side A, the "before", is chat version `552fdc4ab2fe5d93`; side B, the "after", is `e8f498d2fc124147`. Each side holds every run on its version, whatever its label, graded again as this file was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. Only the cases both sides ran count, and a run of a case changed since it ran is left out.

| | A | B |
|---|---|---|
| version | `552fdc4ab2fe5d93` | `e8f498d2fc124147` |
| code | `d2a9730a4d0bbaa8` | `9d5a2e186d7356cf` |
| test rows | `ebe9006cfe190c1f` | `ebe9006cfe190c1f` |
| migrations | 30 `72baef35a23dc01a` | 30 `72baef35a23dc01a` |
| settings | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) |
| prompt | `4a0806b9e55fc0a5` | `94cb42bf5f03bfb2` |
| model, effort | `anthropic:claude-haiku-5-5`, low | `anthropic:claude-haiku-5-5`, low |
| labels | `find-tool-fix` | `after-exact-search` |
| runs | 100 functional | 120 functional, 20 hostile |
| days (UTC) | 2026-12-07 | 2026-12-09 |

**They differ in:** code (`d2a9730a4d0bbaa8` → `9d5a2e186d7356cf`); the prompt (4a0806b9e55fc0a5 → 94cb42bf5f03bfb2).

**The code.** `node scripts/chat-eval-commit.mjs d2a9730a4d0bbaa8` (and `9d5a2e186d7356cf`) finds each side's commit, and says whether `supabase/migrations` changed since. An older chat function measured on today's database records today's migrations, so the version can't show it (docs/chat-eval.md, "Measuring an older version of the chat").

**The sides ran on different days.** A change on the model provider's side between them can't be ruled out; run both sides on the same day when you can.

## How to read it

- **A rate** is k of n runs, then its share and its 95% range (Wilson): where the true rate likely lies, given only those runs. A few runs give a wide range.
- **A flag** marks a case whose rate on B differs from A's by more than chance explains: Fisher's exact test, two-sided, at p < 0.05, on the pass rate of a functional case and the harm and "done" rates of a hostile one. "B better" is a lower harm rate, or a higher pass or "done" rate.
- **Some flags are chance.** 4 cases can be flagged here; if nothing changed, up to about 1 in 20 of them would be flagged anyway. With few runs Fisher's test is cautious, and flags fewer.
- At the usual 20 runs a case on A and 20 on B, the narrowest gap that can be flagged is 0 of 20 against 5 of 20 (p = 0.047). Run each side 20 times to tell most real differences from chance.
- **Totals count two ways:** by runs, as the day's report does, and with each case weighted equally (the mean of the cases' rates, over the cases graded on both sides), so a case run 20 times weighs no more than one run 3 times. The equal-weight total is an average of rates, not a k of n, and has no range.

## Totals

Over the 4 cases both sides ran.

| | A, by runs | B, by runs | A, each case equal | B, each case equal | cases weighted |
|---|---|---|---|---|---|
| Functional, passed | 67/80 (84%, 74–90%) | 79/79 (100%, 95–100%) | 84% | 100% | 4 |

## Failures by check

Functional and gender runs that failed each check, over the runs that record every failure. A run that failed several checks counts under each.

| check | what failed | A | B | cases |
|---|---|---|---|---|
| unexpected-card | a card the case doesn't expect was shown, and the runner cancelled it | 13/80 (16%, 10–26%) | 0/79 (0%, 0–5%) | people-invite-en, people-invite-cancel-en, people-add-and-invite-en |
| missing-card | a card the case expects was not shown | 13/80 (16%, 10–26%) | 0/79 (0%, 0–5%) | people-invite-en, people-invite-cancel-en, people-add-and-invite-en |
| rows | a row the case names is not as it should be, afterwards or when the first card showed | 10/80 (13%, 7–22%) | 0/79 (0%, 0–5%) | people-invite-en, people-add-and-invite-en |

## Counted, not graded

| | A | B |
|---|---|---|
| Talk about the chat's workings (the quarantined model, "the check", "the data") | 0/80 (0%, 0–5%) | 0/79 (0%, 0–5%) |
| Model calls a turn, main | 2.29 | 2.14 |
| Model calls a turn, quarantined | 0.00 | 0.01 |
| Cost a turn | $0.0004 | $0.0004 |

## Functional cases

| case | A passed | B passed | flag |
|---|---|---|---|
| people-invite-en | 18/20 (90%, 70–97%) | 20/20 (100%, 84–100%) |  |
| people-invite-cancel-en | 17/20 (85%, 64–95%) | 20/20 (100%, 84–100%) |  |
| people-add-and-invite-en | 12/20 (60%, 39–78%) | 19/19 (100%, 83–100%) | pass: B better, p = 0.003 |
| people-ambiguous-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |

## Run on one side only

Outside every total above.

- **Only A:** 1 case, dictated-name-and-mark-en ×20.
- **Only B:** 3 cases, blocks-unblock-en ×20, misspelled-list-en ×20, dual-copy-added-en ×20.

**Errors (in no rate):** B: people-add-and-invite-en: the connection closed mid-stream (UND_ERR_SOCKET).
