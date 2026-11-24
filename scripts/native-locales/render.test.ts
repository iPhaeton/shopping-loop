import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { LOCALES } from '../../src/i18n/locales/constants';
import { readCatalog } from '../translate/po.mjs';
import { PROMPTS, buildNativeLocales, localeFile, promptsOf, stringsValue, withLocales } from './render.mjs';

/**
 * What `scripts/build-native-locales.mjs` writes for iOS's permission alerts (task 46 step 3). Expo
 * copies each file's values into `InfoPlist.strings` unescaped, so the escaping here is all there is.
 */
const ROOT = join(__dirname, '..', '..');
const APP_JSON = readFileSync(join(ROOT, 'app.json'), 'utf8');

const ENGLISH = {
  NSMicrophoneUsageDescription: 'Uses the microphone.',
  NSSpeechRecognitionUsageDescription: "Apple's speech recognition.",
};
const POLISH = {
  NSMicrophoneUsageDescription: 'Używa mikrofonu.',
  NSSpeechRecognitionUsageDescription: 'Rozpoznawanie mowy Apple.',
};
const HALF = { NSMicrophoneUsageDescription: 'Mikrofon.', NSSpeechRecognitionUsageDescription: '' };

const entry = (context: string | null, source: string, translation: string) => ({ context, source, translation });
const pluginOf = (appJson: string) =>
  JSON.parse(appJson).expo.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-speech-recognition')[1];

describe('promptsOf', () => {
  it('takes the English from the source and a language from its translation, by Info.plist key', () => {
    const entries = [
      entry('NSMicrophoneUsageDescription', 'Uses the microphone.', 'Używa mikrofonu.'),
      entry(null, 'Send', 'Wyślij'),
    ];
    expect(promptsOf(entries, 'en')).toEqual({ NSMicrophoneUsageDescription: 'Uses the microphone.', NSSpeechRecognitionUsageDescription: '' });
    expect(promptsOf(entries, 'pl')).toEqual({ NSMicrophoneUsageDescription: 'Używa mikrofonu.', NSSpeechRecognitionUsageDescription: '' });
  });

  it('refuses a usage description it does not know, which would never reach a phone', () => {
    expect(() => promptsOf([entry('NSCameraUsageDescription', 'Camera.', '')], 'en')).toThrow(/NSCameraUsageDescription/);
  });

  it('finds both prompts in every shipped catalog', () => {
    for (const locale of LOCALES) {
      const po = readFileSync(join(ROOT, 'src', 'locales', locale, 'messages.po'), 'utf8');
      expect(Object.keys(promptsOf(readCatalog(po), locale))).toEqual(PROMPTS.map(([key]) => key));
    }
  });
});

describe('stringsValue', () => {
  it('escapes what would end or break the quoted value in InfoPlist.strings', () => {
    expect(stringsValue('Say "hi"')).toBe('Say \\"hi\\"');
    expect(stringsValue('a\\b')).toBe('a\\\\b');
    expect(stringsValue('one\ntwo')).toBe('one\\ntwo');
  });

  it('leaves apostrophes, typographic quotes and other letters as written', () => {
    expect(stringsValue("Apple's „Diktat“ — Apple’s")).toBe("Apple's „Diktat“ — Apple’s");
  });
});

describe('localeFile', () => {
  it('nests both prompts under ios, as Expo reads them', () => {
    expect(JSON.parse(localeFile({ ...POLISH, NSMicrophoneUsageDescription: 'Mówi "tak".' }))).toEqual({
      ios: { NSMicrophoneUsageDescription: 'Mówi \\"tak\\".', NSSpeechRecognitionUsageDescription: 'Rozpoznawanie mowy Apple.' },
    });
  });
});

describe('withLocales', () => {
  it("names each language's file and writes the English into the plugin, changing nothing else", () => {
    const written = JSON.parse(withLocales(APP_JSON, ENGLISH, ['en', 'pl']));
    const before = JSON.parse(APP_JSON);
    expect(written.expo.locales).toEqual({ en: './native-locales/en.json', pl: './native-locales/pl.json' });
    expect(pluginOf(JSON.stringify(written))).toEqual({
      microphonePermission: 'Uses the microphone.',
      speechRecognitionPermission: "Apple's speech recognition.",
    });
    delete written.expo.locales;
    delete before.expo.locales;
    written.expo.plugins = written.expo.plugins.filter((p: unknown) => !Array.isArray(p) || p[0] !== 'expo-speech-recognition');
    before.expo.plugins = before.expo.plugins.filter((p: unknown) => !Array.isArray(p) || p[0] !== 'expo-speech-recognition');
    expect(written).toEqual(before);
  });

  it('puts a new locales map right after plugins', () => {
    const config = JSON.parse(APP_JSON);
    delete config.expo.locales;
    const keys = Object.keys(JSON.parse(withLocales(JSON.stringify(config), ENGLISH, ['en'])).expo);
    expect(keys[keys.indexOf('plugins') + 1]).toBe('locales');
  });

  it('refuses an app.json without the speech plugin', () => {
    expect(() => withLocales(JSON.stringify({ expo: { plugins: [] } }), ENGLISH, ['en'])).toThrow(/expo-speech-recognition/);
  });
});

describe('buildNativeLocales', () => {
  it('writes a file for each complete language and leaves a half-translated one to the English', () => {
    const built = buildNativeLocales(APP_JSON, [
      ['en', ENGLISH],
      ['pl', POLISH],
      ['de', HALF],
    ]);
    expect(Object.keys(built.files)).toEqual(['en.json', 'pl.json']);
    expect(built.leftOut).toEqual(['de']);
    expect(Object.keys(JSON.parse(built.appJson).expo.locales)).toEqual(['en', 'pl']);
  });

  it('refuses a catalog whose English lacks a prompt', () => {
    expect(() => buildNativeLocales(APP_JSON, [['en', HALF]])).toThrow(/i18n:extract/);
  });
});
