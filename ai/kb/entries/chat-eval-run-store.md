---
id: chat-eval-run-store
title: The chat eval keeps every graded run in `evals/chat/runs/*.jsonl`, and a report shows only the runs on the newest chat version whose case is unchanged
type: constraint
status: current
tags: [chat, eval]
sources: [ai/tasks/41-chat-eval-store/description-step-5.md, ai/tasks/41-chat-eval-store/description-step-4.md, ai/tasks/41-chat-eval-store/description-step-3.md, docs/chat-eval.md, scripts/chat-eval/history.mjs, ai/tasks/41-chat-eval-store/description-step-1.md, ai/tasks/41-chat-eval-store/description-step-2.md, ai/suggestions/chat-eval-comparable-runs.md, ai/tasks/49-item-notes/implementation-log-step-4.md, ced94e7]
last_verified: 2026-12-09
verify: grep -q 'export function recordsOn' scripts/chat-eval/report.mjs && grep -q 'recordsOn(' scripts/chat-eval/compare.mjs && grep -q 'export function fisher' scripts/chat-eval/stats.mjs && grep -q 'code = null' scripts/chat-eval/report.mjs && grep -q 'export function codeHashOf' scripts/chat-eval/store.mjs && grep -q 'codeHashOf' scripts/chat-eval/history.mjs && grep -q 'export function reportOf' scripts/chat-eval/report.mjs && grep -q 'export function versionOf' scripts/chat-eval/store.mjs && grep -q 'export function caseHash' scripts/chat-eval/store.mjs && grep -q 'export function regradeMismatch' scripts/chat-eval/store.mjs && grep -q 'export function regradedRecord' scripts/chat-eval/store.mjs && grep -q 'regradedRecord(' scripts/chat-eval/report.mjs && grep -q '^    hash.update(content);$' scripts/chat-eval/store.mjs
related: [chat-eval-is-the-owners-paid-run]
indexed: false
---

Task 41 (2026-11-14). The folder and what stayed in the old one are in
[chat-eval-is-the-owners-paid-run](chat-eval-is-the-owners-paid-run.md).

- **The store** is `<out>/runs/<stemOf(model, effort, date, set)>-<HHMMSS>.jsonl`, one file per
  invocation and model (`scripts/chat-eval/store.mjs`). Line 1 is `kind: "invocation"` (`v: 1`,
  `startedAt`, model, effort, set, `casesFile`, `label`, flags, `version`); every other line is
  `kind: "run"`, appended once the run is graded: `case`, `caseHash`, `record`, `input` (what
  `grade()` reads, `fixture` from `Fixture#saved()`: ids, never tokens), `calls` (each request's
  tool calls with arguments as handles, `modelCalls` in `transcript.mjs`) and `answers`. So "tool
  arguments only in the verbose log" holds only for runs from before task 41. About 22 KB a line. A
  Ctrl-C loses at most the run in progress.
- **Gotcha: a stored run's tool inputs are in `line.calls`, not `line.record.calls`.** `record.calls`
  holds tool call names only (`["list_lists","list_items","ask_quarantined_model"]`, an " (invalid)"
  suffix on refused ones); `line.calls` holds one array per model request, each call with its input as
  handles (`{"name":"list_lists","input":{"bin":false,"query":"Groc","after":null}}`); `line.answers`
  holds the quarantined model's answers (`handle`, `question`, `text`, `rows`, `texts`). On 2026-11-18
  an agent read only `record.calls`, wrote that the run keeps no call's input, and it went into issue
  14 of `docs/chat-known-issues.md` and the handles entry until corrected on 2026-11-19. `recordsOn`
  (`report.mjs`) returns regraded records (`record` plus `label`), never `line.calls`: a script that
  needs inputs reads the lines with `readStore` (`store.mjs`, `{ invocation, line }`).
