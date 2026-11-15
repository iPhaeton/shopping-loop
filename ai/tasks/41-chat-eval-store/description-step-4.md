# Task 41, step 4: the code hash in the reports' file names

Requested 2026-11-15 in conversation. The owner asked how to make a baseline. The answer said that a run on changed
chat code later the same day overwrites the day's report, and offered two fixes: the code hash in the report's file
name, or a runner that refuses to overwrite a report on another version. The owner chose: "put the code hash in the
report's file name". Builds on [step 1](description-step-1.md) (the run store, `reportOf` showing the newest version
only) and [step 3](description-step-3.md) (measuring an older chat).

## The problem

`stemOf` (`scripts/chat-eval/report.mjs`) named a report `eval-<model>-<effort>-[<set>-]<date>`, and the runner calls
`saveReport` after every case with `reportOf`'s view of the store: the newest version only. A run on other code the
same day therefore rewrote the day's `.md` and `.json` with the new version's runs alone, and
`injection-dual-<date>.md` likewise when the run held hostile cases. The runs stayed in the store, but nothing
rebuilds a report for an older version. Step 3's docs worked around it: run the older side first, copy the day's
report aside.

## The change

- `stemOf(model, effort, date, set = null, code = null)` appends `-<code>` after the date when given:
  `eval-anthropic-claude-haiku-5-5-low-2026-11-15-f329efb2c05c7c2f`. The code is `version.code`, the 16-hex code hash
  that `scripts/chat-eval-commit.mjs` takes, so a report's file name leads to its commit.
- `saveReport`, the Markdown's "`<stem>.json` holds them", and the dual matrix's "from `<stem>.json`" use the
  report's own `version.code` (a private `reportStem(report)`).
- `writeDualMatrix` writes `injection-dual-<date>-<code>.md`.
- The runner's printed `report:` path uses the invocation's `version.code`, which its first stored run makes the
  newest.
- Unchanged:
  - the store's file names (`runs/eval-…-<date>-<HHMMSS>.jsonl`; the version is in their first line);
  - the old-format lookup of step 6's report in `ai/tasks/36-ai-chat/eval/` (`STEP_6_DATE`);
  - `measured()`, which reads only that folder;
  - every report already written. No report exists in `evals/chat/` yet.
- A report with no `version` keeps the name without a code (only hand-built test reports).

## What it does not cover

The code hash is one of the version's four parts. A new version that changes only the test rows (`fixtureHash`), the
applied migrations or the stack's chat settings keeps the code hash, and on the same day its report still takes the
earlier one's file. The owner named the code hash; the docs say to copy the report aside before such a run.

## Docs

- `docs/chat-eval.md`:
  - the report and matrix names, and the same-code caveat under "It shows the newest chat version only";
  - "Measuring an older version of the chat": "Run the older side first" becomes "Each side has its own report",
    with the order no longer mattering;
  - the intro links this step.
- `docs/chat-known-issues.md`: the "takes over the report" note.
- KB entries that name the files: `chat-eval-run-store`, `chat-eval-is-the-owners-paid-run`,
  `chat-eval-hostile-results-need-reading`.

## Verification

- `report.test.ts`:
  - `stemOf` with a code;
  - two reports on two codes the same day both kept, each with its own runs;
  - the saved names and the `.json` named in the Markdown;
  - the matrix's file name and its "from" line.
- `npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check`.
- The free self-test on a few cases with `--out` in the scratchpad: the report's name carries the code hash that
  `node scripts/chat-eval-commit.mjs` prints.
