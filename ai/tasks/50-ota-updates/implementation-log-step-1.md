# Step 1 — implementation log: `expo-updates` configured, a checked publish script, README and privacy pages

Done 2026-11-30 on `feat/ai-chat-voice`, from `864ab7e`. `expo-updates` installed and configured, both
EAS build profiles have a channel, `scripts/publish-update.mjs` exists and passed both dry runs, and
the README and both privacy pages say what changed. No build, no prebuild, nothing published. No
`ai/kb/` edit, nothing committed.

## Owner answers (2026-11-29, while planning)

| question | answer |
|---|---|
| The description was written against `main` (1.1.0; its privacy wording; step 2's `src/components/StagingMarker.tsx`). Branch? | "Stay on feat/ai-chat-voice" |
| The spec adds Expo to the privacy pages as a provider and a US company only. Also a legal basis, and the on-device token? | "Add basis and on-device token (Recommended)" |

Consequences of the first answer, for steps 2 and 3 (their descriptions are not edited):

- The first build carrying `expo-updates` is **2.0.0** (`app.json` on this branch), not 1.1.0. The
  description's "Where this differs" bullet on 1.1.0 and step 2 D1's "1.1.0 unless the owner bumps
  it" assume `main`.
- Step 2 D3's file is `src/components/StagingMarker/index.tsx` here (the literal `STAGING` at line 33 on
  2026-11-30), not `src/components/StagingMarker.tsx`.
- This branch carries the AI chat, which `chatAvailable()` (`src/lib/supabaseTarget/index.ts`) shows
  on staging and hides on production. A production bundle from here contains the chat code, gated off.
- `main` still has no `expo-updates`. A store release cut from `main` before this branch merges
  cannot receive updates.

## What changed

