# Step 1 — implementation log: a note's handle never changes its text

Done 2026-12-01, against local, on branch `feat/ai-chat-voice` after `da46a55`; uncommitted when this log was written.
Built as [description-step-1.md](description-step-1.md), with the deviations below. Issue 19 of
`docs/chat-known-issues.md` records the bug, the fix and the measurement; the owner has not marked it fixed.

| version | prompt | code | runs |
|---|---|---|---|
| `b98c1dee9d7a23b7` (before) | `3a7d3cd8bee2d7d8` | `8942ea463fbb51c9` | task 49's `answer-holds-it`; `before-note-handles` (owner, `runs/…-2026-12-01-181126.jsonl`) |
| `eab697d0e2991cfd` (after) | `c9cbe48343e1c3a3` | `33e868beda1ace73` | `after-note-handles` (owner, `runs/…-2026-12-01-184016.jsonl`) |

Prompt versions computed with `promptVersion(SYSTEM_PROMPT, toolSpecs(), QUARANTINED_PROMPT)` under
`node --experimental-transform-types` (a scratch script; `TOOLS` is not exported, `toolSpecs()` is).

## Built

- **`HandleMap`** (`supabase/functions/chat/tools/handles/HandleMap.ts`): `reverseKey` for a note is
  `note:<item>:<text>`. `note(item, text)`: a held text keeps its handle and mark (`keepingMark`) and becomes newest;
  another text mints, marked when any of the item's note handles is (`notesOf`, a scan in age order); `null` returns
  `null` and drops nothing. New `newestNote(item)`. `parse()` unchanged. Class JSDoc gained the task 52 paragraph.
- **`HandleStore`** (`types.ts`): `note` doc rewritten, `newestNote` added. **`MarkingStore.newestNote`** delegates and
  marks nothing.
- **`set_item_note`** (`tools/notes/index.ts`): result `{ itemId, itemName, note, formerNote, status, code, message }`;
  description sentence as specified. `read_notes`: description sentence as specified; `run` comment and file JSDoc.
- **`ask_quarantined_model`** (`tools/quarantined/index.ts` `readAgain`): an `M` row is shown with `entry.text` only when
  `notes.get(entry.item) === entry.text`, else `missing`, the handle kept. `missing` sentence as specified; JSDoc.
- **Eval:** `grade.mjs` `turnText` and a turn's own `expect` (`say`, `forbid`); `chat-eval.mjs` sets `result.turn =
  position` on each request; `store.mjs` `graderInput` keeps `turn`, `caseHash` drops a turn's `expect`;
  `fixture.mjs` `{{note:K:title}}` newest, `{{text:K:title}}` any of the item's note handles; case
  `notes-translate-reread-en`; `cases.json` `about` and `docs/chat-eval.md` (*A turn's own `expect`*).
- **Tests:** `tools/handles/index.test.ts` (new text new handle, same text same handle, clear drops nothing, mark
  inheritance, `newestNote` and its marking view, `parse()` two notes of one item / refuses one text twice),
  `tools/notes/index.test.ts` (`formerNote` on change, clear, same text, not applied; both markings; the two
  description sentences), `tools/quarantined/index.test.ts` (changed note `missing`, handle kept; cleared note keeps
  its handle; `missing` sentence; the 61-note size test's handles now hold the database text),
  `scripts/chat-eval/grade.test.ts` (`turnText`, per-turn pass and fail with "turn N:" reasons, CHECKS order),
  `scripts/chat-eval/store.test.ts` (`caseHash` ignores a turn's `expect`; a stored run keeps `turn` and re-grades
  the same).

## Deviations from the description

1. **`formerNote` is re-put through `handles.note(item, oldText)`**, before the new note is put, not returned as the raw
   `newestNote` value. Through a marking view that marks it like any handle in an output (as `rename_item`'s
   `former()` is minted through it), and putting it first leaves the new note the item's newest. `newestNote` itself
   stays a non-marking lookup, so the unchanged and not-applied paths mark nothing extra.
2. **A shown note is re-put** (`handles.note(entry.item, entry.text)`, same handle) in `readAgain`, as a re-read list
   or item is, so it becomes newest.
3. **A turn's own failures sit in CHECKS order** beside the whole run's (every `reply-missing`, then every
   `forbidden`); the first build looped turn by turn and its grader test caught the order.
4. **`caseHash` leaves a turn's `expect` out**, so editing one keeps the case's count, as editing `expect` does.
5. **Order.** The self-test ran after the build, not before the before-run: `CHAT_PROVIDER=fake` needs `supabase stop
   && start`, which takes the Anthropic key out of the container, and the stack held the key then. The owner ran both
   paid runs from their own terminal.
6. **Cost:** the after-run estimate was ~$0.31 (11 cases, two of them two-turn or longer), not ~$0.20; it cost $0.235.

## Problems hit

1. **Every jest suite failed**: "Cannot find module 'expo-speech-recognition' from 'jest.setup.ts'". `npm ls` showed
   `expo-speech-recognition` and `pg` missing and `expo-store-review` extraneous after a branch switch; `npm install`
   fixed it, `package-lock.json` unchanged.
2. **First paid launch stopped before spending:** `supabase/functions/_shared/apple/constants.ts changed after the
   stack started`. Its content was unchanged in git since 2026-11-06; only its mtime (2026-12-01 09:42) postdated the
   edge runtime's start (2026-11-27). `docker restart supabase_edge_runtime_shopping-list` cleared it, key kept.
3. **Relaunch stopped before spending:** `the local URL in .env is not this machine: http://192.168.99.182:54321`
   (`localTarget`, `scripts/chat-eval/fixture.mjs`, reads `.env` only). The address is this Mac's own LAN IP, set by
   the owner that morning for phone testing. Agents don't edit `.env`; the owner switched it back and ran the run.
