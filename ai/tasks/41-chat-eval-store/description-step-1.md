# Task 41, step 1: chat eval run store, chat version, grader input, tool calls

Requested 2026-11-14 in conversation: "Implement point 1-4" of
[ai/suggestions/chat-eval-comparable-runs.md](../../suggestions/chat-eval-comparable-runs.md). Lifts the earlier
"do not change anything in the eval framework yet" for items 1–4 only; items 5–9 are not built. The approved plan is
restated here.

## Owner's decisions

- Store and reports in `evals/chat/` at the repo root, outside any task folder.
- No git commit recorded with a run (the suggestion's item 2).
- **Reports show the newest chat version only** (asked this session; chosen over "latest runs per case"): only runs
  whose invocation has the newest invocation's version key and whose case is unchanged (`caseHash`); runs on that
  version add up across invocations and days. Cases with no such run are listed as not run.

## 1. Store (`scripts/chat-eval/store.mjs`)

- `<out>/runs/<stemOf(model, effort, date, set)>-<HHMMSS>.jsonl`, one file per invocation and model; `--out` defaults
  to `evals/chat` (reports in `<out>/`).
- Line 1 `kind: "invocation"`: `v: 1`, `startedAt`, `model`, `effort`, `reasoningEffort`, `fake`, `set`,
  `casesFile` (repo-relative), `label`, `flags`, `version`.
- Then one `kind: "run"` line per run, appended (`appendFileSync`) as soon as it is graded: `case`, `caseHash`,
  `record` (the report's record, unchanged), `input` (§3), `calls`, `answers` (§4).
- `readStore(dir)` → `{ invocation, line }[]`; a cut-off last line is skipped. Loaded once at start, kept in memory.
- No token anywhere in a line.
- `.easignore` gains `/evals`.

## 2. Version (computed once, after the restart check)

- `code`: 16-hex sha256 over sorted repo-relative path + NUL + content of every non-test `.ts` in
  `supabase/functions/chat` and `supabase/functions/_shared` (`chatFiles(root)`, shared with the restart check).
- `fixture`: hash of `PEOPLE` and `SEED`.
- `migrations`: applied versions from `supabase_migrations.schema_migrations`, and `migrationsHash`.
- `settings`: raw `CHAT_PROVIDER`, `CHAT_MODEL`, `CHAT_QUARANTINED_MODEL`, `CHAT_EFFORT`, `CHAT_MAX_CALLS_PER_TURN`,
  `CHAT_MAX_CONTEXT_TOKENS` (null = the function's default), and `settingsHash`. No key variable is read.
- `key` = code, fixture, migrationsHash, settingsHash. `label` (`--label <text>`) is not part of it.
- `caseHash(kase)`: canonical JSON (keys sorted) of `lang`, `context`, `turns`, `setup` with each step's `fake`
  dropped, `decide`, `expect.cards`. **`expect.cards` is the one part of `expect` in it**: it decides whether a card is
  confirmed or cancelled (`decisionFor`), so what the model reads next. The rest of `expect` and the fake scripts are
  out.

## 3. Grader input and regrade

- `input`: `turns` (`text`, `raw`, `errors`, `refused`, `dropped`, `done` as a boolean), `before`, `after`, `atCard`,
  `actions`, `statuses`, `cards`, `handles`, `fixture` (`Fixture#saved()`: users' ids and `ids`, no tokens).
- `Fixture.restore(saved)`; `knownNames(kase)` moves to `fixture.mjs`.
- `regrade(kase, line)` rebuilds `run` (`changes`/`diff` from the snapshots and labels) and calls `grade()`.
- The runner regrades every new line and compares `grade`, `reason`, `failures`, `served`, `servedFailures` with the
  record: a self-test deviation on the fake provider, a `STORE:` warning on a paid run.

## 4. Calls and the quarantined model's questions

- `modelCalls(entries)` in `transcript.mjs`: `[{ name, input }]` from Anthropic `tool_use`, the fake's `calls`, and
  OpenAI-compatible `tool_calls` (arguments parsed; the raw string kept if unparseable).
- Each turn keeps `calls` from the same transcript slice as `raw`; the run line's `calls` is one array per request.
- `answers`: the final conversation's `answers` (question, text, rows, row texts).
- Tool results are not stored. These fields are in the store only, not in the report JSON.

## 5. Reports

- `reportOf(entries, header, cases)` replaces `loadReport`. Records carry their invocation's `label` and short
  version ids.
- Markdown: a "Chat version" line replaces "Prompt version"; a "Not run on this version" line.
- `writeDualMatrix` takes that report; step 6's report is looked up in `ai/tasks/36-ai-chat/eval` (`EARLIER_REPORTS`).
- `measured()` reads the store's records plus the report JSONs in `EARLIER_REPORTS`, not the new folder's reports.
- Nothing carried forward or imported from the old folder.
- Known gap until item 5: an edit to `expect` keeps a case's runs in the view with their stored grades.

## Not in scope

Items 5–9; importing old reports; compressing the store; any paid run; committing unless asked.

## Verification

Unit tests for `modelCalls`, `caseHash`, `codeHash`, store round trip, `reportOf`, `regrade`, `Fixture.saved/restore`,
report Markdown; `npm test`, `npm run typecheck`, `npm run rules:check`; the free self-test on all three case files
(every run regrades to its record), a second main-set run into the same `--out` (runs add up); `--estimate --models
anthropic:claude-haiku-5-5` still measured from the old folder.
