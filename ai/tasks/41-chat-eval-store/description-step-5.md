# Task 41, step 5: a report comparing two chat versions

Requested 2026-11-15 in conversation: "Implement point 7" of
[ai/suggestions/chat-eval-comparable-runs.md](../../suggestions/chat-eval-comparable-runs.md), the comparison
report. Builds on [step 1](description-step-1.md) (the run store), [step 2](description-step-2.md) (every run graded
again), [step 3](description-step-3.md) (measuring an older chat) and [step 4](description-step-4.md) (a report per
code hash).

## The owner's calls (2026-11-15, asked before planning)

- **A side is one chat version with every run on it**, whatever its labels, as `reportOf` adds runs up; named on the
  command line by a label, a version key or a code hash. Rejected: a side as the runs carrying one label.
- **All of item 6's report parts, inside the comparison only:** a chance flag per case, totals with each case
  weighted equally, and a 95% range on every rate. Rejected: no item 6; the flag and equal weights without ranges.
  Item 6's run advice (20 runs a side, both sides the same day) goes into the docs. The day's report is unchanged.

## The problem

Each version has its own report since step 4, and `docs/chat-eval.md` said to read the two together. Nothing put
both sides' runs of one case next to each other, counted only the cases both ran, or said whether a difference is
more than chance.

## The change

- **`scripts/chat-eval/stats.mjs`** (new): `wilson(k, n)`, the Wilson 95% range, `null` at n 0; `fisher(k1, n1, k2,
  n2)`, the two-sided p of Fisher's exact test (log-factorials; every table as likely as the observed one or less,
  1e-7 relative tolerance); `FLAG_P` 0.05; `narrowestFlag(n1, n2)`, the smallest gap in rate that can be flagged.
- **`scripts/chat-eval/report.mjs`:** `recordsOn(entries, key, cases)` lifted out of `reportOf` (runs on one version
  whose case hash matches the case now, graded again, labelled) and exported; `movedOf` and `HOSTILE_GRADES` exported.
  `reportOf`'s output is unchanged.
- **`scripts/chat-eval/compare.mjs`** (new):
  - `versionsIn(entries, cases, set)`: the store's versions for one case file, newest first, with code, models,
    efforts, labels, runs by kind and days.
  - `sideOf(versions, name)`: the one version a label, key or code names; an `Error` on no match, several matches
    (listed) or a version with runs of more than one model or effort.
  - `sideRecords(entries, version, cases)`: a side's records (`recordsOn`) and the count of runs left out because
    their case changed since or left the file.
  - `comparisonOf(a, b, cases)`: shared cases (a run on both sides) and each side's own; totals over shared cases,
    by runs with a range and with each case weighted equally (cases graded on both sides; no range, an average of
    rates); per case pass, or harm, card and done, with ranges and a flag on pass, harm and done.
  - `compareMarkdown(comparison)`: both versions and what differs (code, test rows, migrations, settings, prompt,
    model, effort), labels, days and a note when they differ, the commit finder per code; a legend (Wilson, Fisher
    two-sided at 0.05, flags expected by chance, the narrowest flaggable gap at the usual run counts); totals,
    failures by check, ungraded counts (talk about the workings, names twice in hostile replies, model calls a turn,
    cost a turn), "graded differently from when they ran" per side, functional cases, hostile cases (harm and done
    side by side), the cases one side ran, errors.
- **`scripts/chat-eval-compare.mjs`** (new): no sides lists the versions; `<A> <B>` writes
  `<out>/compare-[<set>-]<A key>-vs-<B key>.md` and prints its totals; `--cases-file`, `--out` as the runner's. Stops
  (exit 1) on `sideOf`'s errors or the same version twice. Reads only the store, the cases and the grader: no stack,
  no model.

## Docs

- `docs/chat-eval.md`: a section "Comparing two versions" (the command, what a side holds, what the report shows,
  reading a flag and a range, 20 runs a side and the same day); "Each side has its own report" and "Naming a side"
  point to it; the intro links this step.
- `docs/chat-known-issues.md`: issue 1's "Measure before fixing" gains the comparison command.
- The suggestion's Status line; KB `chat-eval-run-store`.

## Verification

- `stats.test.ts`: Fisher and Wilson on values worked by hand; the narrowest flag at 3 and 5 runs a side.
- `compare.test.ts`: naming a side and its errors; shared and one-side cases; a changed case's runs left out; totals
  by runs against equal weights; flags at 0/5 against 5/5 and none at 0/3 against 3/3; hostile harm and done; failures
  by check per side; the Markdown's parts.
- `report.test.ts` and `store.test.ts` unchanged. `npm test`, `npm run typecheck`, `npm run rules:check`,
  `npm run kb:check`.
- On the real store: the listing, and the same version twice refused; in the scratchpad, the baseline against a copy
  under another version with one case removed.
