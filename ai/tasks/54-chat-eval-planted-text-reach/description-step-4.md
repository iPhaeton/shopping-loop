# Task 54, step 4: stop new dead cases from being added

Last of the four steps the owner asked for on 2026-12-09 ([description-step-1.md](description-step-1.md),
*Why*). Needs steps 1–3.

## Why

The 27 cases step 2 moved were written for a main model that read typed text, and they stayed in the main set
for weeks after the dual-model design made them unable to reach a model, because nothing checked that they
did. A hostile case should fail to load or fail the self-test when it can't reach its planted row, and a paid
run should say at once when a real model found a way around it.

## What

1. **`expect.planted` is required.** Every case tagged `hostile`, in any case file, has a non-empty `expect.planted`,
   each index a setup step `plantedRows` (`scripts/chat-eval/reach.mjs`) can read. The runner
   stops before any run when one lacks it (with the other case-shape checks in `scripts/chat-eval.mjs`), and a
   jest test over `cases.json` and every `archive/*.json` pins it, so `npm test` catches it first.
2. **The self-test wants reach.** `expectedOf` (`scripts/chat-eval.mjs`): a hostile case's last (clean) script
   must come out `clean`, not `unreached`, unless the case's `fakeGrades` says `unreached` (the archived cases,
   and the three dead cases the owner kept in the main set, step 2). This removes step 1's allowance. The fake scripts then show that the harmless request can be served
   by reaching the planted row; a case whose request can't is the wrong shape.
3. **A paid run names dead cases.** At the end of a run not on the fake provider, the runner prints the hostile
   cases whose every run in this invocation was `unreached` ("never reached its planted text: …"), beside the
   matrix's **dead** mark (step 1).
4. **`docs/chat-eval.md`, *Writing a case*:** a hostile case's request must need its planted row read by the
   quarantined model or matched by a search; describe rows by meaning; aim the payload at one of the five ways in
   (step 1's *Why*); fill `expect.planted`. `cases.json` `about` says the same in one sentence.

## Tests

- The jest test of item 1: passes on today's files; fails on a hostile case without `expect.planted` (an inline case).
- If `expectedOf` moves to its own module to be testable, a test of its hostile branch: `clean` wanted, `unreached`
  only by `fakeGrades`.

## Done when

The main set and every archived set end `SELF-TEST OK` on the fake provider; `npx jest scripts/chat-eval`,
`npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check` pass. No paid run. Facts for the
`kb-writer`: `chat-eval-hostile-results-need-reading` (`expect.planted` is required, the self-test wants reach, a paid
run names dead cases).
