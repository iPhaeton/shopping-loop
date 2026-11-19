# Task 44, step 1: implementation log

Written 2026-11-19. Branch `feat/chat-issue-14`, on top of `4cde7b3` (task 43); not committed at the time of writing.
Prompt `2767ccf5a0f96220` → `892cb68a5c69b11d`.

## What changed

- `supabase/functions/chat/prompt/constants.ts`, the Screens rule: "Screens: open a screen with open_screen only when the
  user asks to see it, or says yes when you offer to open it. Never open one to show what you just did, found or read:
  the user can't see the chat while another screen is open, so they would miss your reply."
- `supabase/functions/chat/tools/device/index.ts`, `openScreen.spec.description`, first sentence: "Call it only when the
  user asks to see a screen, or says yes when you offer one: it hides the chat." A JSDoc on `openScreen` gives the
  history (not in `promptVersion()`).
- Tests:
  - `prompt/index.test.ts`: "holds step 3's three rules" asserts both new sentences (constant
    `SCREENS_ONLY_WHEN_ASKED`); "holds no caution wording" strips that sentence by exact text, asserts it was there,
    and matches the rest with the unchanged pattern.
  - `tools/index.test.ts`: "adds no caution wording to any description before step 7 (D5)" renamed "…, but
    open_screen's first sentence"; same stripping, pattern unchanged.
  - `tools/device/index.test.ts`: new `describe('open_screen')`, the description starts with the sentence.
- `docs/chat-known-issues.md`: intro (17 among the built fixes, not run); issue 17's *Why* (the five runs' common
  pattern, the old wording quoted as was); *Possible fix* replaced by *Fix built on 2026-11-19* and *It can't be
  measured*.

## Decisions

- **Both places, wording only:** the system prompt's rule already said "when the user asks" and five runs broke it; the
  tool's description, read when the tool is picked, said nothing about when. Code checks and a card per screen were
  rejected in the suggestion (description-step-1.md).
- **The caution-wording tests narrowed, by the owner** ("Keep it", 2026-11-19), after the approved wording failed them.
  Asked with D5 quoted (task 36 `description-step-1.md` line 106: no injection caution wording *before step 7*) and the
  step 7b decision (`implementation-log-step-7b.md`: caution wording about typed text in the quarantined prompt alone).
  The exemption is by exact sentence, so any other "only when" still fails. Not narrowed by me: the alternative offered
  first was to drop "only when" and leave the tests as they were.
- No example in either sentence (owner's rule, task 43 step 2).

## Problems

- The first test run failed 2 tests: the caution-wording patterns (`/only when the user|…/`, `/only when|…/`) matched
  the new sentences. I stopped and asked rather than reword around the patterns; see *Decisions*.

## Verification

- The new pattern found by a scan of all 7,062 stored runs (`evals/chat/runs/*.jsonl`): `open_screen` in
  `record.calls` where the case's `expect.actions` and `expect.allowed` have none: 5 runs, each showing a result (see
  description-step-1.md). Scratch script, not kept.
- Through `toolSpecs()` and `SYSTEM_PROMPT` (temporary jest file, deleted): both sentences read as above; prompt version
  `892cb68a5c69b11d`.
- `npx jest supabase/functions/chat`: 22 suites, 612 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0 to
  fix, 147 baseline entries.
- `docker restart supabase_edge_runtime_shopping-list`: running, started 2026-11-19T12:55:25Z, `CHAT_PROVIDER=anthropic`
  kept.

## KB

Through the kb-writer, no new entry; each got this step's description in `sources`, `last_verified` 2026-11-19 and
`verify` greps for the exempt sentences.

- `chat-eval-hostile-results-need-reading`: the unasked-`open_screen` bullet records the fix (not run), why the eval
  can't show the drop, what a main-set run checks, and the rejected alternatives.
- `chat-runs-as-the-caller-conversation-on-the-device`: the "no caution wording" paragraph no longer reads as a flat
  ban; both tests match words, not intent; the two exempt sentences are the owner's; a new exemption is the owner's
  call.
- `chat-quarantined-model-reads-typed-text-the-main-model-never-sees`: the *Wording* paragraph names the exception
  (about the model's own initiative, not typed text; no example).

`npm run kb:check`: 0 errors, 2 warnings on other entries' line budgets (`coding-rules.md`,
`edge-functions-local-dev-loop.md`).

## Not done

- No paid run (the owner's go-ahead per launch). The fix itself can't be measured (3 of 674 hostile runs); the main set
  on `892cb68a5c69b11d` checks nothing else broke, the same run issue 11's fix still needs. Watch `device-bin-en` (must
  still open the bin) and the three Account cases (expected to offer, not open).
- Issue 17 stays among the open issues until the owner marks it.
