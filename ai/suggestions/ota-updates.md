# Suggestion — over-the-air updates with EAS Update

**Status:** proposal, not an approved step. Kept at the owner's request on 2026-11-14.
Became task 50 on 2026-11-29; `ai/tasks/50-ota-updates/` supersedes this where they differ.

**Date:** 2026-11-14, written against commit `7bc299f` on `main`. 1.0.1 has been live since
2026-11-10. SDK `expo ~57.0.25`.

**Why.** No `expo-updates` is installed, so every change ships as a store build plus App Store
review, a one-word text fix included. EAS Update delivers a new JavaScript bundle (screens, logic,
Lingui catalogs, images) to installed builds:

- The app checks for one on each launch and downloads it in the background.
- It runs the new bundle from the next launch.

**Scope of what an update can carry.**
- **Yes:** anything in the bundle.
- **No, these still need a build:**
  - native modules, e.g. `expo-store-review` in [app-rating.md](app-rating.md); that
    suggestion's Account-screen link alternative is bundle-only and could ship as an update;
  - the parts of `app.json` that affect the native app: name, icon, permissions, plugins;
  - an SDK upgrade.

  The App Store listing is in App Store Connect and is unaffected either way.

**1.0.0 and 1.0.1 can never receive an update:** `expo-updates` is native, so it has to arrive in
a store build first. The earliest is 1.0.2, which could also carry `expo-store-review` if
[app-rating.md](app-rating.md) is approved.

## How

1. **Install and configure.**
   - `npx expo install expo-updates`, then `eas update:configure`, which adds `runtimeVersion` and
     `updates.url` to `app.json`. `extra.eas.projectId` is already set.
   - `ios/` must then be prebuilt again, because `npm run ios` prebuilds only a missing `ios/`
     ([native-build-toolchain](../kb/entries/native-build-toolchain.md)).
   - The dev client is rebuilt by the owner, never by an agent on this Mac.
2. **Channels in `eas.json`.**
   - `eas update:configure` sets `channel` only on profiles named `preview` and `production`. Here
     the profiles are `production` and `testflight`.
   - Set `"channel": "production"` on `production` and `"channel": "staging"` on `testflight` by
     hand, matching the TestFlight group name `Staging`
     ([testflight-builds-told-apart-by-group](../kb/entries/testflight-builds-told-apart-by-group.md)).
3. **Runtime version policy: `fingerprint`.** It changes whenever anything affecting native code
   changes, so an update never reaches a build lacking a native module the update calls.
   - `appVersion` would be simpler, but two TestFlight builds of one version with different native
     code would share a runtime.
   - Which policy `eas update:configure` writes by default is unchecked. Set it explicitly.
4. **Release 1.0.2** by the usual `eas build` / `eas submit`.
5. **Publishing a fix**, always staging first:
   ```
   eas update --channel staging --environment preview --message "…"
   # check it on the TestFlight build: launch, close, launch again
   eas update --channel production --environment production --message "…"
   ```
   `--environment` is required since SDK 55. Re-publishing the staging update to production
   (`eas update:republish`) instead of a fresh bundle is an option; its flags are unchecked.

## Risks

- **Wrong environment, wrong database.** The Supabase addresses are the EAS environment
  variables: `production` for store builds, `preview` for TestFlight
  ([supabase-target-picked-at-runtime](../kb/entries/supabase-target-picked-at-runtime.md)).
  `--channel production --environment preview` would point every store user at staging. A script
  that takes one argument and derives both flags from it (`production` → `production`/
  `production`, `staging` → `staging`/`preview`) removes the mismatch. Suggested, not designed.
- **The local `.env` may leak into the bundle.**
  - `eas update` bundles on the owner's Mac, not on EAS's servers, so `.easignore` doesn't apply.
  - The dev `.env` defines `EXPO_PUBLIC_SUPABASE_URL_LOCAL`, `…_ANON_KEY_LOCAL`, and
    `EXPO_PUBLIC_SUPABASE_URL_CLOUD` / `…_ANON_KEY_CLOUD` pointing at staging.
  - Expected behaviour: variables from `--environment` win, and `.env`-only ones (the `_LOCAL`
    pair) are inlined. That is unchecked. Before the first production publish, check the exported
    bundle for the production cloud URL and the absence of the staging one.
  - Also check whether `dist/` (assumed export folder, unchecked) is git-ignored.
- **A broken update reaches every user at their next launch, with no review in between.**
  - If it crashes at startup, `expo-updates` may fall back to the previous bundle.
  - Otherwise, roll back by publishing the previous version again.
  - The staging step exists for this.
- **Apple's rules (guideline 2.5.2 / 3.3.1(B)).** Updates are fine for fixes and improvements that
  don't change the app's purpose. A large new feature goes through a store release.

## Costs

- **Free plan:** 1,000 monthly active users, 100 GiB bandwidth, 20 GiB storage, unlimited
  updates. An active user is an install that downloads at least one update in the billing cycle.
  The free plan has no overage, only the limit. What users past it get is unchecked.
- **Starter:** $19/month, 3,000 users, then $0.005 per user (expo.dev/pricing, 2026-11-14).
- **The privacy pages may need a line.** The update check goes to Expo's servers with the
  device's IP. Whether `site/free/privacy.md` and `site/free/pl/privacy.md` must name Expo among
  the processors is unchecked. Decide before 1.0.2.

## Alternatives

- **Stay with store releases only.** It costs nothing and is fine while releases are rare. Every
  fix waits for review.
- **A self-hosted update server** (the `expo-updates` protocol). Out of proportion for one app on
  the free plan.

## Checks, if it is built

- `app.json` has `updates.url` and `runtimeVersion: { policy: "fingerprint" }`. `eas.json` has
  channel `production` on `production` and `staging` on `testflight`.
- **TestFlight build of 1.0.2:**
  - Publish a visible text change to `staging` with `--environment preview`. Launch, close and
    launch again: the change shows.
  - The STAGING pill is still there, so the update kept the staging address.
- **Store build:** a production channel publish is first done with a harmless change, after the
  bundle check above.
- A deliberately bad staging update, e.g. one that throws on startup, falls back or is rolled back
  by republishing. Optional, on TestFlight only.
