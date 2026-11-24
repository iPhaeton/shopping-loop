import { msg } from '@lingui/core/macro';

/**
 * The reasons iOS's own permission alerts show under their titles, the first time the Microphone in
 * the AI assistant chat is tapped (task 46 step 3). iOS reads them from `Info.plist`, never from the
 * app's JavaScript, so a language reaches them only through that language's `InfoPlist.strings`.
 *
 * Nothing imports this module. `npm run i18n:extract` reads it into the app catalog
 * (`lingui.config.ts`), `scripts/translate.mjs` translates it with the app's messages and glossary,
 * and `scripts/build-native-locales.mjs` writes `native-locales/<tag>.json` and app.json's `locales`
 * and English from the catalogs, which prebuild turns into each `<tag>.lproj/InfoPlist.strings`. A
 * message's `context` is its `Info.plist` key, which is how the generator finds it.
 *
 * A change here reaches a phone only through a prebuild and a new native build.
 */
export const permissionPrompts = [
  msg({
    context: 'NSMicrophoneUsageDescription',
    comment:
      "iOS's permission alert: the reason shown under iOS's own question whether ShoppingLoop may use the microphone. Shown once, the first time the person taps the Microphone in the AI assistant chat. Plain text, one paragraph, no line breaks. Keep ShoppingLoop as written. No length limit: about as long as the English.",
    message:
      'ShoppingLoop uses the microphone only while you speak to the AI assistant, to turn what you say into a message.',
  }),
  msg({
    context: 'NSSpeechRecognitionUsageDescription',
    comment:
      "iOS's permission alert, right after the microphone one: the reason shown under iOS's own question whether ShoppingLoop may use speech recognition. Plain text, one paragraph, no line breaks. Keep Apple as written: the company, whose servers may receive the recording. Call speech recognition what iOS calls it in this language. No length limit: about as long as the English.",
    message:
      "Apple's speech recognition turns what you say to the AI assistant into text. To do this, your recording may be sent to Apple.",
  }),
];
