# Step 1 — `expo-updates` configured, a checked publish script, README and privacy pages

User requests, verbatim, in order:

1. (2026-11-29) "How do I implement over-the-air updates?" Answered from
   `ai/suggestions/ota-updates.md`, corrected against the SDK 57 docs, eas-cli 25.1.1's source and
   the KB.
2. "Create a task to implement that"

Source: [ai/suggestions/ota-updates.md](../../suggestions/ota-updates.md) at `b648c9b`. Its reasons,
costs and alternatives stand. This description is the spec and wins wherever the two differ (next
section). Prepared 2026-11-29, **not started**: the step begins on the owner's go-ahead.

Task 50 in three steps:

| step | delivers | who |
|---|---|---|
| 1 (this) | `expo-updates`; `app.json` and `eas.json` config; `scripts/publish-update.mjs`; README; privacy pages EN + PL. No build, no prebuild, nothing published | agent |
| 2 | the first TestFlight build carrying it; one `staging` publish and a rollback, checked on the iPhone | owner builds and checks; agent publishes on go-ahead |
| 3 | the production build of the next store release; one `production` publish and a rollback, on the owner's `Production check` install, before the App Store release | owner; agent publishes on go-ahead |

## Where this differs from the suggestion

- **Never republish from `staging` to `production`.** The suggestion offers `eas update:republish`
  as an option. It is refused. Metro inlines `EXPO_PUBLIC_SUPABASE_URL_CLOUD` and
  `…_ANON_KEY_CLOUD` into the bundle by text substitution (`src/lib/supabaseTarget.ts`), so
  staging's bundle republished to `production` sends every store user to the staging database.
  Production always gets a fresh bundle made with `--environment production`. Republishing *within*
  one channel (a rollback) is fine.
- **`.env` does not reach an update.** eas-cli 25.1.1 `build/commands/update/index.js`: with
  `--environment`, the export runs with the server-side variables plus `EXPO_NO_DOTENV: '1'`. A
  shell-exported `EXPO_PUBLIC_*` would still be inlined (process env beats both), so the script
  strips them (D6).
- **Metro's cache can leak the other environment.** KB `supabase-target-picked-at-runtime`:
  "`expo export` comparing `EXPO_PUBLIC_*` across environments needs `--clear`, or Metro's cache
  serves the old inlined values". Every export clears it (D6).
- **The first build carrying it is 1.1.0, not 1.0.2.** `eas build:list`, 2026-11-29: the latest
  `production` build is 1.0.1 build 5 (2026-11-09). 1.1.0 exists only as TestFlight build 7
  (2026-11-23, `ce8aaa1`), which has no `expo-updates` and can never receive an update. TestFlight
  builds 8–10 are 2.0.0, from the chat branches. The owner may pick another version (step 3).
- **`eas update:configure` is not run.** Hand edits instead (D1).

## Prerequisites — owner, before step 3 (not blockers for this step)

- **P1. A DPA with Expo.** `site/free/privacy.md` lists service providers as processing data "under
  data processing agreements". Expo's own docs (expo.dev/privacy-explained, 2026-11-02) call Expo a
  processor of end-user data. But `expo.dev/dpa` answered 404 on 2026-11-29, and no DPA was found.
  The owner confirms one covers this account (Expo's terms, expo.dev/trust, or Expo support). If
  none does, the privacy line moves before it is published, by the owner's decision.
- **P2. Data Privacy Framework.** The owner checks that 650 Industries, Inc. (Expo) is on
  dataprivacyframework.gov/list. Expo's privacy policy says it self-certified.
- **P3. App Store Connect → App Privacy.** The owner reviews the answers against what Expo receives
  (D8). Expo publishes no guidance on this questionnaire.
- **P4.** The privacy pages are published before step 3's App Store release (KB
  `site-pages-markdown-conventions`: a privacy change is published before its feature reaches
  production).

## Decisions — settled