- **`package.json`, `package-lock.json`:** `npx expo install expo-updates` wrote `~57.0.29`
  (installed 57.0.29, with `expo-eas-client` 57.0.5 and `expo-structured-headers` 57.0.1).
  `node_modules/expo/bundledNativeModules.json` pins `~57.0.23`: `expo install` takes the newer
  version from Expo's API. npm also moved two transitive packages: `@expo/plist` 0.8.1 → 0.8.2 and
  `brace-expansion` 5.0.9 → 5.1.2. `git diff --stat` after the install showed only those two files.
  `expo-updates` is in `versionedExpoSDKPackages` (`@expo/prebuild-config`'s auto plugins), so
  `autoAddConfigPluginsAsync` does not add it to `app.json`.
  The scripts `update:staging` and `update:production` were added.
- **`app.json`:** `runtimeVersion: { policy: 'fingerprint' }` and
  `updates.url: https://u.expo.dev/05e0f82d-6f00-4175-96bd-fd5991c7a0e4`. Nothing else.
  `eas update:configure` was not run.
- **`eas.json`:** `channel: production` on `build.production`, `channel: staging` on `build.testflight`.
- **`scripts/publish-update.mjs`:** new. It re-enters itself inside `eas env:exec` through an
  internal flag, `--export-inside-env-exec <channel>`, which is not in the usage line. Its pure parts
  are exported for jest, and `main()` runs only when the file is the entry point, as in
  `code-rules.mjs`.
- **`scripts/publish-update.test.ts`:** new, 22 cases (arguments, refs from `config.toml`, the
  stripped environment, the environment check, the bundle check).
- **`README.md`:** `### Over-the-air updates` between `### TestFlight builds` and `## Checks` (D9).
- **`site/free/privacy.md`, `site/free/pl/privacy.md`:** see below.
- **`ai/suggestions/ota-updates.md`:** D10's line under **Status**.

## Decisions taken beyond the description

- **The bundle check's "other channel's ref" applies to `production` only.** Read literally, a
  staging bundle must not hold production's ref. But `PRODUCTION_URL`
  (`src/lib/supabaseTarget/constants.ts`) puts it in every bundle, so the check could never pass. The
  description's own note says that for `production` the check that counts is staging's ref being
  absent. For `staging`, production's ref is printed as `found` and not judged. Staging's ref is in no
  source literal (`git grep` over `src`, `App.tsx`, `index.ts` and `app.json`), so finding it proves
  the inlined cloud address is staging's. Both dry runs printed every ref and the `:54321` result.
- **`exportEnvProblems` also requires `EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD` to be non-empty, and
  `EXPO_NO_DOTENV === '1'` inside the export.** The spec asks only for the target and the URL. Both
  additions only make the check stricter; the second makes the internal flag refuse to run outside
  `eas env:exec`.
- **The upload also runs with `strippedEnv`.** The upload command is item 8 as written. `--environment`
  makes eas-cli compute the fingerprint with the server-side variables, so the shell's `EXPO_PUBLIC_*`
  plays no part either way.
- **The bundle is found through `dist/metadata.json`'s `fileMetadata.ios.bundle`**
  (`_expo/static/js/ios/index-<hash>.hbc`), read as latin1. It is Hermes bytecode, whose ASCII
  strings are stored as plain bytes. Production's ref turning up in the staging bundle shows that the
  search works on `.hbc`. The `.hbc.map` beside it is not searched.
- **README rollback line has `-p ios`:** `eas update:rollback --help` defaults `-p` to `all`. Its group
  must be the latest on its branch (from the same help), which the README says.
- **Privacy pages (owner's choice):**
  - **What we collect:** a new "App update checks" entry after the technical-logs basis, so "these
    three" still means sessions, history and logs. It has its own `Legal basis:` line, Art. 6(1)(f),
    with a blank line above it.
  - **What the update check sends, from the installed source:** `FileDownloader.swift` sets
    `EAS-Client-ID`, `Expo-Platform`, `Expo-Runtime-Version`, `Expo-Current-Update-ID`,
    `Expo-Embedded-Update-ID`, `Expo-Recent-Failed-Update-IDs` and `Expo-Fatal-Error`, the last
    being the previous launch's fatal error, truncated to 1024 characters. The page names the error
    message; Expo's privacy-explained text doesn't mention it.
  - **Service providers:** a one-line Expo entry, in the style of the others. The details live in the
    new entry, not repeated.
  - **Transfers:** "Resend, Cloudflare, Google, Anthropic and Expo are US companies." This branch's
    sentence already names Anthropic. The Data Privacy Framework is implied, because only Anthropic is
    named as relying on SCCs (P2).
  - **Data stored on your device:** a paragraph for the downloaded update and the token.
    `expo-eas-client`'s `EASClientID.swift` keeps a random UUID in `UserDefaults` under
    `expo.eas-client-id`, created on first use, so signing out and deleting the account keep it and
    deleting the app removes it.
  - **No retention line:** Expo publishes no period (as the description says).
  - The `[[TODO` dates stay.

## Problems hit

None in the implementation. Harness notes:

- eas-cli prints "eas-cli@27.11.0 is now available … Proceeding with outdated version" on every call.
  25.1.1 was kept, since every flag here was checked against it.
- `eas fingerprint:generate` stores the fingerprint on expo.dev (it prints a link to it). That is a
  write to the EAS project, not to any build or channel.

## Verification

1. **Dry runs** (`PATH` with nvm's Node 24 first; each one ran `eas env:exec`, exported with `--clear`
   in about 16 s, and uploaded nothing):
   - `node scripts/publish-update.mjs staging --message "dry run" --dry-run` exited 0. Staging ref
     `gvosanjceygakbubjfkv` found, production ref found (`PRODUCTION_URL`), `:54321` absent. Bundle
     `index-c587bf9f09e7fda961d93657f18e76d0.hbc`.
   - The same for `production` exited 0. Staging ref absent, production ref found, `:54321` absent.
     Bundle `index-af42e21fb58ac53d0da20772cfd2c06c.hbc`.
   - `eas env:exec` reported loading `EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD`,
     `EXPO_PUBLIC_SUPABASE_TARGET` and `EXPO_PUBLIC_SUPABASE_URL_CLOUD` from `preview`.
2. **Negative runs:**
   - The production dry run with `EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://gvosanjceygakbubjfkv.supabase.co`,
     `EXPO_PUBLIC_SUPABASE_URL_LOCAL=http://127.0.0.1:54321` and `EXPO_PUBLIC_SUPABASE_TARGET=local`
     exported passed, with the **same bundle hash** (`af42e21…`) as without them, so the stripping
     works.
   - No `--message` exited 2, as did channel `prod` and `--rollout 0`.
   - `production --message …` without `--dry-run` on this step's dirty tree exited 1, listing the
     changed files, before any network call.
   - With `PATH=/usr/bin:/bin`, the script exited 1 with the nvm message.
   - `--export-inside-env-exec production` run outside `eas env:exec`, with staging's URL in the
     shell, exited 1 naming three problems and exported nothing.
3. **Config:** `git diff app.json eas.json` shows exactly the two keys and the two channels.
   `npx expo config --type public --json` gives `runtimeVersion {"policy":"fingerprint"}` and
   `updates {"url":"https://u.expo.dev/05e0f82d-6f00-4175-96bd-fd5991c7a0e4"}`.
4. **Fingerprint:** `eas fingerprint:generate -p ios --environment preview` gave
   **`52240b78c337f71583f004887f07e8ae2f6eb082`** on 2026-11-30, from this step's uncommitted tree
   over `864ab7e`. Step 2 compares its build against this with `eas fingerprint:compare`. Any native
   change before that build changes it.
5. **Checks:**
   - `npm test`: 96 suites, 2,681 tests pass.
   - `npm run typecheck` and `npm run rules:check` pass (0 to fix, 147 baseline entries).
   - `npm run kb:audit`: 0 errors, 10 warnings. Eight are "ground moved" on entries sourcing
     `app.json` or `package.json`, all from this step's uncommitted edits. Two are size warnings that
     predate this step: `coding-rules` and `edge-functions-local-dev-loop`.
   - `npm run site:build -- --draft` passes. The plain `npm run site:build` exits 1 only on the four
     `[[TODO: publication date]]` placeholders, which are the owner's (KB
     `site-pages-markdown-conventions`). That holds before this step too.
6. **Dev client:** not rebuilt. Nothing imports `expo-updates`, so it should keep running against
   Metro, but that is **unchecked**. When convenient, the owner rebuilds it after
   `npx expo prebuild -p ios`, since `npm run ios` prebuilds only when `ios/` is missing.
7. **Checked in eas-cli 25.1.1's source:**
   - `env:exec --non-interactive` spawns the command in a shell with `{...process.env, ...EAS vars}`
     and passes its exit status through.
   - eas-cli reads no `.env` for it.
   - `ensureRepoIsCleanAsync` blocks a dirty tree only under `requireCommit`, which `eas.json` doesn't
     set, so step 2's dirty-tree staging publish isn't blocked by eas-cli.
   - `ensureEASUpdateIsConfiguredAsync` writes nothing once `updates.url` and `runtimeVersion` are set.

Not exercised, as the description intends: the upload path (`eas update --skip-bundler`), which step 2
runs first, and the production confirmation prompt.

## KB entries written or changed

None. `/librarian deposit 50` follows.

## KB candidates

| entry | change |
|---|---|
| native-build-toolchain | EAS: `expo-updates` ~57.0.29 since task 50 step 1, `runtimeVersion` policy `fingerprint`, `channel` `production` on `build.production` and `staging` on `build.testflight`, `update:configure` deliberately not run (same `modifyConfigAsync` reason as `eas init`), `npx expo install expo-updates` leaves `app.json` alone because it is an auto plugin. `scripts/publish-update.mjs` is the only way to publish. Its `verify:` could assert both channels and `runtimeVersion.policy === 'fingerprint'`. Fingerprint `52240b78…` (preview) as of step 1. The first build with it will be 2.0.0 from `feat/ai-chat-voice`; `main` has none. |
| supabase-target-picked-at-runtime | An update bundle carries its environment's inlined cloud pair, so never republish across channels. `eas update --environment` sets `EXPO_NO_DOTENV`, but a shell `EXPO_PUBLIC_*` still beats EAS's inside `env:exec`, so the script strips them. `--clear` on every export. Every bundle holds `PRODUCTION_URL`, so "the other ref is absent" is checkable for production bundles only. A new gotcha entry may fit better; the librarian decides. |
| testflight-builds-told-apart-by-group | Channel `staging` on the `testflight` profile. From the first build carrying `expo-updates`, a TestFlight install can change after upload. |
| site-pages-markdown-conventions | Expo is among the processors (one-line provider entry plus an "App update checks" entry with its own Art. 6(1)(f) basis, and an on-device paragraph), if the librarian keeps the processor list there. |
| (new, environment) | What `expo-updates` 57.0.29 sends on each check and keeps on the device: the `FileDownloader.swift` headers above, including the previous fatal error, and the `UserDefaults` `expo.eas-client-id` UUID. These are what the privacy pages rest on; Expo's public text covers less. |
