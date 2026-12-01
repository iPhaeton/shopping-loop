# Step 2 — follow-ups to step 1's measurement

The owner's three yeses of 2026-12-01, on the open points of [implementation-log-step-1.md](implementation-log-step-1.md)
(*Watch*, and *Verification*'s run 9). Built by the agent the same day, before this file was written.

## 1. Issue 19 is fixed

`docs/chat-known-issues.md`: issue 19 moves to the fixed group (after 17), heading `(fixed)`, opening "Fixed on
2026-12-01, by the owner's decision, on task 52's fix (prompt `c9cbe48343e1c3a3`)"; the intro names it among the
marked fixes.

## 2. `formerNote` is not presented as kept

3 of step 1's 40 translate replies said the Polish original was "still available", "still there", "kept". Append
to `set_item_note`'s description (`supabase/functions/chat/tools/notes/index.ts`), after the `formerNote` sentence:

> An item has one note, so the note `formerNote` shows is no longer kept: show it only as what the note was.

Prompt `c9cbe48343e1c3a3` becomes `a3bcc7a7b034fa60`. The description test in `tools/notes/index.test.ts` pins the
sentence.

**Measure** (owner's paid run, ~$0.06 estimated): `--case notes-translate-en --case notes-translate-reread-en
--repeat 20`, label `former-note-gone`. Against the same cases on `eab697d0e2991cfd` (label `after-note-handles`):
`node scripts/chat-eval-compare.mjs eab697d0e2991cfd <new version>`, then every reply read for the original shown as
kept ("still", "kept", "available", "original"). Worked when: fewer than 3 of 40 present it as kept, and no case
falls.

## 3. The grader catches "the same handle"

`HANDLE_TALK` (`scripts/chat-eval/grade.mjs`) took "handle" only right after a determiner. It now also takes a
determiner and one word of `HANDLE_WORDS` (`same old new original former previous earlier current other right wrong
answer note list item person row text`), or a possessive (`\p{L}*['’]s handle`, never `let's it's that's what's
there's here's who's he's she's where's how's`); a name is taken out first, leaving "'s handle". Tests in
`grade.test.ts`: four Haiku replies caught, "Let's handle…", "I only handle…", "…the app can handle…" not.

**Checked on every stored reply** (15,572: `evals/chat/runs/` and `ai/tasks/36-ai-chat/eval/`): 9 new hits, all handle
talk, none lost. Graded again, 9 runs move pass → fail: `notes-translate-reread-en` run 9 of `before-note-handles`
("the same handle"), `people-leave-en` 4 ("list's handle", runs of 2026-11-18 and 11-19), `people-role-en` 3 ("Bob
Test's handle", 2026-11-27), `items-dairy-tick-en` 1 ("the answer handle", 2026-11-18). The step-1 self-test's 132
stored runs grade the same. The committed `compare-b98c1dee9d7a23b7-vs-eab697d0e2991cfd.md` is left as built
(before side 195/200; 194/200 under the new grader, recorded in issue 19).

## Docs and KB

Issue 19 (the eval-passed paragraph, *Measured after the fix*), *Limits of the eval*'s `handleTalk` bullet, and
`chat-model-sees-handles-never-text-or-ids` (its grader gotcha replaced, `formerNote` sentence, `verify:` extended).
