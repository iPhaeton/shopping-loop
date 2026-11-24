/**
 * What `scripts/build-native-locales.mjs` writes: the reasons iOS's permission alerts show, in every
 * language, from the app catalog's messages in `native-locales/permissions.messages.ts`.
 *
 * Expo reads app.json's `locales` map (tag → JSON file) at prebuild and writes each file's `ios`
 * entries into `ios/<project>/Supporting/<tag>.lproj/InfoPlist.strings`. These functions are pure:
 * the script reads and writes the files.
 */

/** Each message's `context`, its `Info.plist` key, and the expo-speech-recognition option that sets its English. */
export const PROMPTS = [
  ['NSMicrophoneUsageDescription', 'microphonePermission'],
  ['NSSpeechRecognitionUsageDescription', 'speechRecognitionPermission'],
];

export const PLUGIN = 'expo-speech-recognition';
export const FOLDER = 'native-locales';

const PROMPT_KEYS = PROMPTS.map(([key]) => key);

/**
 * A catalog's prompts by `Info.plist` key, an untranslated one as ''. English is the source. Fails
 * on a usage description the generator does not know, which would otherwise never reach a phone.
 */
export function promptsOf(entries, locale) {
  const prompts = Object.fromEntries(PROMPT_KEYS.map((key) => [key, '']));
  for (const { context, source, translation } of entries) {
    if (!context?.endsWith('UsageDescription')) continue;
    if (!PROMPT_KEYS.includes(context)) throw new Error(`${locale}: ${context} is not a prompt the generator knows (PROMPTS)`);
    prompts[context] = locale === 'en' ? source : translation;
  }
  return prompts;
}

/**
 * A value as `InfoPlist.strings` needs it between its quotes. Expo's writer (`writeStringsFile` in
 * `@expo/config-plugins`, 57.0.9) writes `key = "value";` with no escaping of its own, so a `"` or
 * `\` in a translation would break the file, and with it the build.
 */
export function stringsValue(text) {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

/** One language's file: `{ "ios": { key: value } }`, as Expo's localization guide shapes it. */
export function localeFile(prompts) {
  const ios = Object.fromEntries(PROMPT_KEYS.map((key) => [key, stringsValue(prompts[key])]));
  return `${JSON.stringify({ ios }, null, 2)}\n`;
}

export function localePath(tag) {
  return `./${FOLDER}/${tag}.json`;
}

/**
 * app.json with `expo.locales` naming each complete language's file, in `tags` order, and the
 * plugin's two options holding the English, which `Info.plist` gets and every other language falls
 * back to. A new `locales` goes right after `plugins`. app.json is written as `JSON.stringify` writes
 * it, so a round trip changes nothing else.
 */
export function withLocales(appJson, english, tags) {
  const config = JSON.parse(appJson);
  const entry = config.expo.plugins?.find((plugin) => Array.isArray(plugin) && plugin[0] === PLUGIN);
  if (!entry) throw new Error(`app.json has no ["${PLUGIN}", { … }] plugin entry`);
  entry[1] = { ...entry[1], ...Object.fromEntries(PROMPTS.map(([key, option]) => [option, english[key]])) };

  const locales = Object.fromEntries(tags.map((tag) => [tag, localePath(tag)]));
  config.expo = insertAfter(config.expo, 'locales', locales, 'plugins');
  return `${JSON.stringify(config, null, 2)}\n`;
}

/** `object` with `key` set: in place if it is there, else right after `after`, else last. */
function insertAfter(object, key, value, after) {
  if (key in object || !(after in object)) return { ...object, [key]: value };
  return Object.fromEntries(
    Object.entries(object).flatMap((pair) => (pair[0] === after ? [pair, [key, value]] : [pair]))
  );
}

/**
 * Everything the generator writes, from each language's prompts in `LOCALES` order (English first).
 * A language missing either translation is left out, so iOS shows it the English.
 */
export function buildNativeLocales(appJson, catalogs) {
  const [[, english]] = catalogs;
  const missing = PROMPT_KEYS.filter((key) => !english[key]);
  if (missing.length) throw new Error(`The English catalog lacks ${missing.join(', ')}: run npm run i18n:extract.`);

  const complete = catalogs.filter(([, prompts]) => PROMPT_KEYS.every((key) => prompts[key]));
  const leftOut = catalogs.filter(([, prompts]) => !PROMPT_KEYS.every((key) => prompts[key])).map(([tag]) => tag);
  return {
    files: Object.fromEntries(complete.map(([tag, prompts]) => [`${tag}.json`, localeFile(prompts)])),
    appJson: withLocales(appJson, english, complete.map(([tag]) => tag)),
    leftOut,
  };
}
