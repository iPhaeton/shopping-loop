# Step 3 — implementation log: voice in every language

Spec: [description-step-3.md](description-step-3.md). Done 2026-11-24/25 on `feat/ai-chat-voice`, from `5ca9717`.
Procedure: [translation-workflow](../../kb/entries/translation-workflow.md). Paid run by the owner, in their terminal.
Verified by tests and checks, by `plutil -lint` of the prebuilt strings files, and on the iPhone 13 by the owner
(Polish). Nothing committed.

User requests and answers, verbatim, in order:

1. "Implement step 3"
2. Mechanism (asked before building, as the spec requires): first "Explain the issue", then **"App catalog + script
   (Recommended)"**. Plan approved as written.
3. "Done" (the paid run).
4. "All checks are fine. The cost is unknown." (the Polish prompts on the phone)

## Part 1: step 2's messages, already translated

Nothing to run. Task 36 step 9's paid run (`5ca9717`, $1.57; [its log](../36-ai-chat/implementation-log-step-9.md)
§ The run) came after step 2's `788cb4c`. `translate.mjs` sends every empty `msgstr`, so it translated task 46's voice
messages with the chat's. Before this step: 0 empty `msgstr` in all 20 shipped catalogs (`pseudo` is always empty).

## Part 2: the iOS permission prompts

**The problem.** The reasons under iOS's own microphone and speech-recognition alerts are `Info.plist`'s
`NSMicrophoneUsageDescription` and `NSSpeechRecognitionUsageDescription`. They are set from the `expo-speech-recognition`
plugin's `microphonePermission` and `speechRecognitionPermission` options, and they were English on every phone. iOS
takes another language only from that language's `<tag>.lproj/InfoPlist.strings`.

**What Expo 57 does.** Read in the guide (docs.expo.dev/guides/localization, § Translating app metadata) and in
`@expo/config-plugins` 57.0.9 (`build/utils/locales.js`, `build/ios/Locales.js`, `build/android/Locales.js`):

- app.json's `"locales": { "<tag>": "./file.json" }` points each language at a file shaped `{ "ios": { key: value },
  "android": { … } }`.
- At prebuild, `ios` entries go to `ios/ShoppingLoop/Supporting/<tag>.lproj/InfoPlist.strings`, added to the Xcode
  project as resources.
- The guide asks for `ios.infoPlist.CFBundleAllowMixedLocalizations: true`.
- **`writeStringsFile` writes `key = "value";` and escapes nothing.**
- Android writes `res/values-b+<tag>/strings.xml` for every entry, even one with no `android` keys.

### The mechanism (owner's choice: app catalog + script)

- **[native-locales/permissions.messages.ts](../../../native-locales/permissions.messages.ts)** holds two `msg()`
  messages, step 2's English word for word, as `supabase/templates/otp-code.messages.ts` holds the email's.
  - `context` is the `Info.plist` key.
  - The comments tell the model where iOS shows each text. Plain text, no line breaks, no length limit (about as long as
    the English). ShoppingLoop and Apple are kept as written; speech recognition goes by iOS's own name for it.
  - Nothing imports the file. [lingui.config.ts](../../../lingui.config.ts) adds it to the app catalog's `include`, so
    `translate.mjs` treats it with the app's rules and glossary (`assistant`, `AI`).
  - The two strings ride unused in the compiled app catalogs.
- **[scripts/build-native-locales.mjs](../../../scripts/build-native-locales.mjs)**, beside `build-email.mjs`, with
  pure helpers in [scripts/native-locales/render.mjs](../../../scripts/native-locales/render.mjs). It reads the `.po`
  files with `readCatalog` (`en` takes the source) for the 21 tags of `shippedLocales` (= `LOCALES` =
  `supportedLocales`), and writes:
  - `native-locales/<tag>.json` for each language with both prompts translated. A language with either missing is
    left out (warning), so iOS shows it the English, and a stale file is removed.
  - In app.json, `expo.locales` in `LOCALES` order, placed after `plugins`, and **the plugin's two English options**.
    The messages file is the one source of the English. app.json was byte-identical to `JSON.stringify(…, null, 2) +
    '\n'`, so it is rewritten that way.
  - Values are escaped for `.strings` (`\`, `"`, newline) by `stringsValue`, because Expo's writer does not escape.
  - It refuses a `…UsageDescription` context missing from `PROMPTS`, and an English catalog lacking a prompt.
  - `--check` fails if any output would change. [package.json](../../../package.json)'s `i18n:check` runs it third.
