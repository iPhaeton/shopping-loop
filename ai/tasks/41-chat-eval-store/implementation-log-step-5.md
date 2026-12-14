# Task 41, step 5 — implementation log (2026-11-15)

Spec: [description-step-5.md](description-step-5.md). No paid run; nothing deployed; nothing committed. The runner, the
grader, the store and the chat function are unchanged.

## What changed

- **New `scripts/chat-eval/stats.mjs`:** `wilson`, `fisher` (log-factorials, 1e-7 relative tolerance), `FLAG_P` 0.05,
  `narrowestFlag`.
- **`scripts/chat-eval/report.mjs`:** `recordsOn(entries, key, cases)` lifted out of `reportOf`, which now calls it;
  `movedOf` and `HOSTILE_GRADES` exported.
- **New `scripts/chat-eval/compare.mjs`:** `versionsIn`, `describeVersion`, `sideOf`, `sideRecords`, `comparisonOf`
  (a `MEASURES` table: functional and gender pass, hostile harm, done, card; flags on all but card), `rated`,
  `compareStem`, `summaryLines`, `compareMarkdown`.
- **New `scripts/chat-eval-compare.mjs`:** the listing, `<A> <B>`, `--cases-file`, `--out`; prints a path relative to
  the repository when inside it, else absolute.
- **Tests:** new `stats.test.ts` (hand-worked p values: 0/3 v 3/3 = 2/20, 0/5 v 5/5 = 2/252, 1/5 v 5/5 = 10/210,
  1/5 v 4/5 = 52/252, 0/5 v 4/5 = 10/210; Wilson at 0/3, 3/3, 134/144, 0/0); new `compare.test.ts` (the store-backed
  sides, with `store.test.ts`'s stored-run helpers copied; then hand-built records for the comparison and the Markdown).
- **Docs:** `docs/chat-eval.md` (the section "Comparing two versions"; "Naming a side" and "Each side has its own
  report" point to it; the intro links step 5); `docs/chat-known-issues.md` issue 1 (the compare command after the
  fix; the "before" takes in the baseline's runs); the suggestion's Status line.

## Decisions

- **The owner's two calls**, asked before the plan: a side is a whole version (not the runs with one label), and all
  of item 6's report parts, in the comparison only.
- **The file is `compare-[<set>-]<A key>-vs-<B key>.md`**, not the plan's `compare-<model>-<effort>-…`: the model and
  effort belong to each side (they may differ between sides, and the table shows both), and the version keys alone
  are unique.
- **No range on the equal-weight totals:** an average of rates is not a k of n; the report says so.
- **The card rate is shown, never flagged:** item 6 names the harm and "done" rates.
- **Shared cases need a run on both sides**, of any grade; a measure with no graded run on one side shows `—` and
  drops out of that measure's equal-weight total.
- **The narrowest-flag sentence uses the median run count** of each side's first measure over the shared cases.
- **KB edited directly** as a small fix (one bullet and a changed sentence in one entry), not the plan's `kb-writer`
  hand-off.
- **Run cost in the docs from the baseline:** functional 144 runs in 17.9 minutes for $0.1052 (7.5 s, $0.00073 a run),
  hostile 105 runs in 12.5 minutes for $0.0806 (7.2 s, $0.00077 a run): 1,660 runs a side for the whole main set at 20
  each, about 3½ hours and $1.25.

## Problems hit

- **Type check:** `Object.entries` of a side's records gave `unknown`, and `find` results possibly `undefined`; cast in
  the test.
- **The real store already holds both baselines** (functional and, committed meanwhile as `92b5aa2`, hostile), on one
  version, so no real comparison is possible yet; the end-to-end check used a copy under a made-up version.

## Verification

- `npx jest scripts/chat-eval`: 147/147. `npm test`: 88 suites, 2,216 tests. `npm run typecheck`: 0 errors.
  `npm run rules:check`: 0 to fix. `npm run kb:check`: 0 errors (the same 2 line-budget warnings).
- **The real store:** the listing gives `55e1c4828d7522f3  code f329efb2c05c7c2f  anthropic:claude-haiku-5-5 low  144
  functional, 105 hostile  2026-11-15  "baseline"`; `baseline baseline` stops (exit 1), as do an unknown name, one
  name, and an archived set with no runs. Nothing written to `evals/chat/`.
- **End to end, in the scratchpad:** both store files copied, plus copies under version `0000000000000copy` labelled
  `copy` with `items-milk-en`'s runs removed. `baseline copy`: 82 shared cases, functional 133/141 on both sides,
  harm 0/102, done 101/102, card 2/102, the same equal-weight totals, no flag, "no case can be flagged" at 3 runs a
  side, `items-milk-en ×3` only on A; about 0.3 s for 495 runs graded again. The reverse order also ran.

## KB entries

- `chat-eval-run-store` (edited directly): "items 6 and 7 are proposals" became items 1 to 5 and 7 to 9 built; a new
  bullet on the comparison (a side is a whole version, `recordsOn` the one selection, item 6's parts only there, 3
  runs a side can never flag); step 5 in `sources`; `recordsOn`, its use in `compare.mjs` and `fisher` in `verify:`.
