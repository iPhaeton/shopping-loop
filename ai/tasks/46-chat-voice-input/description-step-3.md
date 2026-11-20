# Task 46, step 3 — Voice in every language

The requests and decisions are in [description-step-1.md](description-step-1.md). **This step needs step 2.**
**It spends money: run nothing paid without the owner's go-ahead, and the owner runs paid commands in their own
terminal** ([translation-workflow](../../kb/entries/translation-workflow.md)).

## What

1. **Step 2's Lingui messages**, through the usual loop: `i18n:extract`, `scripts/translate.mjs --dry-run` for the price,
   the paid run on the owner's word, `i18n:compile`, commit the compiled catalogs. If task 36 step 9 (the chat's own
   strings) has not run yet, offer the owner one run for both.
2. **The two iOS permission prompts in all 21 locales.** iOS shows them in the device's language. Today they are English
   in `app.json`'s plugin config. Expo localizes Info.plist strings through the app config's `locales` map. Read SDK 57's
   localization guide for the file shape before writing any. Use the same 21 tags as `expo-localization`'s
   `supportedLocales` in [app.json](../../../app.json).
   - **Proposed, so the existing pipeline translates them:** hold both strings as Lingui messages in the app catalog, with
     comments saying who reads them (iOS's permission alert), that `ShoppingLoop` and "Apple" stay as written, and the
     length. A script beside [scripts/build-email.mjs](../../../scripts/build-email.mjs) writes the `locales` files from the
     compiled catalogs, with a `--check` mode that `npm run i18n:check` runs, as it does for the email.
   - `sr-Latn` comes from `sr-Cyrl` as everywhere else.
   - Settle the mechanism with the owner before building it.
3. A new dev client build (owner), since the Info.plist changes.

## Done when

- No empty `msgstr` remains for step 2's messages, and `npm run i18n:check` passes, the permission strings' check
  included.
- `npm test`, `npm run typecheck` and `npm run rules:check` pass.
- The owner has seen the Polish prompts on the iPhone 13.
- `implementation-log-step-3.md` records the run's cost, the mechanism, and what was checked on the phone.