- app.json also gains `ios.infoPlist.CFBundleAllowMixedLocalizations: true`, by hand. It follows the guide; the
  template-made `Info.plist` already had it.

## The run

- After `npm run i18n:extract`: 435 messages, 2 missing in each of the 20 non-English catalogs.
- The owner ran `node scripts/translate.mjs --catalog app` (dry run first, as asked).
- **Cost: unknown.** The owner did not read it. It covered 2 messages × 19 locales.
- Result: 38 translations and sr-Latn's 2 transliterated, 0 empty `msgstr`. The diff of the 20 `.po` files is additions
  only, so no existing translation changed and every kept-on-purpose one is untouched. No `--force`, no review.
- Read all 40:
  - ShoppingLoop and Apple are kept (hu inflects "Apple-höz").
  - The glossary's words are used: de "KI-Assistent", fr/it "assistant(e) IA", pl "asystent AI", sl "pomočnik UI",
    hu "MI-asszisztens", sr "ВИ асистент", be "ШІ-памочнік", ru "ИИ-ассистент"…
  - Each locale uses its glossary form of address (pl informal with "Twoje", as 16 other pl messages; ru capitalised
    "Вы"; cs formal).
  - No `"`, `\` or line break anywhere; fr/it use the typographic apostrophe.
  - No hand edits.
- `node scripts/build-native-locales.mjs`: 21 files, app.json `locales` with 21 entries.

## Native project

- `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo prebuild --platform ios --no-clean --no-install` (agent, no build). It
  wrote 21 `Supporting/<tag>.lproj/InfoPlist.strings` and added 84 references to them in the pbxproj.
- `plutil -lint` passes all 21. `Info.plist` keeps the English and `CFBundleAllowMixedLocalizations`. `knownRegions`
  stays `en, Base`; it does not affect which `.lproj` iOS picks.
- Owner: deleted the app (iOS asks once per install), ran `pod install`, then `npm run ios -- --device`, and set
  Settings → Apps → ShoppingLoop → Language to Polski. Opening Chat and tapping the Microphone gave **both alerts in
  Polish**: "All checks are fine."

## Verification

- `npm run i18n:check`: PASS sync, compiled, email, and the new "permission prompts" (20 languages besides English).
- `npm test`: 93 suites, 2,503 tests.
  - New: [render.test.ts](../../../scripts/native-locales/render.test.ts), 11 tests covering escaping, the file shape,
    `locales` order and placement, the plugin's English, a half-translated language left out, unknown or missing keys
    refused, and both prompts found in every shipped catalog.
  - Changed: [po.test.ts](../../../scripts/translate/po.test.ts) now counts 13 messages with a context, not 11.
- `npm run typecheck`: clean. `npm run rules:check`: 0 to fix.
- `npx expo config --type public` resolves `locales` and the Info.plist keys.

## Unverified

- The other 19 languages' alerts on a phone. Only Polish was looked at.
- Whether an iPhone set to Serbian picks `sr-Cyrl.lproj`/`sr-Latn.lproj`. The names match `CFBundleLocalizations`.
- Android: the 21 empty `values-b+<tag>/strings.xml` Expo now writes. No Android prebuild or build ran.

## KB

One hand-off to `kb-writer`.

- **New: [ios-permission-alerts-are-translated-by-a-generator](../../kb/entries/ios-permission-alerts-are-translated-by-a-generator.md).**
  It covers:
  - the mechanism, the owner's choice;
  - app.json's generated English and its `JSON.stringify` formatting;
  - running the generator after a translate run;
  - `PROMPTS`, and a prebuild plus a new build for any change;
  - Expo's unescaped `writeStringsFile`;
  - the lproj names and the Polish-only phone check;
  - Serbian and Android, unverified.

  It is `indexed: false` because the index is over its word budget, and is reached from translation-workflow's
  `related:`.
- **Updated: [translation-workflow](../../kb/entries/translation-workflow.md).** `i18n:check` has three parts, and its
  `verify:` grep was fixed to match.
- **Updated: [phone-is-the-product](../../kb/entries/phone-is-the-product.md).** Step 3's alerts are checked in Polish
  only.
- **Dropped by the writer:**
  - `CFBundleAllowMixedLocalizations`, which app.json states;
  - the 13-contexts test count, which fails loudly by itself;
  - the unknown cost, which leaves nothing to record.
- After the hand-off: `npm run kb:check` reports 0 errors and 4 over-budget warnings, all there before.

## Next

Step 4: the privacy pages in `site/free` (EN + PL), on what voice sends where.
