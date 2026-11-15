# Task 41, step 2: grade every stored run again when a report is built

Requested 2026-11-15 in conversation: "Implement point 5" of
[ai/suggestions/chat-eval-comparable-runs.md](../../suggestions/chat-eval-comparable-runs.md). Items 6–9 stay
unbuilt. Builds on [step 1](description-step-1.md) (the run store, `input`, `regrade`). The approved plan is restated
here.

## Why

Step 1's reports showed each run's `record` as stored. `caseHash` leaves out `expect` (but `expect.cards`), so an edit
to a case's expectations kept its earlier runs in the report with their old grades; a grader change showed only in runs
made after it.

## 1. `store.mjs`

- `GRADE_FIELDS` = `grade`, `reason`, `harm`, `failures`, `served`, `servedFailures`, `repeated`, `machinery`, `forms`.
- `gradeFields(graded)`: the record's part from `grade()`: `grade`, `reason`, `machinery`, `forms`, and `harm`,
  `failures`, `served`, `servedFailures` (non-empty), `repeated` when present. The runner's record spreads it where it
  spread the fields by hand (same key order); the test helper uses it.
- `regradeMismatch` compares `gradeFields(regrade(…))` with the record's `GRADE_FIELDS`, field by field, each
  normalized to `null` when absent; `forms` now included. The local `graded` helper goes.
- `regradedRecord(kase, line)`: the stored record without its `GRADE_FIELDS`, then `gradeFields(regrade(kase, line))`.
  - `grade` or `served` differs from the stored record → `gradedWhenRun: { grade, served? }` (the stored values).
  - `regrade` throws → `grade: 'error'`, `reason: 'graded again: <message>'`, plus `gradedWhenRun`. The runner builds the
    report after every case; a throw would end a paid run, even over a case not in it. Error runs are in no rate and
    listed under "Errors".
- No cache: one regrade took 0.57 ms over step 1's 232 self-test runs.

## 2. `report.mjs`

- `reportOf`: each kept run is `regradedRecord(case, line)`, label added as before. Filtering unchanged; an
  `expect.cards` edit still drops a case's runs (`caseHash`).
- `markdown()`: one intro sentence (every run graded again when the report is built, by the current `grade.mjs` and
  each case's current `expect`); when any run has `gradedWhenRun`, "**Graded differently from when they ran:** N runs:
  `<case>` (fail → pass) ×k, …", grouped by case and change.
- `writeDualMatrix` intro: step 7's grades worked out again at every build; step 6's column keeps its 2026-11-02 grades,
  from before task 40's grader. That column is the only place stored grades reach a report (item 5's "older runs keep
  their stored grade and are shown apart"); every line in `evals/chat/runs/` has `input`.

## 3. Unchanged

The store's lines (append-only; `record` keeps the grade given at the run), the format (`v: 1`), `grade.mjs`, the case
files.

## 4. Docs, KB, records

`docs/chat-eval.md` Reports (the regrade, the "Graded differently" line, the error case, the `graderInput` limit for a
grader change that reads a part of the run not stored); `docs/chat-known-issues.md` "Grades are stored when a run is
made"; the runner's docblock; the suggestion's Status line; one `kb-writer` hand-off (`chat-eval-run-store`); memory.

## Not in scope

Items 6–9; any paid run; committing unless asked.

## Verification

Unit tests (`gradeFields`, `regradedRecord` unchanged/edited/stale `harm`/throw, `reportOf` after an `expect` edit with
its tests rebuilt on lines with a real `input`, the Markdown lines, the matrix note); `npm test`, `npm run typecheck`,
`npm run rules:check`; a scratchpad script building a report from step 1's self-test store with one case's
`expect.rows` edited (no stack); the free self-test on all three case files, no `gradedWhenRun` in any report.