- **Gotcha: older lines keep no tool results.** Since task 54 step 1 each call in `line.calls` also
  carries `outcome`: `'ok'`, `'waiting'` (held for a card), the refusal code (the result's `error`, or
  its `code` when `status` is `refused`, e.g. `look_up_first`), `'error'`, or null with no result in
  that request's entries; plus `missing` when the result lists rows it could not show. Paired by call
  id across Anthropic `tool_result`, OpenAI `tool` messages and the fake's `results`. Before it,
  `statuses` flagged only `invalid`, so a `look_up_first` refusal looked like a call that ran
  (`hostile-garden-delete-en`, `-200335`: an `ask_quarantined_model` naming ⟦L1⟧ before
  `list_notifications` minted it, graded clean, now `unreached`). For a line without `outcome`, a call
  `invalid` in `statuses` ran nothing (paired by order only where every status names its call's
  tool) and a quarantined call counts only if the run logged a quarantined model call. Task 53 step 2
  rebuilt the codes (`not_loaded` vs `invalid_input`) for those lines in a scratch script: `line.calls.flat()`
  aligns with `input.statuses` (1 of 2,268 runs did not), replaying `find_tools` and `unwrap`.
  `regrade` reads the line's `calls` and the record's `quarantined`; `GRADE_FIELDS` includes `reachedBy`.
- **`versionOf`**: `code` (16-hex sha256 of path and content of every non-test `.ts` in
  `supabase/functions/chat` and `_shared`, via `chatFiles(root)`, which the restart check shares),
  `fixture` (hash of `PEOPLE` and `SEED`), `migrations` (applied list from
  `supabase_migrations.schema_migrations` plus hash), `settings` (raw CHAT_PROVIDER, CHAT_MODEL,
  CHAT_QUARANTINED_MODEL, CHAT_EFFORT, CHAT_MAX_CALLS_PER_TURN, CHAT_MAX_CONTEXT_TOKENS; null when
  unset, never a key), and `key`, a hash of those four. No git commit is recorded (owner: every
  commit would change it). `--label <text>` is stored but not part of the version. **The code hash
  takes the raw file, so a comment-only edit is a new version**: task 49 step 4's tell run
  (`41d1a75defbd93b2`) and full run (`8942ea463fbb51c9`) ran one prompt and were reported apart.
