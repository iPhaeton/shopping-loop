import type { AppLocale } from '../../i18n/locales/types';
import type { HeardWords, PlainNoteKind } from './types';

/**
 * How listening starts, beside the language (task 46, D2 and D9). The words appear as they are
 * heard, listening goes on until stopped, and iOS may send the audio to Apple's servers. No
 * `contextualStrings`: they would send list names and item titles to Apple with the audio. Nothing
 * is recorded.
 */
export const START_OPTIONS = {
  interimResults: true,
  continuous: true,
  maxAlternatives: 1,
  addsPunctuation: true,
  requiresOnDeviceRecognition: false,
} as const;

export const NO_WORDS: HeardWords = { finals: [], partial: '', afterFinal: false };

/**
 * The note each error code shows (step 2's table). `not-allowed` depends on the platform, so
 * `noteForError` decides it; `aborted` is our own abort and shows none; a code not listed gets the
 * generic failure.
 */
export const NOTE_FOR_ERROR: Readonly<Record<string, PlainNoteKind | null>> = {
  aborted: null,
  'no-speech': 'nothing',
  'speech-timeout': 'nothing',
  network: 'offline',
  'audio-capture': 'busy',
  busy: 'busy',
  interrupted: 'busy',
  'service-not-allowed': 'unavailable',
  'language-not-supported': 'unsupported',
};

/**
 * Each catalog's language in its main region, taken when the device's own region is not on the
 * recognizer's list. iOS lists its tags alphabetically, so "the first English tag" was `en-AE`, and
 * German, French, Spanish and Italian fell to `de-AT`, `fr-BE`, `es-419` and `it-CH` (task 46 step 2,
 * owner's choice: US English).
 */
export const MAIN_TAG: Readonly<Record<AppLocale, string>> = {
  en: 'en-US',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
  'pt-PT': 'pt-PT',
  sv: 'sv-SE',
  nb: 'nb-NO',
  fi: 'fi-FI',
  pl: 'pl-PL',
  cs: 'cs-CZ',
  sk: 'sk-SK',
  sl: 'sl-SI',
  hr: 'hr-HR',
  hu: 'hu-HU',
  'sr-Cyrl': 'sr-RS',
  'sr-Latn': 'sr-RS',
  be: 'be-BY',
  ru: 'ru-RU',
  uk: 'uk-UA',
  bg: 'bg-BG',
};
