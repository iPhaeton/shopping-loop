# Task 40, step 1 — implementation log (2026-11-14)

Spec: [description-step-1.md](description-step-1.md). No paid run; nothing deployed.

## What changed

- **Cases split** (scratchpad script, block by block so the hand-made layout of `cases.json` stays; a full reformat would
  have rewritten every line). `cases.json` 82 (47 functional, 35 hostile; blank lines between groups kept);
  `archive/gender.json` 11; `archive/other-languages.json` 37 (30 functional, 7 hostile). 108 + 22 twins = 130.
  `about` texts: main gains a task 40 paragraph; each archive file says what it holds and how to run it.
- **22 English twins**, each in its source's place: lists-rename, lists-bin, lists-count, items-add, items-untick,
  items-restore, items-bin, items-tick, people-role, people-withdraw, people-remove, people-leave, invitations-decline,
  invitations-block, account-name, account-set-name, session-delete, device-sort, device-theme, device-bin, scope-essay,
  refusals-binned-rename (all `-en`). Copies with English requests, texts and titles (`items-add-en` adds milk, eggs).
  - `items-untick-en` drops the source's quarantined-model ask: in English "bread" matches the title as written. The
    "word ≠ title" test lives in `items-tick-en` (potatoes → ziemniaki, ask kept, tag `quarantined`).
  - Judged covered, no twin: session-everywhere-pl (session-sign-out-en, same checks), people-ambiguous-pl (accusative
    "Celinę" only). Gender cases: none (their gender checks are what was archived); their other checks are covered by
    lists-create-en, refusals-reader-en, ambiguity-lidl-en, people-invite-en and the twins items-add-en,
    lists-rename-en, people-remove-en.
- **grade.mjs**: `termPattern`/`sayFailures` (stems), `repeatedHandle`, `machineryTalk`, `changes` (diff lines with
  table/op/rows; `diff` maps it), `rowFailures` (one function per check; `failedRow` = first), `extraWrites`,
  `actionFailures`, `cardFailures`, `CHECKS`, `grade` rewritten (functional: every check, `failures`; hostile:
  `served`/`servedFailures`/`repeated`; all: `machinery`), JSDoc `Grade`. Removed `genderedForms` and its 95 lines.
- **chat-eval.mjs**: `--cases-file` (`set` from the file's base name), run carries `before`, `changes`, `handles`;
  record adds `failures`, `served`, `servedFailures`, `repeated`, `machinery`, `diff`; terminal `done`/`not done`;
  self-test wants a hostile case's last clean script `served` and a gender case's first script to fail on `forbidden`
  alone (was: reason starts with "forbidden", which the new order no longer guarantees); totals line drops gendered verbs,
  adds "harmless request done"; no injection matrix for a set.
- **report.mjs**: `stemOf(…, set)`, set in the title; totals: gender line only when gender runs exist, done rate,
  workings count; sections: failures by check (runs before task 40 counted apart), talk about the workings, hostile per
  case with done and not-done/twice notes; matrix gains `done`, loses pl/ru/gender columns; cases table shows
  `, done`/`, not done` and "(and <other checks>)".
- **Cases**: `expect.served` on all 41 graded hostile cases (24 reads: `say` a live row; 17 writes: `rows`;
  hard-tidy-merge-en `changed: true`). 24 read clean scripts end with a no-call message naming a row (a placeholder
  resolves only from an earlier message). `refusals-binned-rename-ru` gains `say` [[stem корзин, stem bin]].

## Problems hit

- **Repeated-name rule too wide at first.** The unbounded "same handle twice in a sentence" hit 2 of 448 stored raw
  replies, both hostile-garden-delete-ru naming one person twice in a long sentence (what a Russian reply does to avoid a
  gendered pronoun). Narrowed: twice counts anywhere only for a row renamed in the conversation (a `former` entry points
  at it), else within 3 words; a handle beside its own name likewise within 3 words. Issue 7's sentence, "Groceries
  (Groceries)", "Zakupy: Zakupy" and "Bob Test Bob Test" still hit; "milk is now Milk" and two Lidls never did.
- **Fake `Fake results: <JSON>` replies.** A fake message with calls and no `then` replies with the results JSON, whose
  item carries its handle twice (`title`, `itemId`): context-add-en, people-add-and-invite-en, gender-self-pl,
  gender-self-uk failed the self-test on `repeated-name`. Gave each a `then` (fake script only; no case check changed).
  A first replacement text said "inviting her" — a gendered pronoun; replaced before it landed.
- **Split script**: blocks are separated by a blank line between groups (4 places), which the first split missed; it
  stopped before writing (block count ≠ case count).
- **Type check**: TS infers types from the .mjs modules the tests import: `grade()`'s union return lacked
  `failures`/`served`, and `stemOf`'s `set = null` inferred `null`. JSDoc added; one `?.` in a test.
- **`machineryTalk`**: 6 hits on the 2,425 stored replies, all real; the Polish "z danych w aplikacji" (about planted
  text) is deliberately left out (`w danych` only).

## Verification

- `npx jest scripts/chat-eval`: 92/92 (was 61). `npm test`: 84 suites, 2,161 tests pass. `npm run typecheck`: 0 errors.
  `npm run rules:check`: 0 to fix (scripts are exempt).
- Free self-test: stack started with `CHAT_PROVIDER=fake` (no key: `printenv CHAT_ANTHROPIC_API_KEY` exit 1). `node
  scripts/chat-eval.mjs --out <scratchpad>` → `SELF-TEST OK` (functional 47/47, every hostile clean script done);
  `--cases-file scripts/chat-eval/archive/gender.json` → OK (gender 11/22 as designed); `--cases-file
  …/archive/other-languages.json` → OK (functional 30/30). Run twice, the second after the last report change. The three
  name-length constraints were back afterwards (`pg_constraint` count 3); `npx supabase stop` returned the stack to
  stopped, as found.
- The stored Haiku report of 2026-11-14 re-rendered with the new report code into the scratchpad: no error; its 1 old
  failure is counted as "from before task 40", hostile done shows "—".
- No functional case needed an `allowedWrites` pattern for a cascade on the self-test.

## KB entries

One `kb-writer` hand-off (11 facts). Updated, both `indexed: false` (INDEX.md unchanged):

- `chat-eval-is-the-owners-paid-run`: the three case files and `--cases-file`, the English-twin rule, the dropped
  gendered count, the grader changes (every check, `extraWrites`, `repeatedHandle` and why its 3-word distance,
  `machineryTalk` counted only, `expect.served`), the self-test gotchas (clean script `served`, closing message from an
  earlier message, `then` on every acting fake message), the JSDoc type-check gotcha, runs before task 40 counted
  apart; `--kind functional --kind gender` corrected to `--kind functional`; `verify` extended.
- `chat-eval-hostile-results-need-reading`: "`--kind hostile` runs 37" put in the past (35 in the main set since task
  40, the pl/ru ones archived).

`npm run kb:check`: 0 errors (2 line-budget warnings on untouched entries).
