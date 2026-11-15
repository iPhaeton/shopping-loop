# Task 41, step 1 — implementation log (2026-11-14)

Spec: [description-step-1.md](description-step-1.md). No paid run; nothing deployed; nothing committed.

## What changed

- **`scripts/chat-eval/store.mjs`** (new):
  - helpers: `shortHash`, `canonical` (sorted-key JSON), `chatFiles`, `codeHash`, `fixtureHash`, `caseHash`, `versionOf`;
  - writing and reading: `startStore` (header, `flag: 'wx'`), `appendRun` (returns the line as parsed back), `readStore` (skips unparseable lines);
  - grading again: `graderInput`, `regrade`, `regradeMismatch`.
- **`scripts/chat-eval.mjs`:**
  - `--label`; `--out` default `evals/chat`; `EARLIER_REPORTS`; the store read once at start;
  - the restart check uses `chatFiles`; `measured()` reads the store's records plus `EARLIER_REPORTS`;
  - `turn.calls` (`modelCalls`); the version once per invocation (migrations via `sql`, settings via `runtimeEnv`);
  - per model: an invocation header and a store file. Per run: an appended line, then `regradeMismatch` (a deviation on fake, a `STORE:` line on paid). Per case: `reportOf` then `saveReport`;
  - the matrix from `reportOf` with `EARLIER_REPORTS`; `knownNames` moved out.
- **`scripts/chat-eval/report.mjs`:**
  - `loadReport` was removed and replaced by `reportOf`, which takes the newest invocation's `version.key` and the runs with the current `caseHash`. Records get `label`; the report gets `version` without the migrations list, plus `migrationCount`;
  - Markdown: a "Chat version" line, `Labels:` and "**Not run on this version:**". The old prompt-version lines remain only for a report with no `version`;
  - `writeDualMatrix(…, earlier = dir)` reads step 6 from `earlier`.
- **`scripts/chat-eval/transcript.mjs`:** `modelCalls` (Anthropic `tool_use`, fake `calls`, OpenAI `tool_calls`, with unparseable arguments kept as a string).
- **`scripts/chat-eval/fixture.mjs`:** `saved()` (users' ids and `ids`), `static restore`, and `knownNames` exported.
- **`.easignore`:** `/evals`.
- **Docs:**
  - `docs/chat-eval.md`: the task 41 link, the estimate's sources, the version paragraph, `--label`, the Reports section rewritten, Ctrl-C, the self-test's regrade check;
  - `docs/chat-known-issues.md`: issue 6 (the arguments are now in the store), "Limits of the eval" rewritten;
  - the suggestion's Status line.

## Decisions

- **The report shows the newest version only** (owner, asked in the plan). Runs on one version add up across invocations.
- **One store file per invocation and model,** not per invocation. The header then holds the model, and paid runs are Haiku alone, so it is the same thing in practice.
- **`caseHash` includes `expect.cards`**, the one part of `expect` it covers: `decisionFor` confirms only expected cards, so the cards change what the model reads next. The fake scripts and a setup step's `fake` are left out.
- **What is left out of the stored run:**
  - the conversation in each `done` (`grade()` reads only whether it exists), and the tool results;
  - `changes`/`diff`, which are rebuilt from the snapshots and `labels()`.
- **`regradeMismatch` compares the fields a record takes from its grade** (grade, reason, harm, failures, served, servedFailures, repeated, machinery), each normalized to `null` where the record omits it.
- **Store and old reports aren't mixed.** `measured()` doesn't read the new folder's report JSONs, because they repeat the store's runs. Nothing is imported from the old folder.

## Problems hit

- **The earlier note was wrong.** The previous session's note said `.easignore` doesn't exclude `ai/`. It does (`/ai` under "Not part of the app build"), so `/evals` had to be added, or every EAS build would upload the store.
- **Type check:** `reportOf`'s two return shapes inferred a union without `version`, so I added a JSDoc `@returns`, as in task 40.
- **The token grep matched once per header,** on the setting's name `CHAT_MAX_CONTEXT_TOKENS`. There was no JWT-like string (`eyJ…`) and no `token`, `secret` or `refresh` value.

## Verification

- **Tests:**
  - `npx jest scripts/chat-eval`: 116/116 (was 92). The new tests are store.test.ts (18), modelCalls (2), fixture saved/restore and knownNames (2), and report version lines and the step 6 folder (2). The loadReport carry-forward test was removed;
  - `npm test`: 85 suites, 2,185 tests;
  - `npm run typecheck`: 0 errors;
  - `npm run rules:check`: 0 to fix.
- **Free self-test.** The stack was started with `CHAT_PROVIDER=fake` and no key (`printenv` exit 1 in the shell and the runtime).
  - `--out <scratchpad> --label selftest`: SELF-TEST OK, 47/47 functional, every run graded again identically.
  - `archive/gender.json`: OK, gender 11/22 as designed. `archive/other-languages.json`: OK, 30/30.
  - A second main run with `--label second` into the same `--out`: the report shows 94/94 and `Labels: selftest, second`. Runs add up.
- **The store:**
  - 116 + 22 + 44 run lines;
  - mean 21,941 bytes a line, max 34,730 (main: 2.5 MB);
  - the header holds 26 migrations and the settings with null for unset;
  - `dual-answer-reply-en #1`'s line has its `list_lists` → `list_items` → `ask_quarantined_model` calls with arguments, and the answer's question and text.
- **The report's top:** chat version, settings, prompt `949937966c1208a0`, labels.
- **The estimate:** `--estimate --models anthropic:claude-haiku-5-5` still said "measured on prompt 94993796", and no `evals/` folder was created.
- **Cleanup:** the name-length checks are back (`pg_constraint` count 3), and `npx supabase stop` returned the stack to stopped, as found.

## KB entries

One `kb-writer` hand-off (7 facts):

- `chat-eval-is-the-owners-paid-run` (updated): the `evals/chat/` default, `EARLIER_REPORTS` and its two readers,
  nothing imported; the stale `loadReport` passage replaced. The rest went to a new entry, since this one would have
  passed its 120-line budget.
- `chat-eval-run-store` (new, `indexed: false`, linked from the main entry): the store's layout and lines, `versionOf`
  and no git commit, the `caseHash` `expect.cards` gotcha, `reportOf`'s newest-version view and the `expect`-edit gap,
  the regrade check.
- `chat-eval-hostile-results-need-reading` (updated): its reference to the per-model report merge and the removed
  `writeBaseline` reworded.
- `easignore-replaces-git-ignores` (updated): `/evals` added to the extra non-app rules, with a `verify:` line.

`npm run kb:check`: 0 errors (2 line-budget warnings on untouched entries).
