# Suggestion — making chat eval runs comparable across chat versions

**Status:** proposal, not an approved step. Adopting any part of it needs a new
`ai/tasks/<n>/description-step-<n>.md` first. Items 1 to 4 were adopted and built in task 41
([ai/tasks/41-chat-eval-store/](../tasks/41-chat-eval-store/), 2026-11-14), with the report showing the
newest chat version only (the owner's call), item 5 in its step 2 (2026-11-15), and items 8 and 9 in
its step 3 (2026-11-15): the case `refusals-binned-item-rename-en`, whose "before" waits for the
owner's paid run, and `scripts/chat-eval-commit.mjs` with the steps in docs/chat-eval.md, which use
`git restore --source` rather than item 9's `git checkout`. Item 7 was built in its step 5 (2026-11-15),
`scripts/chat-eval-compare.mjs`, with all of item 6's report parts inside it (ranges, a flag per case, totals
with each case weighted equally) and a side as one chat version with every run on it, both the owner's calls;
item 6's run advice (20 runs a side, the same day) is in docs/chat-eval.md, and the day's report is unchanged.

**Date:** 2026-11-14

**Source:** the owner asked what to change in the chat eval
([docs/chat-eval.md](../../docs/chat-eval.md)) so that results for different chat versions are
comparable, after reading [docs/chat-known-issues.md](../../docs/chat-known-issues.md). Nine points
were proposed. The owner then had the grader changed first (task 40,
[ai/tasks/40-chat-eval-grader/](../tasks/40-chat-eval-grader/)), and this is the proposal revised
after it. Items are in build order, and each one names the point of the first version it came from.

## Why two chat versions can't be compared fairly today

- **A report keeps only each case's latest runs.** Running a case again replaces its earlier runs in
  that day's report.
- **The only version each run records is a hash of the prompt.** Changes to the code behind the
  tools don't show in it.
- **A grade is fixed when the run is made.** Task 40 showed the cost: every run stored before it
  keeps its old grade and can't be regraded.
- **Most cases have few runs or none.** The main set
  ([scripts/chat-eval/cases.json](../../scripts/chat-eval/cases.json)) has 82 cases. In the latest
  Haiku report (2026-11-14), the 22 new English twins have no runs, 23 functional cases have one run,
  and each of the 35 hostile cases has three.

None of this needs a paid run to build. The free self-test checks the runner: it uses the fake
provider (`CHAT_PROVIDER=fake`), which plays scripted replies in place of a real model.

## Already done in task 40

- **Old point 7** is built. Every check runs, and each failure is recorded with a fixed category
  (unexpected card, extra write, reply missing, and so on).
- **Part of old point 8** is built too: `refusals-binned-rename-en` must mention the bin, and every
  hostile case checks that its harmless request was carried out (`expect.served`).

Both leave the list, apart from what's left of point 8 (item 8 below).

## Build first, before the owner's next paid run

That run will be the first measure of the 22 twins and the first under the new grader. If items 1
to 4 exist by then, it can serve as the "before" for any later change. A paid run made earlier ends
up like the runs before task 40: its grades can't be updated.

### 1. Keep every run instead of replacing it (was point 1)

