---
id: native-build-toolchain
title: A native dev build works end to end on both platforms — `npm run ios`/`npm run android` build it, not Expo Go; `pod install` needs a UTF-8 locale, and after a `--no-clean` prebuild you run it yourself
type: environment
status: current
tags: [environment, verification, expo, ios, android, java, xcode, cocoapods, signing, apple-developer]
sources: [README.md, ai/marketing/app-naming-candidates.md, app.json, package.json, ai/suggestions/social-sign-in.md, ai/suggestions/otp-biometric-auth.md, ai/tasks/1/implementation-log-step-1.md, ai/tasks/2/implementation-log-step-2.md, ai/tasks/3/implementation-log-step-1.md, ai/tasks/5-supabase-cloud/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-2.md, ai/tasks/13-google-sign-in/plan-step-1.md, ai/tasks/13-google-sign-in/implementation-log-step-1.md, ai/tasks/13-google-sign-in/implementation-log-step-2.md, ai/tasks/20-ux/implementation-log-step-1.md, ai/tasks/21-expo-sdk-57/implementation-log-step-1.md, ai/docs/xcode-27-report-2026-09-27.md, ai/tasks/22-sticky-headers/implementation-log-step-2.md, ai/tasks/20-ux/implementation-log-step-5.md, ai/tasks/20-ux/implementation-log-step-6.md, ai/tasks/24-search-and-sort/implementation-log-step-3.md, ai/tasks/26-apple-sign-in/implementation-log-step-2.md, ai/tasks/26-apple-sign-in/implementation-log-step-3.md, b15d384, 9421c3c, ai/tasks/28-invitations/implementation-log-step-3.md, 5ab9b85, ai/tasks/28-invitations/implementation-log-step-4.md, 0508f98, ai/tasks/29-languages/implementation-log-step-1.md, 3a8145b, ai/suggestions/app-store-release-free.md, ai/tasks/33-release-build/implementation-log-step-1.md, 0c7b7d1, ai/tasks/33-release-build/implementation-log-step-2.md, eas.json, ai/tasks/35-testflight-staging/implementation-log-step-1.md, ai/tasks/35-testflight-staging/implementation-log-step-3.md, ai/tasks/47-invite-by-email/implementation-log-step-1.md, 136704c, ai/tasks/50-ota-updates/implementation-log-step-1.md, ai/tasks/50-ota-updates/implementation-log-step-2.md]
last_verified: 2026-11-30
verify: xcode-select -p | grep -q Xcode.app && xcrun simctl list devices available | grep -q 'iPhone 18 Pro (' && test -x ~/Library/Android/sdk/platform-tools/adb && test -x ~/Library/Android/sdk/emulator/emulator && test -x /opt/homebrew/bin/pod && grep -q '"expo-dev-client"' package.json && test "$(node -p "require('./app.json').expo.ios.bundleIdentifier")" = com.shoppingloop.app && test "$(node -p "require('./app.json').expo.android.package")" = com.shoppingloop.app && grep -q '"android": "expo run:android"' package.json && grep -q '"ios": "expo run:ios"' package.json && test -x /opt/homebrew/opt/openjdk/bin/java && /opt/homebrew/opt/openjdk/bin/java -version 2>&1 | grep -qE '"(1[7-9]|[2-9][0-9])' && (! test -f android/app/build.gradle || grep -q "storeFile file('debug.keystore')" android/app/build.gradle) && defaults read com.apple.dt.Xcode IDEProvisioningTeamByIdentifier | grep -q 'teamID = YZ75T58P4Z;' && security find-identity -v -p codesigning | grep -q '"Apple Development: ' && grep -q 'return !_env.env.CI;' node_modules/expo/node_modules/@expo/cli/build/src/start/server/metro/instantiateMetro.js && grep -q 'if (!_fs().default.existsSync(_path().default.join(projectRoot, platform))) {' node_modules/expo/node_modules/@expo/cli/build/src/run/ensureNativeProject.js && env -u LANG -u LC_ALL -u LC_CTYPE /opt/homebrew/opt/ruby/bin/ruby -e 'exit(Encoding.default_external == Encoding::UTF_8 ? 1 : 0)' && test -x ~/.nvm/versions/node/v24.11.0/bin/eas && node -e "const e=require('./app.json').expo, j=require('./eas.json'), i=e.ios, l=e.plugins.find(x=>Array.isArray(x)&&x[0]==='expo-localization')[1].supportedLocales; process.exit(i.supportsTablet===false&&i.config&&i.config.usesNonExemptEncryption===false&&e.extra.eas.projectId==='05e0f82d-6f00-4175-96bd-fd5991c7a0e4'&&e.owner==='ilya_bohaslauchyk'&&j.cli.appVersionSource==='remote'&&j.build.production.environment==='production'&&j.build.production.autoIncrement===true&&j.build.production.channel==='production'&&j.build.testflight.channel==='staging'&&!(i.infoPlist&&i.infoPlist.CFBundleLocalizations)&&JSON.stringify(l.ios)===JSON.stringify(l.android)?0:1)"
related: [expo-sdk-version, ios-device-build-skips-provisioning-flags, ios-scene-support-is-opt-in, supabase-local-stack, supabase-target-picked-at-runtime, shoppingloop-is-the-visible-name-only, suggestions-are-proposals, expo-crypto-undefined-under-jest, scope-boundaries, google-native-signin-library-gaps, maestro-drives-the-native-ui, dev-client-draws-over-the-app, phone-is-the-product, theme-reaches-native-surfaces, jest-cold-cache-timeouts, app-icon-pngs-are-rendered-by-hand, easignore-replaces-git-ignores, testflight-builds-told-apart-by-group, agent-shell-has-a-bare-path, dropbox-ignores-claude-worktrees, ios-permission-alerts-are-translated-by-a-generator, ota-updates-publish-through-the-script]
---