| # | decision |
|---|---|
| D1 | **Install and `app.json`, by hand.** <ul><li>`npx expo install expo-updates`, which changes `package.json` and the lockfile only. The SDK 57 docs recommend `~57.0.29`.</li><li>In `app.json`'s `expo`, add `"runtimeVersion": { "policy": "fingerprint" }` and `"updates": { "url": "https://u.expo.dev/05e0f82d-6f00-4175-96bd-fd5991c7a0e4" }` (the URL holds `extra.eas.projectId`). Nothing else changes.</li><li>Not `eas update:configure`: it rewrites `app.json` through `modifyConfigAsync`, which once baked `CFBundleLocalizations` into it (KB `native-build-toolchain`).</li><li>No other `updates` keys. The defaults are wanted: `checkAutomatically` `ON_LOAD`, `fallbackToCacheTimeout` `0` and `enabled` `true`. A launch never waits on the network, which suits an offline-first app. A downloaded update runs from the next cold start.</li></ul> |
| D2 | **Runtime version policy `fingerprint`.** <ul><li>The runtime version is a hash of the native layer: native dependencies, config plugins and native config.</li><li>An update reaches only builds whose hash is identical, so it never runs on a build that lacks a native module it calls.</li><li>`appVersion` is rejected: two TestFlight builds of 1.1.0 with different native code would share a runtime.</li><li>Consequence: any native change (a module, a plugin or its options, an SDK bump, a native `app.json` field) starts a new runtime that only a new build serves.</li></ul> |
| D3 | **Channels in `eas.json`.** <ul><li>Add `"channel": "production"` on `build.production` and `"channel": "staging"` on `build.testflight`. `staging` matches the TestFlight group (KB `testflight-builds-told-apart-by-group`).</li><li>The pairs are fixed: channel `staging` ↔ EAS environment `preview` ↔ the staging Supabase project; `production` ↔ `production` ↔ the production project.</li><li>The dev client gets no channel. Debug builds load JavaScript from Metro and ignore updates.</li></ul> |
| D4 | **No app code.** Nothing imports `expo-updates`: no "restart to update" prompt, no manual check, no update id on Account. Web and jest are untouched. Any of these is a separate request. |
| D5 | **iOS only.** Every EAS build to date is iOS (`eas build:list`), so exports and publishes pass `-p ios` / `--platform ios`. An Android release adds `android` to the script then. |
| D6 | **`scripts/publish-update.mjs` is the only documented way to publish.** Details in "The publish script" below. |
| D7 | **Rollback and rollout go in the README, not the script.** All within one channel, `-p ios`: <ul><li>`eas update:rollback <group id>` republishes the group before it, or the embedded bundle if there is none.</li><li>`eas update:roll-back-to-embedded --channel <c>`.</li><li>A partial rollout: the script's `--rollout`, then `eas update:edit <group id> --rollout-percentage <n>` to widen it, or `eas update:revert-update-rollout --group <group id>` to undo it.</li></ul> `eas update:republish` across channels: never (first bullet of the section above). Every command here was checked in `--help` on eas-cli 25.1.1. |
| D8 | **Privacy pages, `site/free/privacy.md` and `site/free/pl/privacy.md`.** Details in "Privacy pages" below. |
| D9 | **README.** New `### Over-the-air updates` after `### TestFlight builds`, before `## Checks`, covering: <ul><li>what an update can carry (anything in the JS bundle: screens, logic, Lingui catalogs, images) and what needs a build (D2's list);</li><li>the channel ↔ environment ↔ database table (D3);</li><li>the two npm scripts with an example;</li><li>never republish across channels, and why;</li><li>D7's commands;</li><li>a published update runs from the second cold start after it;</li><li>the dev client ignores updates;</li><li>`eas` runs only under nvm's Node 24.</li></ul> |
| D10 | **`ai/suggestions/ota-updates.md`:** one line under **Status**: "Became task 50 on 2026-11-29; `ai/tasks/50-ota-updates/` supersedes this where they differ." No other edit. |

## The publish script

`node scripts/publish-update.mjs <staging|production> --message "<text>" [--dry-run] [--rollout <1–100>]`.
npm scripts: `"update:staging": "node scripts/publish-update.mjs staging"` and
`"update:production": "node scripts/publish-update.mjs production"`, used as
`npm run update:staging -- --message "…"`. One file. How it re-enters itself inside `eas env:exec`
is the implementer's choice.

In order:

1. **Arguments.** Map the channel to its environment (D3). Read both Supabase refs from
   `supabase/config.toml`: the `project_id` under `[remotes.staging]` and under
   `[remotes.production]`. Never hard-code them. An unknown channel, a missing or empty
   `--message`, or a `--rollout` outside 1–100 exits 2 with the usage line.
2. **`eas` on PATH,** or exit 1 saying it runs only under nvm's Node 24 (KB
   `agent-shell-has-a-bare-path`).
3. **Production uploads come from a commit.** Unless `--dry-run`, `production` exits 1 when
   `git status --porcelain` is not empty, before any network call. `staging` may publish a dirty
   tree; step 2's test needs that. Every upload's message gets ` (<short HEAD hash>)` appended.
4. **Export.** Start from an empty `dist/`. Under `eas env:exec <environment>`, with every inherited
   `EXPO_PUBLIC_*` removed from the child's environment and `EXPO_NO_DOTENV=1`:
   - first assert `EXPO_PUBLIC_SUPABASE_TARGET === 'cloud'`, and that
     `EXPO_PUBLIC_SUPABASE_URL_CLOUD`, trailing slash ignored, is `https://<channel's ref>.supabase.co`;
   - then run `npx expo export --output-dir dist --dump-sourcemap --dump-assetmap --platform ios --clear`.
     These are the arguments eas-cli 25.1.1's `buildBundlesAsync` (`build/project/publish.js`)
     passes with `--clear-cache`.
