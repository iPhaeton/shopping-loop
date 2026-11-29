# Step 2 — the first TestFlight build with `expo-updates`; one `staging` publish and a rollback

Requests and source: [description-step-1.md](description-step-1.md). Prepared 2026-11-29, **not
started**. Begins after step 1 is committed, on the owner's go-ahead. Every `eas update` below is
run once per go-ahead. A retry needs a new one.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **The owner runs the build** (task 35 D5). It uses the README's command, without `--what-to-test`: `eas build -p ios --profile testflight --auto-submit`, from the commit that carries step 1. The version is 1.1.0 unless the owner bumps it. EAS assigns the build number. |
| D2 | **Installing it on the iPhone 13 replaces the dev client** (task 35 D6). The data stays the same, because both use staging. Getting the dev client back is the owner's hand-run `xcodebuild -allowProvisioningUpdates` (KB `native-build-toolchain`). |
| D3 | **The test change is a throwaway, never committed.** In `src/components/StagingMarker.tsx`, the literal `STAGING` (line 36 at writing) becomes `STAGING·U`. It is not a Lingui message, and it shows on every screen of a staging build only. Revert it with `git checkout` straight after the export. |
| D4 | **A failure stops the step and goes to the owner** with the output. That covers a fingerprint mismatch, `--skip-bundler` refusing the export, and an update that never arrives. Never fix it by adding a `.fingerprintignore`, changing the runtime policy, or letting `eas update` bundle by itself: each loosens a check. |

## Order

1. **Owner:** run D1's build and hand over its id.
2. **Agent, reads only.**
   - `eas build:view <id> --json` shows `channel` `staging` and a fingerprint `runtimeVersion`.
   - `eas fingerprint:compare --build-id <id> --environment preview` shows the local project
     matching the build. Compare it with the hash step 1's log recorded.
3. **Owner:** install the build from TestFlight and open it once. The pill reads `STAGING`.
4. **Agent, on go-ahead:**
   - make D3's edit;
   - run `npm run update:staging -- --message "Task 50 step 2: test update"`;
   - revert the edit;
   - check `git diff --exit-code app.json eas.json`, to show eas-cli's
     `ensureEASUpdateIsConfiguredAsync` wrote nothing;
   - record the update group id and the bundle-check output.
5. **Owner:** close the app fully, open it, close it again, then open it. The pill reads
   `STAGING·U`. Lists load and a tick syncs, so the update kept the staging address.
6. **Agent, on go-ahead:**
   `eas update:roll-back-to-embedded --channel staging -p ios --message "Task 50 step 2: rollback" --non-interactive`.
7. **Owner:** two more cold starts. The pill reads `STAGING` again.
8. **Optional, only if the owner asks:** a staging update that throws at startup, to see
   `expo-updates`' error recovery relaunch the previous bundle, then the same rollback. Without it,
   the log says recovery is unverified.

## Verification

Items 2, 5 and 7 above. Also: expo.dev's EAS Update page for the project lists the update and the
rollback on branch `staging`, with runtime version equal to the build's. `npm run kb:audit` passes.

## Afterwards

Write `implementation-log-step-2.md`. Record:

- the build id and number;
- the fingerprint;
- both update group ids;
- the cold starts each change took to appear;
- whether `--skip-bundler` needed anything beyond step 1's export.

End with **KB candidates**, then run `/librarian deposit 50`. Expected:

- `native-build-toolchain`: the update path proven on TestFlight, and how many launches it takes;
- `testflight-builds-told-apart-by-group`: a TestFlight install can now change without a new build,
  so the build number no longer identifies the code that is running;
- `phone-is-the-product`: nothing, unless a screen changed.
