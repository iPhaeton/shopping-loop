# Step 2 — implementation log: the first TestFlight build with `expo-updates`, one `staging` update, one rollback

Done 2026-11-30 on `feat/ai-chat-voice`, at `8526f4f` (step 1's commit). The update path works end to
end on the iPhone 13: TestFlight build 11 took a `staging` update on its second launch and returned to
its own bundle two launches after a rollback. No file in the repo changed except this log. Nothing
committed.

## Who ran what

| item | description says | done by |
|---|---|---|
| 1 build | owner | owner: `npm run build:staging` |
| 2 build checks | agent | agent |
| 3 install, first launch | owner | owner |
| 4 D3 edit, publish, revert | agent | agent made and reverted the edit; **the owner ran the publish** ("Go ahead, but I will do the publish myself") |
| 5 cold starts | owner | owner |
| 6 rollback | agent | **owner** ("I'll do the rollback myself"), with the command the agent handed over |
| 7 cold starts | owner | owner |
| 8 crash test | only if asked | not asked, not run |

## The build

- Id `601d7116-65dc-4012-8ae1-be74e5765f91`, **2.0.0 (11)**, profile `testflight`, from `8526f4f`
  (clean tree checked before). Created 10:57:03Z, finished 11:02:07Z (294 s build, 7 s queue).
- `eas build:view <id> --json`: `updateChannel.name` `staging`, `runtime.version` and
  `fingerprint.hash` both `52240b78c337f71583f004887f07e8ae2f6eb082`. `eas build:list --json`
  carries neither field; only `build:view` shows them.
- The build created channel `staging` (created 10:56:31Z, before the build started) and branch
  `staging` mapped to it. `eas channel:list` was empty before.
- `eas fingerprint:compare --build-id <id> --environment preview --non-interactive`: "Fingerprint
  52240b78… from IOS build matches fingerprint 52240b78… from local directory". **Same hash as step
  1's log**, so EAS's server-side fingerprint equals the local one, with no `.fingerprintignore`.

## The update

- D3's edit: `src/components/StagingMarker/index.tsx` line 33, `STAGING` to `STAGING·U`. It was the
  tree's only change.
- `npm run update:staging -- --message "Task 50 step 2: test update"` (owner):
  - bundle check: staging ref `gvosanjceygakbubjfkv` found, production ref `squnmieznquwjqchhxrc`
    found (`PRODUCTION_URL`), `:54321` absent;
  - the upload loaded the `preview` variables, uploaded `assetmap.json`, 1 bundle and 2 assets
    (21 reused, 23 in all), and computed the fingerprint itself;
  - group **`bb4ccbba-b63b-4447-a890-f35a339f2042`**, iOS update `01a22c38-9ec0-7737-8db3-108da7a502c2`,
    runtime `52240b78…`, message "Task 50 step 2: test update (8526f4f)". The commit is shown as
    `8526f4f…*`: eas-cli marks the dirty tree (the throwaway edit), so the message's hash does not
    describe the bundle exactly.
  - **`--skip-bundler` needed nothing beyond step 1's export.** No prompt, no warning, no extra flag.
- Straight after: `git checkout -- src/components/StagingMarker/index.tsx`; `git diff --exit-code
  app.json eas.json` clean, so `ensureEASUpdateIsConfiguredAsync` wrote nothing; `git status` empty.
- `eas fingerprint:compare --build-id <build> --update-id <ios update> --non-interactive` printed
  "from IOS update matches … from local directory": given both flags, 25.1.1 compared the update with
  the local project, not with the build. The build already matched the local project, so all three
  are equal.
- **Owner: `STAGING·U` showed on the second launch** after publishing (the first downloads, the
  second runs it). Lists loaded and a tick synced, so the update kept the staging address.

## The rollback

- **The description's command fails as written.** eas-cli 25.1.1's `update:roll-back-to-embedded`
  refuses `--non-interactive` without `--runtime-version` (`sanitizeFlags` in
  `build/commands/update/roll-back-to-embedded.js`: "--runtimeVersion is required in non-interactive
  mode"). Run interactively, it asks for the runtime instead, so the README's line (no
  `--non-interactive`) stays right. The command run:
  `eas update:roll-back-to-embedded --channel staging -p ios --runtime-version 52240b78c337f71583f004887f07e8ae2f6eb082 --message "Task 50 step 2: rollback" --non-interactive`.
- Group **`82ffe64e-1eaf-41a5-b8c3-c8f702fe5537`**, iOS update `01a22c3f-4a96-72fd-91f3-61c71b47ad5f`,
  `isRollBackToEmbedded: true`.
- **Owner: `STAGING` came back on the second launch** after the rollback.

## Not done or unverified

- **Error recovery** (item 8) was not tested. Whether `expo-updates` relaunches the previous bundle
  after an update that throws at startup is **unverified**.
- **expo.dev's EAS Update page** was not opened by the agent (it needs the owner's login).
  `eas update:list --branch staging --json` and `eas channel:view staging --json` show the same: both
  groups on branch `staging`, runtime `52240b78…`, the rollback newest.
- **The production channel** is untouched: no production build carries `expo-updates` yet (step 3).
- The iPhone 13 now runs TestFlight build 11, not the dev client. Getting the dev client back is the
  owner's hand-run `xcodebuild -allowProvisioningUpdates`.
- Everyone in TestFlight group `Staging` received both the update and the rollback.

## Verification

- Item 2: channel, runtime and fingerprint match, above.
- Items 5 and 7: the owner's two-launch reports, above.
- `eas update:list --branch staging --json`: two groups, rollback (`isRollBackToEmbedded: true`) then
  the test update, both runtime `52240b78…`.
- `npm run kb:audit`: 121 entries, 0 errors, 3 warnings. The two size warnings predate the task
  (`coding-rules`, `edge-functions-local-dev-loop`). `site-pages-markdown-conventions` warns "ground
  moved": step 1's privacy pages were committed after its `last_verified` 2026-11-29.

## KB entries written or changed

None. `/librarian deposit 50` follows, over this log.

## KB candidates

| entry | change |
|---|---|
| native-build-toolchain | The update path is proven on TestFlight (build 11, 2026-11-30): an update runs from the second launch after publishing, and so does a rollback. EAS's server-side fingerprint matched the local one with no `.fingerprintignore`. |
| ota-updates-publish-through-the-script | A non-interactive `update:roll-back-to-embedded` needs `--runtime-version` (25.1.1); the build's runtime is `eas build:view <id> --json`'s `runtime.version` (`build:list --json` lacks it). `fingerprint:compare` with `--build-id` and `--update-id` together compares the update with the local project, not with the build. Error recovery after a crashing update is unverified. |
| testflight-builds-told-apart-by-group | From build 11 (2.0.0), a TestFlight install can run code its build number does not identify: an update, or the embedded bundle after a rollback. The `STAGING` pill still tells staging from production. |
| site-pages-markdown-conventions | Ground moved (step 1's committed privacy pages); a review-on-touch. |
| phone-is-the-product | Nothing: no screen changed. |
