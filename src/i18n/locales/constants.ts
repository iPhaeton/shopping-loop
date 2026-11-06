/**
 * The catalogs the app ships — one per language, two for Serbian (Cyrillic is translated, Latin is
 * transliterated from it). `en` is the source every other catalog translates. This list is the one
 * source of truth: `lingui.config.ts` reads it, `index.ts` types its catalog map with it, and a test
 * holds `app.json`'s `supportedLocales` to it.
 *
 * Pure on purpose — no React Native import — because the Lingui CLI loads this file through
 * `lingui.config.ts` in plain Node.
 */
export const LOCALES = [
  'en',
  'de',
  'fr',
  'es',
  'it',
  'pt-PT',
  'sv',
  'nb',
  'fi',
  'pl',
  'cs',
  'sk',
  'sl',
  'hr',
  'hu',
  'sr-Cyrl',
  'sr-Latn',
  'be',
  'ru',
  'uk',
  'bg',
] as const;

/** English run through Lingui's pseudolocalization, for spotting untranslated and clipped text.
 * Compiled like any catalog, but loaded only in a dev build and never chosen by `pickLocale`. */
export const PSEUDO_LOCALE = 'pseudo';

/**
 * What `app.json`'s expo-localization plugin must list per platform, which is what puts the app's
 * languages in the system's per-app Language setting. iOS writes them to `CFBundleLocalizations`;
 * Android to `locales_config.xml`. They are D1's tags unless a platform knows a catalog by another.
 */
export const SUPPORTED_LOCALES: { ios: readonly string[]; android: readonly string[] } = {
  ios: LOCALES,
  android: LOCALES,
};

export const SUPPORTED: ReadonlySet<string> = new Set(LOCALES);
