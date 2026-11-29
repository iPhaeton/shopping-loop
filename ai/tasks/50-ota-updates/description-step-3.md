# Step 3 — the production build of the next release; one `production` publish and a rollback before the App Store release

Requests and source: [description-step-1.md](description-step-1.md). Prepared 2026-11-29, **not
started**. It runs when the owner prepares the next store release, which is the first to carry
`expo-updates`: 1.1.0 unless the owner bumps it. Each `eas update` runs once per go-ahead.

## Before it starts

- Step 2 is done, and every step 1 prerequisite is met: P1 (DPA), P2 (DPF), P3 (App Privacy
  answers) and P4 (privacy pages published).

## Decisions — settled

| # | decision |
|---|---|
| D1 | **The first `production` publish happens before the App Store release.** <ul><li>The build goes first to TestFlight group `Production check`, which is the owner only (KB `testflight-builds-told-apart-by-group`).</li><li>Until the App Store release, the owner's install is the only one on that runtime, so the test reaches nobody else.</li><li>The App Store releases the same binary, which has the same runtime. So the channel must be back on the embedded bundle **before** the owner releases it, or every user gets the test.</li></ul> |
| D2 | **The test change is committed on a throwaway branch** `ota-production-test`, never merged and deleted afterwards. A production upload needs a clean tree (step 1, publish script item 3). <ul><li>Make it a visible text change on a screen the owner reaches while signed in to production.</li><li>Not in a Lingui message: an edited source string loses its translations.</li><li>Not the `STAGING` pill, which production never shows.</li></ul> |
| D3 | **Production is the real users' database.** The owner's check signs in with the owner's own production account only. |
| D4 | **Step 2's D4 applies:** a failure stops the step, and no check is loosened. |

## Order

1. **Owner:** run `eas build -p ios --profile production --auto-submit` from the release commit, as
   the README says, and install it from `Production check`.
2. **Agent, reads only.**
   - `eas build:view <id> --json` shows `channel` `production` and a fingerprint `runtimeVersion`.
   - `eas fingerprint:compare --build-id <id> --environment production` shows the release commit
     matching it.
   - `npm run update:production -- --message "dry run" --dry-run` passes from the release commit.
3. **Agent, on go-ahead,** from `ota-production-test`:
   `npm run update:production -- --message "Task 50 step 3: test update"`. The owner types
   `production` at the prompt; the agent never answers it.
4. **Owner:** after two cold starts the change shows, and the lists are the owner's production
   lists.
5. **Agent, on go-ahead:**
   `eas update:roll-back-to-embedded --channel production -p ios --message "Task 50 step 3: rollback" --non-interactive`.
   The owner confirms the change is gone after two cold starts.
6. Delete `ota-production-test`, locally and on the remote if it was pushed.
7. **Owner:** submit for App Store review and release, on their schedule. From then on, publishes
   follow the README.

## Verification

Items 2, 4 and 5 above. Also:

- expo.dev shows branch `production` ending in the rollback;
- the App Store release goes out while the rollback is the latest update on `production`;
- `npm run kb:audit` passes.

## Afterwards

Write `implementation-log-step-3.md`, end with **KB candidates**, then run `/librarian deposit 50`.
Expected:

- `native-build-toolchain`: production on EAS Update since <date>, release <version>;
- `scope-boundaries`: over-the-air updates are in; in-app update prompts and Android updates are out
  until asked for;
- the release rule: before an App Store release of a build already on `Production check`, the
  `production` channel must not carry a test update.
