---
id: ios-permission-alerts-are-translated-by-a-generator
title: iOS's microphone and speech-recognition alert texts come from Info.plist, so they are translated through the app catalog and generated into native-locales/ and app.json, and reach a phone only by prebuild and a new native build
type: decision
status: current
tags: [i18n, ios, voice, expo, tooling]
sources: [ai/tasks/46-chat-voice-input/implementation-log-step-3.md, native-locales/permissions.messages.ts, scripts/build-native-locales.mjs, scripts/native-locales/render.mjs, scripts/native-locales/render.test.ts]
last_verified: 2026-11-25
verify: node -e "process.exit(require('./app.json').expo.ios.infoPlist.NSPhotoLibraryUsageDescription ? 0 : 1)" && grep -q 'import Photos' node_modules/expo-file-system/ios/Legacy/FileSystemHelpers.swift && grep -q 'build-native-locales.mjs --check' package.json && node scripts/build-native-locales.mjs --check && grep -q 'native-locales/permissions.messages.ts' lingui.config.ts && grep -q "replace(/\\\\\\\\/g" scripts/native-locales/render.mjs
related: [translation-workflow, lingui-message-conventions, voice-input-is-one-seam-over-platform-recognizers, native-build-toolchain, phone-is-the-product]
indexed: false
---

The reasons iOS shows under its own microphone and speech-recognition alerts
(`NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`) are read from `Info.plist`,
never from JS, so Lingui cannot reach them at runtime. The owner decided on 2026-11-24 ("App catalog +
script") to translate them through the app catalog.

**Source.** Two `msg()` messages in `native-locales/permissions.messages.ts`, each `context` an
Info.plist key. Nothing imports the file; `lingui.config.ts`'s `include` puts it in the app catalog, so
`scripts/translate.mjs --catalog app` translates them with the app's rules and glossary.

**Generator.** `node scripts/build-native-locales.mjs` (pure helpers in
`scripts/native-locales/render.mjs`) writes:

- `native-locales/<tag>.json`, `{ "ios": { key: value } }`, for each of the 21 `LOCALES` whose two
  prompts are translated; a language left out falls back to English.
- app.json's `expo.locales` map (tag to `./native-locales/<tag>.json`).
- **The English in app.json's `expo-speech-recognition` plugin options** (`microphonePermission`,
  `speechRecognitionPermission`). Those two strings are generated: edit the messages file, never app.json.

app.json is rewritten as `JSON.stringify(config, null, 2) + '\n'`; a hand edit that formats it any other
way fails `npm run i18n:check` (which now ends in `build-native-locales.mjs --check`) until the script
is re-run. After a `translate.mjs` run that touches the prompts, run the generator (free);
`translate.mjs` compiles but does not run it. A new usage-description key needs a row in `PROMPTS` in
`render.mjs`, which refuses any `…UsageDescription` context it does not know.

**Gotcha: no escaping.** Expo's `writeStringsFile`
(`node_modules/@expo/config-plugins/build/ios/Locales.js`, 57.0.9) writes `key = "value";` as is, so a
`"` or `\` in a translation would break `InfoPlist.strings` and the build. `stringsValue` in
`render.mjs` escapes `\`, `"` and newline before the value goes into the JSON.

**Reaching a phone.** Only `npx expo prebuild --platform ios` and a new native build: prebuild writes
`ios/ShoppingLoop/Supporting/<tag>.lproj/InfoPlist.strings` and adds them to the Xcode project. iOS
asks once per install, so to see an alert again delete the app. Lproj names are the `LOCALES` tags
(`pt-PT`, `sr-Cyrl`, `sr-Latn` too), matching `CFBundleLocalizations`.

**Unverified.** Checked on a phone only for Polish (iPhone 13, 2026-11-25, with the app's language set
per app in Settings); the other 19 languages' alerts are not. Whether an iPhone set to Serbian picks
`sr-Cyrl.lproj` or `sr-Latn.lproj` is unknown. Android: `withLocales` writes a
`res/values-b+<tag>/strings.xml` for every `locales` entry even with no `android` keys, so 21 files
with an empty `<resources>`; they should be harmless, but no Android build has run since.

**The exception: `NSPhotoLibraryUsageDescription`.** app.json's `expo.ios.infoPlist` holds it by hand,
English only ("ShoppingLoop does not use your photos and never asks for access to them."), outside the
generator and the catalog. The app never asks for photo access, so iOS never shows it. It exists because
App Store Connect rejected a `testflight` upload on 2026-11-25 ("Missing keys ... NSPhotoLibraryUsageDescription")
for a binary that links Apple's Photos framework. The only linker is `expo-file-system` 57.0.7, a
dependency of `expo` itself (legacy module, `import Photos`, for `ph://` URIs); `expo-speech-recognition`
links none. That version has been locked since 2026-09-27 and build 1 (2026-10-21) was accepted, so Apple's
check most likely tightened (unconfirmed). Do not remove the key as unused, and do not move it into
`permissions.messages.ts`: the owner chose English only on 2026-11-25, because the catalog route needs a
paid translation run, and until then `buildNativeLocales` drops any language missing a prompt, so all 20
languages would lose their translated microphone texts. `build-native-locales.mjs --check` leaves
`infoPlist` alone, so nothing else guards the key. The local `ios/` Info.plist lacks it until the next
prebuild; EAS prebuilds from app.json (`.easignore` excludes `/ios`), so the key reaches uploads.