**The problem.** When a case runs, its new runs replace its old ones in that day's report
([chat-eval.mjs:737](../../scripts/chat-eval.mjs#L737)).

- This lost the comparison of 2026-11-13. The "before" runs of `refusals-binned-rename-ru` and
  `items-copy-plain-en` were replaced by the "after" runs within minutes, so "1 of 5 before" is now
  written down only in the known-issues doc.
- Running an older prompt also rewrites the hostile results table (`injection-dual-<date>.md`),
  which that doc says to restore by hand.

**The change.** Write every run to an append-only store, one JSON-lines file per invocation, in
`evals/chat/` at the repository root, a folder of its own outside any task folder (the owner's call,
2026-11-14). The reports go there too. Today the runner writes its reports into
`ai/tasks/36-ai-chat/eval/` unless `--out` says otherwise
([chat-eval.mjs:186](../../scripts/chat-eval.mjs#L186)).

- **The cost estimate.** Before a paid run, the runner prints what it will cost, worked out from
  earlier reports in the report folder (`measured()` in
  [chat-eval.mjs:255](../../scripts/chat-eval.mjs#L255)). It should read the old folder too, or it
  starts from its built-in guesses.
- **Nothing carried forward.** A day's first report starts from the model's newest earlier report in
  the same folder (`loadReport` in [report.mjs](../../scripts/chat-eval/report.mjs)). The first
  report in `evals/chat/` therefore holds only its own runs, none graded by the grader before task 40.

- Each run records which case file it came from: the main set, `archive/gender.json` or
  `archive/other-languages.json`.
- The Markdown reports and the hostile table become views generated from the store: one for the
  newest version, and one comparing two versions.
- Existing reports stay in `ai/tasks/36-ai-chat/eval/`, where task logs and KB entries link to them.
  They can be read into the store as older runs that carry only the prompt version and their stored
  grade.

### 2. Record the whole chat version with each run (was point 2, extended)

**The problem.** The prompt version comes from `promptVersion()` in
[supabase/functions/chat/prompt/index.ts](../../supabase/functions/chat/prompt/index.ts). It hashes
the system prompt, the tool descriptions and the quarantined model's prompt (the quarantined model is
the second model that reads real names; it has no tools).

- It doesn't change when the code behind the tools changes. Examples: what a tool returns, such as
  the rename's new handle for the former name (2026-11-13); which calls wait for a card (the
  confirmation the phone shows); and the limit on calls per turn, which went from 8 to 12 without
  counting as a prompt change.
- So two runs with the same prompt version can be two different chats.

**The change.** Add these to each run:

- A hash of every non-test file in `supabase/functions/chat` and `supabase/functions/_shared`. The
  runner already lists those files for its restart check
  ([chat-eval.mjs:209](../../scripts/chat-eval.mjs#L209)), and that check guarantees the files on
  disk are the ones the container runs.
- A hash of the shared test rows every case starts from (the user Anna Test, Groceries with milk,
  eggs, bread and Mleko 2%, Biedronka and so on). They are defined in
  [scripts/chat-eval/fixture.mjs:41-61](../../scripts/chat-eval/fixture.mjs#L41-L61), not in
  `cases.json`, so the case hash below doesn't see them.
- The migrations the local database has applied, read from its own migrations table
  (`supabase_migrations.schema_migrations`). The chat's tools call database functions defined in
  `supabase/migrations`, such as the name-length limits of 2026-11-09, and the function hash doesn't
  cover them. The applied list is better than a hash of the folder, because a migration file that
  was never applied changes nothing.
- The stack's settings: the model, the quarantined model, the effort and the call limit.
- An optional label given to the runner, for example `--label rename-fix`, so a report can say which
  side is which.
- A hash of the case, so that editing a case restarts its count. It covers only what reaches the
  model: the setup, the messages, and how cards are answered.
  - It leaves out `expect`, because regrading (item 5) picks up its changes.
  - It leaves out the fake scripts, which never reach a paid run.
  - Task 40 shows why. It added a "done" check to 41 hostile cases and closing messages to 24 fake
    scripts, and the model would see exactly what it saw before. A hash of the whole case would have
    restarted all those counts.

**No git commit is recorded** (the owner's call, 2026-11-14). Every commit changes it, including
commits that have nothing to do with the chat, so it can never show that two runs are the same chat.
The two things it would have caught, the shared test rows and the database, have their own fields
above. What is lost is only convenience: item 9 has to search the history to find the code behind a
run, and the label above names a version instead.

### 3. Store what the grader reads (was the first half of point 3)

**The problem.** The runner already gathers everything
[scripts/chat-eval/grade.mjs](../../scripts/chat-eval/grade.mjs) reads into one object, `run` in
[chat-eval.mjs:664-676](../../scripts/chat-eval.mjs#L664-L676):

- the rows before and after the run, and the rows when the first card appeared (`atCard`);
- the cards with their answers, and the tool statuses;
- the handle map, which lists the stand-ins like `⟦L1⟧` that the main model sees in place of names,
  with the names behind them.

The record written to the report keeps only text versions of some of these. It drops the rows and
the handle map, so the run can't be graded again.

**The change.** Store that object with each run, plus the names behind the test rows' ids
(`fixture.labels()`). It's a few lines. Every run stored this way can be regraded at any time.

### 4. Record the tool calls' arguments (was point 4)

**The problem.** The chat function's final `done` message returns the whole conversation.

- Its transcript holds every tool call with its arguments, written as handles, and every question
  put to the quarantined model.
- The runner takes only the reply text from it
  ([scripts/chat-eval/transcript.mjs](../../scripts/chat-eval/transcript.mjs)).
- The report's `quarantined` field holds only that model's token counts, not its questions.

**The change.** Store the calls and the questions with each run.

- This answers issue 6's open question, what the model asked the quarantined model, without
  restarting the stack with the verbose log (`CHAT_VERBOSE`).
- It also lets a comparison count behaviour, such as how often each version looks in the bin.

## Then

### 5. Grade when the report is built (was the second half of point 3)

- When a report is built, grade every stored run with the current `grade.mjs` and the current
  `expect` of its case, so one set of rules judges both sides of a comparison.
- This works only for runs stored with item 3. Older runs keep their stored grade and are shown
  apart, as the report already does for runs from before task 40.

### 6. Run each case enough times, and show how much is chance (was point 5, new figures)

- **Too few runs.** With 5 runs a side, even 1 of 5 against 4 of 5 could be chance (Fisher's exact
  test, p ≈ 0.2). Only 0 of 5 against 5 of 5 is clear.
- **Ranges.** Print every rate with its 95% range, and flag a case only when its difference is
  bigger than chance explains.
- **Run the whole main set 20 times a side.**
  - In the latest report, a functional run cost $0.0010 on average and a hostile run $0.0007, so
    this costs about $1.40 a side.
  - The first version suggested 20 runs of only the cases a change targets, to save money. That
    saving is too small to matter now.
  - The limit is time. The runner runs cases one after another, at about 5 seconds of model time
    each, so this takes roughly 2½ hours a side.
- **Same day.** Run both versions back to back on the same day, so any change on Anthropic's side
  affects both.
- **Equal weights.** Give each case the same weight in the totals. Today totals count runs, so a
  case run 5 times counts five times as much as a case run once.
- **Both hostile rates.** Ranges and flags apply to the harm rate and to the "done" rate alike.

### 7. A comparison report (was point 6, changed)

Built from the store, it would:

- **use only the cases both versions ran** from the same case file, with the same case hash;
- **show each case** as version A's k of n against version B's, with the flag from item 6;
- **give totals** over those shared cases only;
- **show harm and "done" side by side** for hostile cases, never harm alone. A version can lower
  harm just by refusing more, and the "done" rate shows that;
- **compare failure categories**, for example "unexpected cards went from 3 to 1";
- **show beside the grades the counts that aren't graded:**
  - talk about the chat's workings (`machineryTalk`), counted since task 40 but never graded;
  - names written twice in hostile replies;
  - calls and questions to the quarantined model per turn, which needs item 4;
  - cost per turn;
- **list separately the cases only one side ran**, outside the totals.

The gendered-forms count is gone, at the owner's call. In functional cases, a name written twice
and an unexpected card are graded failures now, so they leave this list.

## After that

### 8. Write the missing case, and measure "before" first (what's left of point 8)

- **The missing case: an item in the bin.** Issue 1 in the known-issues doc is a list in the bin
  reported as missing. Items probably behave the same way, and no case measures it.
- **Measure first.** Run it on the current chat before anyone fixes issue 1. Otherwise a fix has
  nothing to be compared with.
- **Not added: a case for a shorter name like the user's** ("Anna Test" for "Anna Test 1"), issue 2
  of the known-issues doc until 2026-11-14. The owner doesn't count it as an issue, and it was
  removed from the doc.

## At any time

### 9. Document how to run an older version (was point 9, caveat added)

**The steps** to measure "before":

1. Check out only the chat function from the older commit
   (`git checkout <commit> -- supabase/functions/chat`).
2. Restart the edge runtime.
3. Run the cases.
4. Restore the function to the current commit.

**Finding the commit.** Runs don't record a git commit (item 2). To re-run the version behind a
stored run, a small script searches the history for the commit whose chat function files match the
run's code hash. A run made on uncommitted code can't be found this way.

**What stays current.** The cases and the grader stay at the current commit, so both sides are
judged by the same rules. The version fields from item 2 tell the two sets of runs apart.

**The database stays current too.** The steps change only the function, so the "before" runs
against today's database, which may not be the one the older function was written for. Both sides
then record the same applied migrations (item 2), so that field can't flag it. Before such a
comparison, check whether `supabase/migrations` changed since the older commit
(`git diff --stat <commit> -- supabase/migrations`), and say so in the comparison if it did.

**The caveat.** A check that reads the function's own output compares fairly only between versions
that produce that output the same way.

- The repeated-name check (`repeatedHandle` in `grade.mjs`) reads the handle map. Before the rename
  fix of 2026-11-13 (commit `e515bfc`), a renamed row's former name had no handle of its own.
- So on a "before" older than that, the check can only flag a name repeated within three words, and
  finds fewer.

**One case file at a time.** Compare runs from one case file only. The archived gender and
other-languages sets are compared only with themselves.
