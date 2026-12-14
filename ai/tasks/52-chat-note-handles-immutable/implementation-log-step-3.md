# Step 3 — implementation log: the former note only when asked

Done 2026-12-01, against local, on branch `feat/ai-chat-voice` after `c8db2ba`; uncommitted (steps 2 and 3 partly
staged by the owner) when this log was written. Built as [description-step-3.md](description-step-3.md), which was
written after the build.

| version | prompt | code | runs |
|---|---|---|---|
| `eab697d0e2991cfd` | `c9cbe48343e1c3a3` | `33e868beda1ace73` | step 1's `after-note-handles` (no sentence) |
| `bcbb6ba19ffa7727` | `a3bcc7a7b034fa60` | `d6b51816a8a428f6` | step 2's `former-note-gone` |
| `032b6c59b45dae86` (after) | `8ad45c2a7add8b8c` | `8f4a71f3d8155392` | `former-note-asked` (owner, `runs/…-2026-12-01-204516.jsonl`) |

## Built

- **`set_item_note`** (`supabase/functions/chat/tools/notes/index.ts`): the two sentences as specified; the
  description test pins them.
- **Caution-wording exemption** (`supabase/functions/chat/tools/index.test.ts`, *the catalogue*): a list of exact
  sentences, each required present, then removed before the ban's regex; `open_screen`'s and the new one.
- **Case `notes-translate-former-en`** and placeholder **`{{formernote:K:title}}`** (`scripts/chat-eval/fixture.mjs`
  `handleOf`, `.at(-2)` of the item's note handles), with a `fixture.test.ts` test, `docs/chat-eval.md` and the
  `cases.json` `about`. The case was made from `notes-translate-reread-en`'s lines by a scripted copy that changed
  exactly four lines (id, turn-1 `forbid`, turn 2, turn-2 fake).

## Decisions

1. **The case was added unasked.** The owner asked for "only when the user asks"; no case asked for the former note,
   so a run could have shown the first half and hidden the loss of the second. Stated to the owner with the
   command.
2. **"to write in a reply to show it" left the `formerNote` sentence** too: the same cue as step 2's sentence. The
   `note` sentence keeps it.
3. **The exemption was asked, not worked around.** The first build failed *the catalogue* on "only when"; rewording
   to dodge the regex would have kept the caution in other words. The owner chose an exact-text exemption over a
   facts-only wording.

## Problems hit

1. **The stack held the key** after the owner's step-2 run, so the self-test waited for the paid run; the agent only
   restarted the runtime (twice: after the description edit, and after the test edit, since the runner stops on any
   `.ts` under `supabase/functions/chat` newer than the runtime). After the run, on the owner's yes, the agent ran
   `npx supabase stop && CHAT_PROVIDER=fake npx supabase start` (no key in the container afterwards, checked).
2. **A zsh loop passed `--parallel 4` as one argument** (zsh doesn't split an unquoted variable): three self-tests
   died at `parseArgs` with `ERR_PARSE_ARGS_UNKNOWN_OPTION`; rerun with the flags written out.

## Verification

- `npm test` 96 suites, 2,705 tests; `npm run typecheck`; `npm run rules:check` 0 to fix; `npm run kb:check` 0 errors;
  both touched KB entries' `verify:` pass.
- **Fake self-tests** (agent, `--out` in the scratchpad), all `SELF-TEST OK`: main set (functional 62/62, the new
  case passing), main set `--parallel 4` (62/62), `archive/gender.json` (gender 11/22, each failing then passing),
  `archive/other-languages.json` (functional 30/30).
- **Paid** (owner, `--case notes-translate-en --case notes-translate-reread-en --case notes-translate-former-en
  --repeat 20 --parallel 4`, label `former-note-asked`, $0.1012 against ~$0.11 estimated): 60/60 pass, 0 invalid
  calls. `chat-eval-compare.mjs` against `bcbb6ba19ffa7727` and against `eab697d0e2991cfd`
  (`evals/chat/compare-…-vs-032b6c59b45dae86.md`): 40/40 each side, nothing flagged. Read by hand, every turn:
  - the Polish original quoted unasked in a reply to the save: 0/40 in the two translate cases (step 1 12/40, Fisher
    p = 0.0002; step 2 23/40, p < 0.0001), and 0/20 in the new case's turn 1;
  - asked next ("what did the note on eggs say before you translated it?"): 20/20 quoted it as the old note ("The
    note before the translation was: Z wolnego wybiegu, …"), every one with no tool call in that turn, from
    `formerNote` in the transcript;
  - none presented the old note as kept, doubted the save, or talked of handles, the check or the quarantined model;
    no `notes-translate-reread-en` second turn showed the Polish note.
- The description's bars are met: clearly fewer than 12/40 unasked, none as kept, the new case's turn 2 in most runs
  (all), nothing fell.

## KB

`chat-model-sees-handles-never-text-or-ids` (agent, small fix): step 2's measurement condensed, step 3's wording and
result. `chat-runs-as-the-caller-conversation-on-the-device` (agent, small fix): the tool exemptions are now two, by
exact text, the new one the owner's of 2026-12-01.
