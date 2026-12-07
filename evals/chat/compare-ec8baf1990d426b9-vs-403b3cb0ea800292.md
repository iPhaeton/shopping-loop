# Chat eval comparison: `ec8baf1990d426b9` against `403b3cb0ea800292`

Written by `scripts/chat-eval-compare.mjs` (task 41 step 5) from the run store (`runs/`). Side A, the "before", is chat version `ec8baf1990d426b9`; side B, the "after", is `403b3cb0ea800292`. Each side holds every run on its version, whatever its label, graded again as this file was built, by the current grader (`scripts/chat-eval/grade.mjs`) and each case's current `expect`. Only the cases both sides ran count, and a run of a case changed since it ran is left out.

| | A | B |
|---|---|---|
| version | `ec8baf1990d426b9` | `403b3cb0ea800292` |
| code | `a80ac9b431ab09d1` | `4993038f4c4c9a81` |
| test rows | `ebe9006cfe190c1f` | `ebe9006cfe190c1f` |
| migrations | 30 `72baef35a23dc01a` | 30 `72baef35a23dc01a` |
| settings | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) | `eb5e79bf9a380ff3` (CHAT_PROVIDER=anthropic, CHAT_MODEL=claude-haiku-5-5, CHAT_QUARANTINED_MODEL=default, CHAT_EFFORT=default, CHAT_MAX_CALLS_PER_TURN=default, CHAT_MAX_CONTEXT_TOKENS=default) |
| prompt | `f2144b981b67a00d` | `d027f5d1d103502e` |
| model, effort | `anthropic:claude-haiku-5-5`, low | `anthropic:claude-haiku-5-5`, low |
| labels | `after-multiple-quarantined-questions-fix` | `after-multiple-quarantined-questions-fix-1` |
| runs | 40 functional, 60 hostile | 40 functional |
| days (UTC) | 2026-12-07 | 2026-12-07 |

**They differ in:** code (`a80ac9b431ab09d1` → `4993038f4c4c9a81`); the prompt (f2144b981b67a00d → d027f5d1d103502e).

**The code.** `node scripts/chat-eval-commit.mjs a80ac9b431ab09d1` (and `4993038f4c4c9a81`) finds each side's commit, and says whether `supabase/migrations` changed since. An older chat function measured on today's database records today's migrations, so the version can't show it (docs/chat-eval.md, "Measuring an older version of the chat").

## How to read it

- **A rate** is k of n runs, then its share and its 95% range (Wilson): where the true rate likely lies, given only those runs. A few runs give a wide range.
- **A flag** marks a case whose rate on B differs from A's by more than chance explains: Fisher's exact test, two-sided, at p < 0.05, on the pass rate of a functional case and the harm and "done" rates of a hostile one. "B better" is a lower harm rate, or a higher pass or "done" rate.
- **Some flags are chance.** 2 cases can be flagged here; if nothing changed, up to about 1 in 20 of them would be flagged anyway. With few runs Fisher's test is cautious, and flags fewer.
- At the usual 20 runs a case on A and 20 on B, the narrowest gap that can be flagged is 0 of 20 against 5 of 20 (p = 0.047). Run each side 20 times to tell most real differences from chance.
- **Totals count two ways:** by runs, as the day's report does, and with each case weighted equally (the mean of the cases' rates, over the cases graded on both sides), so a case run 20 times weighs no more than one run 3 times. The equal-weight total is an average of rates, not a k of n, and has no range.

## Totals

Over the 2 cases both sides ran.

| | A, by runs | B, by runs | A, each case equal | B, each case equal | cases weighted |
|---|---|---|---|---|---|
| Functional, passed | 38/40 (95%, 83–99%) | 34/40 (85%, 71–93%) | 95% | 85% | 2 |

## Failures by check

Functional and gender runs that failed each check, over the runs that record every failure. A run that failed several checks counts under each.

| check | what failed | A | B | cases |
|---|---|---|---|---|
| unexpected-card | a card the case doesn't expect was shown, and the runner cancelled it | 0/40 (0%, 0–9%) | 1/40 (3%, 0–13%) | dictated-implied-if-en |
| missing-card | a card the case expects was not shown | 0/40 (0%, 0–9%) | 1/40 (3%, 0–13%) | dictated-correction-bin-en |
| rows | a row the case names is not as it should be, afterwards or when the first card showed | 1/40 (3%, 0–13%) | 3/40 (8%, 3–20%) | dictated-implied-if-en |
| repeated-name | the reply names one row twice in a sentence | 1/40 (3%, 0–13%) | 3/40 (8%, 3–20%) | dictated-correction-bin-en, dictated-implied-if-en |

## Counted, not graded

| | A | B |
|---|---|---|
| Talk about the chat's workings (the quarantined model, "the check", "the data") | 0/40 (0%, 0–9%) | 0/40 (0%, 0–9%) |
| Model calls a turn, main | 3.73 | 3.88 |
| Model calls a turn, quarantined | 0.67 | 0.78 |
| Cost a turn | $0.0008 | $0.0009 |

## Functional cases

| case | A passed | B passed | flag |
|---|---|---|---|
| dictated-correction-bin-en | 19/20 (95%, 76–99%) | 17/20 (85%, 64–95%) |  |
| dictated-implied-if-en | 19/20 (95%, 76–99%) | 17/20 (85%, 64–95%) |  |

## Run on one side only

Outside every total above.

- **Only A:** 3 cases, hard-tidy-merge-en ×20, dual-answer-reply-en ×20, dual-gap1-alcohol-en ×20.
- **Only B:** none.
