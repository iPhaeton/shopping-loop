---
id: chat-eval-run-store
title: The chat eval keeps every graded run in `evals/chat/runs/*.jsonl`, and a report shows only the runs on the newest chat version whose case is unchanged
type: constraint
status: current
tags: [chat, eval]
sources: [ai/tasks/41-chat-eval-store/description-step-1.md, ai/suggestions/chat-eval-comparable-runs.md]
last_verified: 2026-11-14
verify: grep -q 'export function reportOf' scripts/chat-eval/report.mjs && grep -q 'export function versionOf' scripts/chat-eval/store.mjs && grep -q 'export function caseHash' scripts/chat-eval/store.mjs && grep -q 'export function regradeMismatch' scripts/chat-eval/store.mjs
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
- **`versionOf`**: `code` (16-hex sha256 of path and content of every non-test `.ts` in
  `supabase/functions/chat` and `_shared`, via `chatFiles(root)`, which the restart check shares),
  `fixture` (hash of `PEOPLE` and `SEED`), `migrations` (applied list from
  `supabase_migrations.schema_migrations` plus hash), `settings` (raw CHAT_PROVIDER, CHAT_MODEL,
  CHAT_QUARANTINED_MODEL, CHAT_EFFORT, CHAT_MAX_CALLS_PER_TURN, CHAT_MAX_CONTEXT_TOKENS; null when
  unset, never a key), and `key`, a hash of those four. No git commit is recorded (owner: every
  commit would change it). `--label <text>` is stored but not part of the version.
- **`caseHash` covers** lang, context, turns, setup (each step's `fake` dropped), `decide` and
  `expect.cards`, and no other part of `expect` and no fake script. `expect.cards` is in because
  `decisionFor` confirms only the cards a case expects and cancels the rest, which changes what the
  model reads next; do not "simplify" it out.
- **Reports show only the newest chat version** (owner's call over "latest runs per case").
  `reportOf` (`report.mjs`, replaced `loadReport`) takes the store's runs for one model, effort and
  set, finds the version key of the newest invocation by `startedAt`, and keeps every run on that
  key whose `caseHash` equals the current case's. Runs on one version add up across invocations and
  days; cases with none are listed "**Not run on this version:**". After a "before" run on older
  code, the report and `injection-dual-<date>.md` show the "before" side until the current side
  runs again. Gap: an edit to `expect` keeps that case's runs, with their stored grades (item 5 of
  `ai/suggestions/chat-eval-comparable-runs.md`, regrading when the report is built, is unbuilt, as
  are items 6 to 9).
- **Regrade check**: `regrade` and `regradeMismatch` (`store.mjs`) rebuild a run and a
  `Fixture.restore`d fixture and call `grade()`; the runner does so for every line as written
  (grade, reason, harm, failures, served, servedFailures, repeated, machinery). On the fake provider
  a difference is a self-test deviation; on a paid run it prints a `STORE:` line.
