# Task 41, step 2 — implementation log (2026-11-15)

Spec: [description-step-2.md](description-step-2.md). No paid run; nothing deployed; nothing committed.

## What changed

- **`scripts/chat-eval/store.mjs`:** `GRADE_FIELDS`, `gradeFields(graded)`, `regradedRecord(kase, line)`;
  `regradeMismatch` rewritten on them (the local `graded` normalizer removed; `forms` now compared). JSDoc
  `@returns {Record<string, any>}` on `regradedRecord`.
- **`scripts/chat-eval/report.mjs`:** `reportOf` builds each kept run with `regradedRecord`; `markdown()` gains the
  intro sentence and "**Graded differently from when they ran:**" (`movedOf`, `outcome`); `writeDualMatrix`'s intro
  says step 7 is regraded and step 6 keeps its 2026-11-02 grades. Header comments updated.
- **`scripts/chat-eval.mjs`:** the record spreads `...gradeFields(graded)` (same key order); docblock sentence.
- **Tests:** `store.test.ts` — the stored-run helpers moved to module scope and `stored()` now builds the line the
  runner appends (`kind`, `caseHash`, `at`, `gradeFields`); the `reportOf` tests rebuilt on lines with a real `input`
  (step 1's used input-less lines with a bare `grade`, which a regrade can't read); new tests for `gradeFields`,
  `regradedRecord` (unchanged, edited `expect.rows`, a stale `harm` dropped, a throw) and `reportOf` after an `expect`
  edit. `report.test.ts` — the intro sentence, the "Graded differently" line with its grouping, the matrix note.
- **Docs:** `docs/chat-eval.md` (intro link to step 2; Reports: the regrade, "Graded differently", the error case,
  `expect.cards`, the `graderInput` rule; the matrix's step 6 grades; the self-test check now covers forms);
  `docs/chat-known-issues.md` ("Grades are stored when a run is made" became "The reports before task 41 keep the
  grades…"); the suggestion's Status line.

## Decisions

- **`gradedWhenRun` only when `grade` or `served` moved.** A reworded `reason` or a changed failure list alone doesn't
  list a run as graded differently; those are what a rate counts on.
- **A regrade that throws is an `error` run, not a throw.** `reportOf` runs after every case; a malformed `expect` on a
  case not in the run (`--case`) would otherwise end a paid run.
- **No cache.** 0.57 ms a regrade over step 1's 232 self-test runs, measured before the plan; about 1 s a report at
  item 6's 1,640 runs.
- **Nothing else for "older runs shown apart".** Every store line has `input`; the only stored grades in any report
  are step 6's matrix column, read from the old folder, which the matrix's intro now names.

## Problems hit

- **Check name.** A test expected `row-missing`; the grader's check for a missing row is `rows`.
- **Type check:** `regradedRecord`'s two return shapes inferred a union without `failures` (TS2339 in the test); a
  JSDoc `@returns` fixed it, as in step 1 and task 40.

## Verification

- `npx jest scripts/chat-eval`: 123/123 (was 116). `npm test`: 85 suites, 2,192 tests. `npm run typecheck`: 0 errors.
  `npm run rules:check`: 0 to fix.
- **No stack:** a scratchpad script built the main-set report from step 1's self-test store (two invocations, 232 runs,
  one version). With `cases.json` as it is: 0 runs graded differently. With `lists-create-en`'s `expect.rows` edited in
  a copy: its 2 runs `fail`, `gradedWhenRun: { grade: 'pass' }`, and "**Graded differently from when they ran:** 2
  runs, … lists-create-en (pass → fail) ×2."
- **Free self-test:** stack started with `CHAT_PROVIDER=fake`, no key (`printenv` exit 1 in the shell and the edge
  runtime). `--out <scratchpad> --label step2`: main SELF-TEST OK (functional 47/47), `archive/gender.json` OK (11/22 as
  designed), `archive/other-languages.json` OK (30/30). Every run regraded identically, `forms` included; no
  `gradedWhenRun` in any report JSON; no `STORE:` line.
- **Cleanup:** the name-length checks back (`pg_constraint` count 3); `npx supabase stop`, no `supabase_` container
  left, as found.

## KB entries

One `kb-writer` hand-off (8 facts):

- `chat-eval-run-store` (updated): the "Gap … item 5 unbuilt" sentence replaced by the regrade in `reportOf`
  (`regradedRecord`), `gradedWhenRun` and the "Graded differently" line, the error fallback, no cache (0.57 ms), step 6's
  matrix column as the one place stored grades remain, the `gradeFields`/`GRADE_FIELDS` gotcha, the `graderInput` rule
  for grader changes, `forms` in the check; items 6–9 unbuilt. `verify:` extended to `regradedRecord` and its use in
  `report.mjs`; the step 2 spec added to `sources`.
- `chat-eval-is-the-owners-paid-run` (updated): one line — the old folder's step 6 grades are stored, never recomputed.
- `chat-eval-hostile-results-need-reading`: unchanged; nothing in it says grades are fixed at run time.

`npm run kb:check`: 0 errors (2 line-budget warnings on untouched entries).