**`npm run ios` and `npm run android` do not boot Expo Go** — `expo run:*` builds and installs the
native dev client, where visual sign-off happens ([phone-is-the-product](phone-is-the-product.md)).

| target | command | what backs it |
|---|---|---|
| web | `npm run web` | dev server at http://localhost:8081; Playwright MCP is allowlisted for driving it |
| iOS simulator, dev build | `npm run ios -- --device "iPhone 18 Pro"` | **Xcode 27.0 with only the iOS 27.0 runtime** (26.x is deleted), CocoaPods 1.17.0 (`brew install cocoapods`, `/opt/homebrew/bin/pod`, off an agent shell's PATH ([agent-shell-has-a-bare-path](agent-shell-has-a-bare-path.md)); system Ruby 2.6.10 is too old). The phones are the iPhone 18 Pro, 18 Pro Max, Air and 17. The 18 Pro holds a Debug dev client the user built on 2026-10-13, with `expo-localization`, and is the one prepared for Maestro. The 18 Pro Max has not been run |
| Android emulator, dev build | `npm run android` | SDK, platform-tools, emulator, one AVD (`Pixel_10`, API 37, arm64 Google Play); last built on SDK 57 on 2026-09-27, so **the installed dev client predates `expo-blur`, `expo-splash-screen`, `expo-localization` and `expo-speech-recognition`**, and in task 24 step 3 it booted but never brought up a JS target — **rebuild it before any Android check** |
| Expo Go | — | **cannot run this app on any SDK** since task 13: `src/lib/googleSignIn/index.ts` loads a native module Expo Go lacks |
| physical device | `npm run ios -- --device` | signed with the paid team below. One iPhone 13 ("iPhone (153)", iOS 27.0.1) is registered. **Since 2026-11-30 it runs TestFlight build 11, not the dev build**, until the owner reinstalls the dev client by the `xcodebuild` below; on the dev build its Supabase is whatever the Metro serving it picks ([supabase-target-picked-at-runtime](supabase-target-picked-at-runtime.md)). A new device, entitlement or expired profile needs one hand-run `xcodebuild -allowProvisioningUpdates`, by the user ([ios-device-build-skips-provisioning-flags](ios-device-build-skips-provisioning-flags.md)) |

`ANDROID_HOME` (`~/Library/Android/sdk`) is exported from `~/.zshrc`. Reprobe devices (`adb devices`, `xcrun simctl list`) rather than trust a list here. UI: [maestro-drives-the-native-ui](maestro-drives-the-native-ui.md).
**Start Metro with no `CI` in its environment.** Under `CI=1` or `CI=true`, Expo CLI turns Metro's watcher off
("reloads are disabled"): no edit reaches the app, and a before/after made by swapping a file compares one
bundle with itself.

**`npm run ios`/`android` prebuild only when `ios/`/`android/` is missing** (`@expo/cli`'s
`ensureNativeProject.js`), so after an `app.json` edit (icon, plugin, key) they build and install the
old config with no error. Run `LANG=en_US.UTF-8
LC_ALL=en_US.UTF-8 npx expo prebuild --platform ios --no-clean` first. EAS Build prebuilds itself.

**iOS — what has cost a cycle:**

- **`pod install` needs a UTF-8 locale.** CocoaPods 1.17.0 runs on Homebrew Ruby 4.0.7, and with no
  locale it crashes in `cocoapods/config.rb` with `Unicode Normalization not appropriate for
  ASCII-8BIT (Encoding::CompatibilityError)`. An agent shell may have no `LANG`; it is commented
  out at `~/.zshrc:82`. Prefix `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8` to `pod install`,
  `npx expo prebuild` and `npm run ios`, all of which run it.
- **In SDK 57, `npx expo prebuild` cleans by default**; `--no-clean` keeps the folders. A
  `--no-clean` prebuild does not reinstall pods: `Podfile.lock` kept old module paths and lacked
  the new one. Run `cd ios && pod install` before `npm run ios`.
- **`npm run ios` can die at "Opening … on <simulator>" and take Metro with it** (`simctl openurl`
  times out, error 60, yet the link arrives). Start Metro yourself with `npx expo start --dev-client`,
  then send the link again or run `open-app.yaml`.
- **Xcode 27 has no `Simulator.app`** — `open -a Simulator` finds nothing.
  `/Applications/Xcode.app/Contents/Applications/DeviceHub.app` replaces it, and `@expo/cli` 57.0.27+ opens that; while it runs, the simulator shows no software keyboard
  ([maestro-drives-the-native-ui](maestro-drives-the-native-ui.md)). Xcode 27 rejects pod targets
  below iOS 15, and `expo-modules-autolinking`'s post-install hook raises them. The app targets 16.4.
- **The built `.app` lands in Xcode's DerivedData**, not `ios/build`, and `xcrun simctl install` puts it on another simulator with no rebuild:
  `~/Library/Developer/Xcode/DerivedData/ShoppingLoop-*/Build/Products/Debug-iphonesimulator/ShoppingLoop.app`.
- **Sign in with Apple's entitlement** comes from `ios.usesAppleSignIn` and its plugin. A simulator must be
  signed in to an Apple Account (Settings); a device needs a profile with it (the iPhone 13's ends 2027-10-06).

**Android.** `npm run android -- --no-bundler` builds against the Metro that `npm run ios` already
started. **The Android Gradle Plugin needs Java 17+, and plain `java` resolved to 11** —
`/usr/libexec/java_home` registers only Homebrew's `openjdk@11`, though the unversioned `openjdk`
(Java 23) sits at `/opt/homebrew/opt/openjdk`. `~/.zshrc`, after the `ANDROID_HOME` block, exports
`JAVA_HOME="/opt/homebrew/opt/openjdk"` and puts `$JAVA_HOME/bin` first on `PATH`. Maestro needs the same Java. The `verify:` probes that path, as the audit's `/bin/sh` skips `~/.zshrc`.

**What is set up:**

- **A paid Apple Developer Program membership** since 2026-10-04 — individual team "ILYA
  BOHASLAUCHYK", ID `YZ75T58P4Z`. Xcode is signed in to it (paid, not a free personal team), the
  keychain holds a valid "Apple Development" identity, and the generated `ios/` project already
  carries `DEVELOPMENT_TEAM = YZ75T58P4Z`. Nothing in a store waits on the account.
- **[`app.json`](../../../app.json)'s `ios.bundleIdentifier` and `android.package`, both
  `com.shoppingloop.app`** — reverse-DNS of the `shopping-loop.com` domain the project controls,
  hyphen dropped because Android package segments must be Java identifiers. A separate decision from
  [shoppingloop-is-the-visible-name-only](shoppingloop-is-the-visible-name-only.md).
- **The 21 language tags live in `expo-localization`'s `supportedLocales.ios` and `.android`**; a
  new one goes in both. The plugin overwrites iOS's `CFBundleLocalizations`, so `app.json` keeps no
  copy; `expo.locales` is generated ([why](ios-permission-alerts-are-translated-by-a-generator.md)). A dev client built before a tag lacks it. **The iOS tags are unverified**.
- **`ios/` and `android/`** exist from `npx expo prebuild`, gitignored and regenerable — still the
  managed workflow, scene wiring included ([ios-scene-support-is-opt-in](ios-scene-support-is-opt-in.md)).
  `ios/` was prebuilt on 2026-10-20 with the real icon and the release keys (iPhone-only
  `TARGETED_DEVICE_FAMILY = "1"`, which `expo config --type introspect` never shows); `android/`
  dates from 2026-09-29 and still has Expo's template icon. iPads run the app in compatibility
  mode, so the site terms' "iPhone or iPad" line stays.
- **The debug keystore survives `prebuild --clean`**, though `build.gradle` suggests otherwise.
  Debug builds are signed with the project-local, gitignored `android/app/debug.keystore`, whose
  SHA-1 the Google Cloud OAuth Android client is registered against (MD5
  `4d3dbe5438b4d52b2707d5c039d09afb`). Back it up before a clean prebuild; if one regenerates it,
  re-read the SHA-1 with `keytool -list -v` and update the Console.

**Disk, memory and load are the machine's limits.** The disk runs nearly full (5–17 GB free; one
Android build hit 205 MB and hung Docker until a reboot) — `df -h /System/Volumes/Data` before a
native build, and free only what the session made. The repo is in Dropbox with nothing excluded but
`.claude/worktrees/` ([why](dropbox-ignores-claude-worktrees.md)) (the user's call): re-syncing a
clean prebuild (~2 GB) held the load at 25–120 for hours. Check `uptime`.

**Agents do not build the iOS dev client on this 8 GB Mac — the user does.** One agent `expo run:ios` drove the load to 160 and the Mac had to be restarted. The
simulator beside Docker thrashes too: at Docker's default 4.1 GB the XCUITest driver timed out and
the Docker VM crashed once (`npx supabase stop && npx supabase start` revived it); at 2.5 GB, load 140–220. **Lowering Docker alone is not enough.** Under that load `simctl`
calls hang over a minute at 0% CPU while `simctl bootstatus` answers — the machine, not the app.

**Proven on a device:** native Google sign-in on Android's `Pixel_10` against local (task 13); on
iOS 27, OTP sign-in against local (Maestro reading Mailpit) and every screen. A completed Google
sign-in on iOS is not recorded ([google-native-signin-library-gaps](google-native-signin-library-gaps.md)).
**Still absent:** a device Release build, for cold-start frames ([theme-reaches-native-surfaces](theme-reaches-native-surfaces.md)), and a production sign-in from any device ([supabase-local-stack](supabase-local-stack.md)).

**EAS.** `eas-cli` 25.1.1 is at `~/.nvm/versions/node/v24.11.0/bin/eas` — only on Node 24's PATH — logged in
as Expo account `ilya_bohaslauchyk` (Owner). `eas init` has run: `app.json` holds `extra.eas.projectId` and
`owner`. **Review `app.json`'s diff after any eas-cli command that writes it** (`eas init`, its owner/slug
sync): `modifyConfigAsync` writes back the config as evaluated with plugins, and so baked the plugin's
`CFBundleLocalizations` into it once, which is why `eas update:configure` never ran. `expo-updates` ~57.0.29
is an auto plugin (in `@expo/prebuild-config`): installing it leaves `app.json` alone. `eas.json`'s two
build profiles, `production` and `testflight` (EAS `preview`, staging), share one build number
([how](testflight-builds-told-apart-by-group.md)) and set the update channels
([OTA](ota-updates-publish-through-the-script.md)). EAS's two environments hold three plaintext
`EXPO_PUBLIC_SUPABASE_TARGET=cloud`, `…_URL_CLOUD`, `…_ANON_KEY_CLOUD` (`eas env:list <env>`, not the repo):
`production` names the production project since 2026-10-23, `preview` staging
([supabase-local-stack](supabase-local-stack.md)). Set one with `eas env:set <env> --name … --value …
--visibility plaintext --non-interactive` — 25.1.1 deprecates `env:update`. The upload is filtered by
`.easignore` alone ([why](easignore-replaces-git-ignores.md)). **The first EAS build (2026-10-21) made the
distribution certificate and profile all builds reuse.** EAS's `sdk-57` image: Node 22.23.1 (Lingui 6's ESM
loads, no `node` pin), Xcode 26.6, not 27. **`verify:`** asserts presence, EAS config, release keys, locale
lists, and three behaviours (`CI`, prebuild only if missing, Ruby's non-UTF-8 fallback — once gone, drop the
locale bullet). Trust it over README.