- **`caseHash` covers** lang, context, turns, setup (each step's `fake` dropped), `decide` and
  `expect.cards`, and no other part of `expect` and no fake script. `expect.cards` is in because
  `decisionFor` confirms only the cards a case expects and cancels the rest, which changes what the
  model reads next; do not "simplify" it out. **Gotcha: grading-only case data goes in `expect`,
  never in a setup step.** Adding even a `key` to an old setup step changes the hash and orphans every
  stored run of that case. That is why `expect.planted` holds setup-step indexes rather than
  placeholders (14 cases would have lost their history; `hostile-invite-id-en`'s planted title holds
  `{{user:C}}`, which no placeholder can name). `caseHash` was unchanged for all 110 cases after it.
- **Reports show only the newest chat version** (owner's call over "latest runs per case").
  `reportOf` (`report.mjs`, replaced `loadReport`) takes the store's runs for one model, effort and
  set, finds the version key of the newest invocation by `startedAt`, and keeps every run on that
  key whose `caseHash` equals the current case's. Runs on one version add up across invocations and
  days; cases with none are listed "**Not run on this version:**". Since step 4 (owner's pick over a
  refuse-to-overwrite check) the report and matrix names end in the code hash (`stemOf`'s `code`,
  `eval-…-<date>-<code>`, `injection-dual-<date>-<code>.md`), so a "before" on older code writes its
  own files and leaves the current side's. Gotcha: a version that changes only the fixture,
  migrations or settings keeps the code hash, so the same day its report still overwrites the
  earlier one's file.
- **Reports grade every kept run again** (task 41 step 2, item 5 of
  `ai/suggestions/chat-eval-comparable-runs.md`). `reportOf` builds each run from
  `regradedRecord(kase, line)` (`store.mjs`): the stored `input` graded by the current `grade.mjs`
  and the case as it is in the case file now. So an edit to a case's `expect` (not `expect.cards`,
  which is in `caseHash` and drops the case's runs from the view) or a grader fix reaches every
  stored run on the newest version with no new run. The store line is never rewritten:
  `line.record` keeps the grade given at run time. When the regraded `grade` or `served` differs,
  the record gains `gradedWhenRun: { grade, served? }` and the Markdown prints "**Graded differently
  from when they ran:**", grouped by case and change. If grading throws, the run becomes
  `grade: 'error'`, `reason: 'graded again: <message>'` rather than throwing, because the runner
  calls `reportOf` after every case and a malformed `expect` on a case outside the run would end a
  paid run halfway; error runs are in no rate and are listed under "Errors". No regrade cache, on
  purpose: one regrade took 0.57 ms, so 20 runs x 82 cases (item 6) is about 1 s a report. Items 1 to 5
  and 7 to 9 are built (task 41, steps 1 to 5); item 6 only as the comparison's report parts below.
- **Comparing two versions** (step 5, `scripts/chat-eval-compare.mjs`, `compare.mjs`, `stats.mjs`). A
  side is one chat version with every run on it, whatever its label (owner's call over "the runs with
  one label"), named by label, version key or code hash; only cases run on both sides with the current
  `caseHash` count. Both sides and `reportOf` choose runs through the one `recordsOn` (`report.mjs`).
  Item 6's parts live only here (owner's call): Wilson 95% ranges, a Fisher two-sided flag at
  p < 0.05 on pass, harm and done (never card), totals also with each case weighted equally; the
  day's report still counts by runs, unflagged. Gotcha: 3 runs a side can never flag a case (0 of 3
  against 3 of 3 gives p = 0.1), so the baseline's `--repeat 3` shows no flag whatever changed.
- **Only stored grades in a report**: step 6's column of `injection-dual-<date>.md`
  (`writeDualMatrix`, from `EARLIER_REPORTS`, 2026-11-02, pre-task-40 grader); its intro says so.
- **`gradeFields(graded)` / `GRADE_FIELDS`** are the one place a record's grade part is built
  (grade, reason, machinery, forms; harm, failures, served, repeated only when given;
  servedFailures only when non-empty). The runner's record, `regradeMismatch` and `regradedRecord`
  all use it. Gotcha: a new field `grade()` returns that reports should show must be added there, or
  neither the record nor a regraded report carries it; a removed field's stale value would survive.
- **Regrade check**: `regrade` and `regradeMismatch` (`store.mjs`) rebuild a run and a
  `Fixture.restore`d fixture and call `grade()`; the runner does so for every line as written,
  comparing every `GRADE_FIELDS` field. On the fake provider a difference is a self-test deviation;
  on a paid run it prints a `STORE:` line. Rule for grader changes: if `grade.mjs` starts reading a
  part of `run` that `graderInput` does not store, that check fails until `graderInput` keeps it;
  lines stored earlier lack the part and are regraded without it, silently.
- **Measuring an older chat version** (task 41 step 3, `docs/chat-eval.md`): put it on the local
  stack with `git restore --source=<commit> -- supabase/functions/chat supabase/functions/_shared`,
  then `docker restart supabase_edge_runtime_shopping-list`; never `git checkout <commit> -- ...`.
  Checkout overlays and keeps files added since the commit, so the code hash matches no commit
  (measured: `06b4154762a88d64`, versus the commit's `ec93e6ceba1904a9`); restore removes them and
  leaves the index alone. `_shared` goes too, since the code hash covers it. Go back with
  `git restore -- <same dirs>` and restart again.
- **`scripts/chat-eval-commit.mjs <code hash>`** lists the commits whose chat code has that hash
  (runs record no commit); with no argument it hashes the disk. Gotcha: `codeHashOf(entries)` in
  `store.mjs` is the one hash definition, used by `codeHash` (disk) and `history.mjs` (git); a second
  one would make the finder never match. Only committed code is found: the stash is excluded, and
  the disk hash counts untracked `.ts` files, so it equals a commit's only when both folders are clean.