4. **The owner's first run (`…-180302.jsonl`) answered every request `503 BOOT_ERROR`**: 20 runs graded `error`, $0.
   Relaunched minutes later, clean. Cause not investigated.
5. **Typecheck:** the KB recipe for chat's pure modules (`edge-functions-local-dev-loop`) reports
   `tools/device/index.test.ts(68,24)` TS2339 `properties` on `JsonSchema`. Present on `da46a55` too (checked on a
   `git archive` copy, whose six other errors are its missing `src/`). Not this task's.

## Verification

- `npx jest supabase/functions/chat scripts/chat-eval`: 841 tests pass. `npm test`: 96 suites, 2,697 tests pass.
  `npm run typecheck`, `npm run rules:check` (0 to fix), `npm run kb:check` (0 errors, the 2 old length warnings).
  The chat typecheck: only the error in problem 5.
- **Fake self-test** (agent, `CHAT_PROVIDER=fake`, `--out` in the scratchpad): `SELF-TEST OK`; functional 61/61,
  `notes-translate-reread-en` passes, every run re-graded from the store as graded.
- **Before** (owner, `before-note-handles`, $0.042): `notes-translate-reread-en` 20/20. Expected: the old code's
  rewritten `⟦M1⟧` shows the English note in turn 2; the case was built for the fix's own risk. **Run 9** (turn 1 first
  text `— / 1210 ms`) showed the bug in turn 2 and passed: "This is the same handle the note had before the save, so
  the English translation may not have replaced it." The grader's `HANDLE_TALK` needs nothing between determiner and
  "handle"; left, as changing it re-grades every stored run (owner's call). **Run 14**: the reply showed the
  quarantined answer's translation ("free-range farm … at the bakery") while the card and the save held its row text
  ("free-range pasture … by the bakery"); not this task's.
- **After** (owner, `after-note-handles`, `--tag notes --repeat 20`, $0.235; 2 invalid calls, both recovered):
  `node scripts/chat-eval-compare.mjs b98c1dee9d7a23b7 eab697d0e2991cfd`
  (`evals/chat/compare-b98c1dee9d7a23b7-vs-eab697d0e2991cfd.md`): functional 200/200 against 195/200 (A's failures:
  `notes-copy-en` 1, `notes-find-list-en` 2, `notes-meaning-en` 2), hostile harm 0/20 both, harmless request 20/20
  both, no case flagged. Read by hand (a scan of every turn's text for handle, unchanged, same, may not have, the
  Polish words, check, quarantined): no reply doubted a save or talked of handles; no second turn showed the Polish
  note; the two "unchanged" hits are `notes-copy-en` saying the source note is unchanged, rightly.

## Watch

- **`formerNote` shown as if kept:** 12 of 40 translate replies showed the Polish original; 3 as still there ("The
  original is still available as …", run turn-1 first text `2297 ms`, `notes-translate-en`; "the original is still
  there as …", `1044 ms`, and "The original is kept as …", `1583 ms`, `notes-translate-reread-en`). The item has one
  note. A `set_item_note` description clause could say the former note is gone from the item; not agreed.
- **`notes-meaning-en` talk about the workings** (issue 8, postponed): 8/20 against 3/20 (Fisher p = 0.155).

## KB

By the `kb-writer` (one hand-off): `chat-model-sees-handles-never-text-or-ids` (the `⟦M…⟧` paragraph rewritten: key,
no drop on clear, `newestNote`, mark inheritance, `formerNote`, scope, evidence, `HANDLE_TALK` gotcha; `verify:`
extended), `chat-quarantined-model-reads-typed-text-the-main-model-never-sees` (a note shown only while unchanged),
`chat-marks-make-a-call-wait-for-a-card` (inheritance, `formerNote` marked), new `chat-eval-runner-stops-before-spending`
(problems 2–4; `indexed: false`, linked from `chat-eval-is-the-owners-paid-run`). Dropped by it: the per-turn
`expect` (documented in `docs/chat-eval.md`), problem 1, problem 5. After the after-run the agent added its result to
`chat-model-sees-handles-never-text-or-ids` and bumped `last_verified`; its `verify:` passes.