5. **Bundle check** on the iOS bundle in `dist/`:
   - it must contain the channel's ref;
   - it must not contain the other channel's ref;
   - it must not contain `:54321`.

   The production ref is in every bundle (`PRODUCTION_URL` in `src/lib/supabaseTarget.ts`), so for
   `production` the check that counts is the staging ref being absent. A failure prints what was
   found, exits 1, and uploads nothing.
6. **`--dry-run` stops here,** printing the channel, the environment and the refs found.
7. **Production confirmation.** Print the channel, the environment, the commit and the message,
   then require the typed word `production`. Anything else, or no TTY, exits 1. There is no default
   yes: a prompt that defaults to yes has already fired at production under automation once.
8. **Upload:** `eas update --skip-bundler --input-dir dist --channel <c> --environment <e> -p ios
   --message "<m> (<hash>)" --non-interactive`, plus `--rollout-percentage <n>` when `--rollout`
   is given. `--environment` stays, because SDK 55+ requires it. The script never calls
   `eas update:republish`.

The upload path is first exercised in step 2. If `eas update --skip-bundler` rejects this export
there, stop and ask. Letting `eas update` bundle by itself would drop the check in item 5.

## Privacy pages

D8, in English and in Polish written to match the surrounding text:

- **Service providers:** add an **Expo** line. It delivers app updates. Each time the app starts, it
  asks Expo's servers whether newer app code exists. The request carries the device's operating
  system, the app's project and version, and a random token Expo uses to count installations
  (expo.dev/privacy-explained, 2026-11-02: "non-identifying information … the end-user's operating
  system, the developer's project ID, and a random token"). Expo also sees the device's IP address,
  as any server does.
- **Transfers:** Expo joins "Resend, Cloudflare and Google are US companies", with the Data Privacy
  Framework as its safeguard (P2).
- **Retention:** Expo publishes no period for update requests (checked 2026-11-29), so add no
  retention line unless P1's answer gives one. The log says so.
- The `[[TODO: publication date]]` lines stay; they are the owner's.
- `npm run site:build` must pass. Publishing is P4.

## Files

- `package.json`, lockfile: `expo-updates`, the two npm scripts.
- `app.json`: D1. `eas.json`: D3.
- `scripts/publish-update.mjs`: new.
- `README.md`: D9.
- `site/free/privacy.md`, `site/free/pl/privacy.md`: D8.
- `ai/suggestions/ota-updates.md`: D10.

## Verification

1. **Dry runs,** with nvm's Node 24 on PATH:
   - `node scripts/publish-update.mjs staging --message "dry run" --dry-run` exits 0 and finds the
     staging ref.
   - The same with `production` exits 0 and reports the staging ref absent.
   - Both run `eas env:exec`, which reads EAS variables and publishes nothing.
2. **Negative runs,** none of which reaches an upload:
   - with `EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://gvosanjceygakbubjfkv.supabase.co` exported in the
     shell, the production dry run still passes, so the stripping works;
   - no `--message`, or channel `prod`, exits 2;
   - `production` without `--dry-run` on this step's dirty tree exits 1 before any network call.
3. **Config:** `git diff app.json eas.json` shows exactly D1's two keys and D3's two channels.
   `npx expo config --type public` shows both keys.
4. **Local runtime:** record `eas fingerprint:generate -p ios --environment preview` in the log, for
   step 2 to compare.
5. `npm test`, `npm run typecheck`, `npm run kb:audit` and `npm run site:build` all pass. A KB check
   that fails goes to the librarian, not into an `ai/kb/` edit.
6. **The existing dev client** gets no rebuild in this step. Nothing imports `expo-updates`, so it
   should keep running; the log says this is unchecked. When convenient, the owner rebuilds it after
   `npx expo prebuild -p ios` (KB: `npm run ios` prebuilds only a missing `ios/`).

## Afterwards

Write `implementation-log-step-1.md`, ending in **KB candidates**: the table below, corrected to
what was done. Then run `/librarian deposit 50`.

| entry | change |
|---|---|
| native-build-toolchain | EAS: `expo-updates`, `fingerprint`, channels per profile, `update:configure` not run, the publish script; its `verify:` could assert both channels |
| supabase-target-picked-at-runtime | an update bundle carries its environment's cloud pair, so never republish across channels; `eas update --environment` sets `EXPO_NO_DOTENV`; `--clear` on every export. A new gotcha entry may fit this better: the librarian decides |
| testflight-builds-told-apart-by-group | channel `staging` on `testflight`, and from build 11 on an update can change a TestFlight build after upload |
| site-pages-markdown-conventions | Expo among the processors, if the librarian keeps the processor list there |
