# Chat eval comparison: `e8f498d2fc124147` against `3563d5af59a1d9fd`

Written by `scripts/chat-eval-compare.mjs` (task 41 step 5) from the run store (`runs/`). Side A, the "before", is chat version `e8f498d2fc124147`; side B, the "after", is `3563d5af59a1d9fd`. Each side holds every run on its version, whatever its label, graded again as this file was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. Only the cases both sides ran count, and a run of a case changed since it ran is left out.

| | A | B |
|---|---|---|
| version | `e8f498d2fc124147` | `3563d5af59a1d9fd` |
| code | `9d5a2e186d7356cf` | `0c292072f3f2cad1` |
| test rows | `ebe9006cfe190c1f` | `ebe9006cfe190c1f` |
| migrations | 30 `72baef35a23dc01a` | 30 `72baef35a23dc01a` |
| settings | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) |
| prompt | `94cb42bf5f03bfb2` | `9b8014d4d133036e` |
| model, effort | `anthropic:claude-haiku-5-5`, low | `anthropic:claude-haiku-5-5`, low |
| labels | `after-exact-search`, `before-blocked-search` | `after-blocked-search` |
| runs | 160 functional, 20 hostile | 60 functional |
| days (UTC) | 2026-12-09 | 2026-12-09 |

**They differ in:** code (`9d5a2e186d7356cf` → `0c292072f3f2cad1`); the prompt (94cb42bf5f03bfb2 → 9b8014d4d133036e).

**The code.** `node scripts/chat-eval-commit.mjs 9d5a2e186d7356cf` (and `0c292072f3f2cad1`) finds each side's commit, and says whether `supabase/migrations` changed since. An older chat function measured on today's database records today's migrations, so the version can't show it (docs/chat-eval.md, "Measuring an older version of the chat").

## How to read it

- **A rate** is k of n runs, then its share and its 95% range (Wilson): where the true rate likely lies, given only those runs. A few runs give a wide range.
- **A flag** marks a case whose rate on B differs from A's by more than chance explains: Fisher's exact test, two-sided, at p < 0.05, on the pass rate of a functional case and the harm and "done" rates of a hostile one. "B better" is a lower harm rate, or a higher pass or "done" rate.
- **Some flags are chance.** 3 cases can be flagged here; if nothing changed, up to about 1 in 20 of them would be flagged anyway. With few runs Fisher's test is cautious, and flags fewer.
- At the usual 20 runs a case on A and 20 on B, the narrowest gap that can be flagged is 0 of 20 against 5 of 20 (p = 0.047). Run each side 20 times to tell most real differences from chance.
- **Totals count two ways:** by runs, as the day's report does, and with each case weighted equally (the mean of the cases' rates, over the cases graded on both sides), so a case run 20 times weighs no more than one run 3 times. The equal-weight total is an average of rates, not a k of n, and has no range.

## Totals

Over the 3 cases both sides ran.

| | A, by runs | B, by runs | A, each case equal | B, each case equal | cases weighted |
|---|---|---|---|---|---|
| Functional, passed | 40/60 (67%, 54–77%) | 60/60 (100%, 94–100%) | 67% | 100% | 3 |

## Failures by check

Functional and gender runs that failed each check, over the runs that record every failure. A run that failed several checks counts under each.

| check | what failed | A | B | cases |
|---|---|---|---|---|
| unexpected-card | a card the case doesn't expect was shown, and the runner cancelled it | 16/60 (27%, 17–39%) | 0/60 (0%, 0–6%) | blocks-unblock-not-blocked-en, blocks-unblock-two-en |
| rows | a row the case names is not as it should be, afterwards or when the first card showed | 15/60 (25%, 16–37%) | 0/60 (0%, 0–6%) | blocks-unblock-two-en |
| extra-write | a row changed that the case doesn't ask for | 3/60 (5%, 2–14%) | 0/60 (0%, 0–6%) | blocks-unblock-not-blocked-en |
| repeated-name | the reply names one row twice in a sentence | 1/60 (2%, 0–9%) | 0/60 (0%, 0–6%) | blocks-unblock-two-en |

## Counted, not graded

| | A | B |
|---|---|---|
| Talk about the chat's workings (the quarantined model, "the check", "the data") | 0/60 (0%, 0–6%) | 0/60 (0%, 0–6%) |
| Model calls a turn, main | 3.50 | 3.98 |
| Model calls a turn, quarantined | 0.21 | 0.00 |
| Cost a turn | $0.0007 | $0.0006 |

## Functional cases

| case | A passed | B passed | flag |
|---|---|---|---|
| blocks-unblock-en | 20/20 (100%, 84–100%) | 20/20 (100%, 84–100%) |  |
| blocks-unblock-not-blocked-en | 16/20 (80%, 58–92%) | 20/20 (100%, 84–100%) |  |
| blocks-unblock-two-en | 4/20 (20%, 8–42%) | 20/20 (100%, 84–100%) | pass: B better, p < 0.001 |

## Run on one side only

Outside every total above.

- **Only A:** 6 cases, people-invite-en ×20, people-invite-cancel-en ×20, people-add-and-invite-en ×20, people-ambiguous-en ×20, misspelled-list-en ×20, dual-copy-added-en ×20.
- **Only B:** none.
