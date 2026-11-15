# Task 41, step 4 — implementation log (2026-11-15)

Spec: [description-step-4.md](description-step-4.md). No paid run; nothing deployed; nothing committed. The chat
function is untouched, so its code hash stays `f329efb2c05c7c2f` and a running stack needs no restart.

## What changed

- **`scripts/chat-eval/report.mjs`:**
  - `stemOf(model, effort, date, set = null, code = null)` appends `-<code>`;
  - a private `reportStem(report)` passes `report.version?.code`, used by `saveReport`, the Markdown's
    "`<stem>.json` holds them" and the dual matrix's "from `<stem>.json`";
  - `writeDualMatrix` writes `injection-dual-<date>-<code>.md`;
  - the header and `writeDualMatrix` comments now give the new names.
- **`scripts/chat-eval.mjs`:**
  - the printed `report:` path uses `version.code`;
  - the `--cases-file` and header comments give the new names;
  - the store file name is unchanged.
- **`scripts/chat-eval/report.test.ts`:**
  - `stemOf` with a code;
  - a new test: two codes on one day give four files, each `.json` with its own run;
  - the existing `saveReport` tests read `…-2026-11-15-c1.md`;
  - the `.json` named in the Markdown;
  - the matrix's name `injection-dual-2026-11-15-c1.md` and its "from" line.
- **Docs:**
  - `docs/chat-eval.md`:
    - the report name, now "per model, day and chat code";
    - a same-code caveat under "It shows the newest chat version only";
    - the matrix name;
    - "Run the older side first" became "Each side has its own report", where order no longer matters;
    - the intro links step 4.
  - `docs/chat-known-issues.md`: the "takes over the report" note.

## Decisions

- **The code hash, the owner's pick**, rather than the version key: it is what `scripts/chat-eval-commit.mjs` takes,
  so a file name leads to its commit. The cost: a version that changes only the fixture, the migrations or the
  settings keeps the name, and on the same day still overwrites. That is documented, not fixed.
- **After the date**, so a directory listing still sorts by day.
- **A report with no `version` keeps the old name** rather than throwing: only hand-built test reports lack one, and
  `writeDualMatrix` returns early without runs.
- **Step 6's lookup keeps the old format**: those files in `ai/tasks/36-ai-chat/eval/` are history and never
  renamed.

## Problems hit

- **The self-test was not run.** The local stack was found running with `CHAT_PROVIDER=anthropic` and a key in the
  edge runtime, started 10:48 UTC, with no `evals/` folder yet: the owner preparing the baseline. Switching it to the
  fake provider would have taken their key out, so it was left alone.
- **Checked instead:**
  - `node --check scripts/chat-eval.mjs`;
  - `stemOf` with `codeHash` on disk prints `eval-anthropic-claude-haiku-5-5-low-2026-11-15-f329efb2c05c7c2f.md`;
  - the unit tests above.

## Verification

- `npx jest scripts/chat-eval`: 128/128.
- `npm test`: 86 suites, 2,197 tests.
- `npm run typecheck`: 0 errors.
- `npm run rules:check`: 0 to fix.
- `npm run kb:check`: 0 errors (the same 2 line-budget warnings).

## KB entries

Edited directly as small fixes, no `kb-writer` hand-off:

- **`chat-eval-run-store`:**
  - the "before takes over the report" sentence became the step-4 naming;
  - the same-code gotcha;
  - step 4 added to `sources`;
  - `grep -q 'code = null' scripts/chat-eval/report.mjs` added to `verify:`.
- **`chat-eval-is-the-owners-paid-run`:** the archived set's name gains `-<code>`, and the matrix is `injection-dual-*`.
- **`chat-eval-hostile-results-need-reading`:** the matrix's name since step 4.
