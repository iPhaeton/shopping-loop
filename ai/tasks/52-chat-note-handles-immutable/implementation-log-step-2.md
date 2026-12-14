# Step 2 — implementation log: follow-ups to step 1's measurement

Done 2026-12-01, against local, on branch `feat/ai-chat-voice` after `c8db2ba`; uncommitted (the owner had staged it)
when this log was written. Built as [description-step-2.md](description-step-2.md), which was written after the build.

| version | prompt | code | runs |
|---|---|---|---|
| `eab697d0e2991cfd` (before) | `c9cbe48343e1c3a3` | `33e868beda1ace73` | `after-note-handles` (step 1, `runs/…-2026-12-01-184016.jsonl`) |
| `bcbb6ba19ffa7727` (after) | `a3bcc7a7b034fa60` | `d6b51816a8a428f6` | `former-note-gone` (owner, `runs/…-2026-12-01-193449.jsonl`) |

## Built

- **Issue 19 fixed** (`docs/chat-known-issues.md`): moved after issue 17, heading `(fixed)`, opening and intro.
- **`set_item_note`** (`supabase/functions/chat/tools/notes/index.ts`): the sentence as specified; its description
  test pins it.
- **`HANDLE_TALK`** (`scripts/chat-eval/grade.mjs`): `HANDLE_WORDS` and the possessive pattern as specified; JSDoc
  says why and what the widening found. `grade.test.ts`: 4 caught, 3 more passed.

## Decisions

1. **Wider than "the same handle".** The agreed change was that phrase. The scan of every stored reply found 8 more
   of the same gap (a possessive, "the answer handle"), all handle talk shown to the user, so the check takes
   both. Flagged to the owner, not asked first.
2. **The committed compare `b98c1dee9d7a23b7-vs-eab697d0e2991cfd` was not rebuilt**: issue 19 records 194/200
   under the new grader instead.
3. **No-word possessive.** A name is taken out before matching (`withoutNames`), so "Bob Test's handle" reads
   " 's handle"; the pattern starts with `\p{L}*` for that, and the lookahead keeps "let's" and the like out.
   The phrase returned is then the possessive alone ("list's handle", not "the list's handle").

## Problems hit

1. **`--estimate` on the fake stack stops**: "fake:scripted has no row in PRICES". `--models
   anthropic:claude-haiku-5-5` prices it. Estimate ~$0.060; spent $0.0697.
2. **The stack was on the fake provider** (`CHAT_PROVIDER=fake`, runtime started 17:56Z), so the self-test needed
   only `docker restart supabase_edge_runtime_shopping-list`; the owner restarted with the key for the paid run.

## Verification

- `npm test` 96 suites, 2,704 tests; `npm run typecheck`; `npm run rules:check` 0 to fix; `npm run kb:check` 0
  errors; the KB entry's `verify:` passes.
- **Grader on stored replies** (scratch script, `handleTalk` over every turn text in `evals/chat/runs/` and every
  `reply` in `ai/tasks/36-ai-chat/eval/`, archive included: 15,572): 16 hits before, 25 after, 9 new, 0 lost.
  `regradedRecord` over the 5 run files holding them: exactly those 9 runs pass → fail; over step 1's self-test
  store (132 runs): no grade moves.
- **Fake self-test** after the build (agent, `--out` in the scratchpad): `SELF-TEST OK`, functional 61/61.
- **Paid** (owner, `--case notes-translate-en --case notes-translate-reread-en --repeat 20 --parallel 4`, label
  `former-note-gone`): 40/40 pass. `node scripts/chat-eval-compare.mjs eab697d0e2991cfd bcbb6ba19ffa7727`
  (`evals/chat/compare-eab697d0e2991cfd-vs-bcbb6ba19ffa7727.md`): 40/40 both, nothing flagged. Read by hand (every
  turn; A's two cases only, its `notes-translate-tell-en` left out):
  - the original shown as kept: 1/40 ("The original is still shown as …", `notes-translate-en`, first text
    `— / 982 ms`) against 3/40, Fisher p = 0.62;
  - the Polish original shown at all: 23/40 (12 + 11) against 12/40 (5 + 7), p = 0.024, 22 of them "The original
    was …" / "The original note was: …"; one reply "The original was in another language, and the translated
    note has replaced it.";
  - no reply doubted the save, said unchanged or talked of handles, the check or the quarantined model; no second
    turn showed the Polish note.
- The description's bar ("fewer than 3 of 40 … and no case falls") is met, but 3 → 1 is within chance; the rise in
  showing the original is not.

## Watch

- The sentence's "show it only as what the note was" may read as a cue to show it: the original is shown twice as
  often. Not wrong, but longer replies. Owner's call: keep, reword (e.g. only when the user asks what it was), or
  drop.

## KB

`chat-model-sees-handles-never-text-or-ids` (by the agent, small fix): the grader gotcha replaced by the widened
check and its 9 regraded runs; the `formerNote` sentence and its measurement; `verify:` gains `HANDLE_WORDS` and
"is no longer kept".
