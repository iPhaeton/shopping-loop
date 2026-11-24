import { getLocales } from 'expo-localization';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import type { PlatformOSType } from 'react-native';
import { Platform } from 'react-native';

import type { AppLocale } from '../../i18n/locales/types';
import { MAIN_TAG, NOTE_FOR_ERROR, START_OPTIONS } from './constants';
import type {
  HeardWords,
  PermissionAnswer,
  VoiceHandlers,
  VoiceNote,
  VoicePermission,
  VoiceResult,
  VoiceSubscription,
} from './types';

/**
 * Speaking a message to the AI assistant (task 46): the one module that imports
 * `expo-speech-recognition`, as `src/lib/supabase.ts` is the one that imports supabase-js. The
 * recognizer is the platform's own: Apple's on iOS (its servers allowed), Google's on Android, the
 * browser's on web.
 *
 * The functions that reach the recognizer are the seam Chat's suite mocks; the rest are pure, and
 * that suite keeps them real.
 */

// The recognizer's languages, asked once per app run, and only on iOS: `undefined` until asked,
// `null` where there is no list worth asking for or the asking failed. Android's list is the
// on-device recognizer's, not the network one listening uses, and the web has none.
let recognizerList: readonly string[] | null | undefined = Platform.OS === 'ios' ? undefined : null;
let listRequest: Promise<readonly string[] | null> | null = null;
// Tags the recognizer refused with `language-not-supported`, for the rest of the app's run.
let refusedTags: ReadonlySet<string> = new Set();
// iOS: sessions started and not yet ended, and the one listener that counts their ends.
let openSessions = 0;
let watchingEnds: VoiceSubscription | null = null;

/** Whether this device or browser can recognise speech at all. */
export function voiceAvailable(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable();
  } catch {
    return false;
  }
}

/**
 * The tag to listen in, if it is known without waiting: `null` where there is no voice, `undefined`
 * until the recognizer's languages have been asked once. It lets Chat draw the Microphone in its
 * first frame.
 */
export function knownVoiceLanguage(locale: AppLocale): string | null | undefined {
  if (!voiceAvailable()) return null;
  if (recognizerList === undefined) return undefined;
  return unlessRefused(pickVoiceLanguage(locale, deviceTags(), recognizerList));
}

/** The tag to listen in for the interface language, or `null`, which hides the Microphone. */
export async function voiceLanguage(locale: AppLocale): Promise<string | null> {
  if (!voiceAvailable()) return null;
  return unlessRefused(pickVoiceLanguage(locale, deviceTags(), await recognizerLocales()));
}

/**
 * The recognizer said it has no such language (`language-not-supported`): the Microphone stays
 * hidden for this tag until the interface language changes, Chat closed and opened again included.
 */
export function voiceLanguageRefused(tag: string): void {
  refusedTags = new Set([...refusedTags, tag]);
}

function unlessRefused(tag: string | null): string | null {
  return tag !== null && refusedTags.has(tag) ? null : tag;
}

async function recognizerLocales(): Promise<readonly string[] | null> {
  if (recognizerList !== undefined) return recognizerList;
  listRequest ??= ExpoSpeechRecognitionModule.getSupportedLocales({})
    .then(({ locales }) => (locales.length > 0 ? locales : null))
    .catch(() => null)
    .then((list) => (recognizerList = list));
  return listRequest;
}

function deviceTags(): string[] {
  return getLocales().map((locale) => locale.languageTag);
}

/**
 * Asks for what listening needs: the microphone and, on iOS, speech recognition. iOS asks only once;
 * a refusal there is for good. The web's recognizer asks for the microphone itself when it starts,
 * so here the browser is only asked whether it has already blocked it.
 */
export async function askToListen(): Promise<VoicePermission> {
  if (Platform.OS === 'web') return (await browserMicrophone()) === 'denied' ? 'refused' : 'granted';
  return permissionFrom(await ExpoSpeechRecognitionModule.requestPermissionsAsync());
}

async function browserMicrophone(): Promise<PermissionState | null> {
  const permissions = globalThis.navigator?.permissions;
  if (!permissions) return null;
  try {
    return (await permissions.query({ name: 'microphone' as PermissionName })).state;
  } catch {
    return null;
  }
}

/**
 * Starts listening. On iOS the recognizer takes the audio session for recording, which pauses other
 * apps' sound, and never gives it back. So once every session started has sent `end`, the session
 * is handed back with notice, and music it paused can resume.
 */
export function startListening(lang: string): void {
  if (Platform.OS === 'ios') {
    watchingEnds ??= ExpoSpeechRecognitionModule.addListener('end', () => {
      openSessions = Math.max(0, openSessions - 1);
      if (openSessions === 0) releaseAudio();
    });
    openSessions += 1;
  }
  try {
    ExpoSpeechRecognitionModule.start({ lang, ...START_OPTIONS });
  } catch (error) {
    if (Platform.OS === 'ios') openSessions -= 1;
    throw error;
  }
}

function releaseAudio(): void {
  try {
    ExpoSpeechRecognitionModule.setAudioSessionActiveIOS(false, { notifyOthersOnDeactivation: true });
  } catch {
    // Still in use: the next session's end hands it back.
  }
}

/** Stops listening. The last words still arrive, then `end`. */
export function stopListening(): void {
  ExpoSpeechRecognitionModule.stop();
}

/** Stops listening at once, with an `aborted` error before `end`. */
export function abortListening(): void {
  ExpoSpeechRecognitionModule.abort();
}

/**
 * Hears the recognizer's events until `remove`. On web, `remove` leaves the listener on a recognizer
 * already running, so a handler must ignore what comes after its session ended.
 */
export function listenForVoice(handlers: VoiceHandlers): VoiceSubscription {
  const subscriptions = [
    ExpoSpeechRecognitionModule.addListener('result', (event) => handlers.onResult(event)),
    ExpoSpeechRecognitionModule.addListener('nomatch', () => handlers.onNoMatch()),
    ExpoSpeechRecognitionModule.addListener('error', (event) => handlers.onError(event.error)),
    ExpoSpeechRecognitionModule.addListener('end', () => handlers.onEnd()),
  ];
  return { remove: () => subscriptions.forEach((subscription) => subscription.remove()) };
}

/**
 * The recognizer's language for the interface language (task 46, D4), or `null`, which hides the
 * Microphone:
 *
 * 1. the first of the device's languages in the interface's language that the recognizer has
 *    (`pl-PL` for `pl`), so the device's region wins;
 * 2. the language's main region (`MAIN_TAG`: `en-US` for `en`, `pt-PT` for `pt-PT`) if the recognizer
 *    has it — iOS lists its tags alphabetically, and its first English is `en-AE`;
 * 3. the recognizer's first tag in that language;
 * 4. otherwise `null`.
 *
 * With no list to go by, rule 1's device tag, or the interface locale itself: an unsupported one
 * fails when listening starts, and that hides the Microphone. Tags compare case-insensitively, with
 * `_` read as `-`; `sr-Cyrl` and `sr-Latn` are both `sr`.
 */
export function pickVoiceLanguage(
  locale: AppLocale,
  deviceTags: readonly string[],
  list: readonly string[] | null
): string | null {
  const language = languageOf(locale);
  if (list === null) return deviceTags.find((tag) => languageOf(tag) === language) ?? locale;

  for (const tag of deviceTags) {
    if (languageOf(tag) !== language) continue;
    const listed = findTag(list, tag);
    if (listed) return listed;
  }
  const main = findTag(list, MAIN_TAG[locale]);
  if (main) return main;
  return list.find((tag) => languageOf(tag) === language) ?? null;
}

function normalTag(tag: string): string {
  return tag.replace(/_/g, '-').toLowerCase();
}

function languageOf(tag: string): string {
  return normalTag(tag).split('-')[0];
}

/** The list's own spelling of `tag`, which is what the recognizer is started with. */
function findTag(list: readonly string[], tag: string): string | undefined {
  const wanted = normalTag(tag);
  return list.find((entry) => normalTag(entry) === wanted);
}

export function permissionFrom({ granted, canAskAgain }: PermissionAnswer): VoicePermission {
  if (granted) return 'granted';
  return canAskAgain ? 'ask-again' : 'refused';
}

/**
 * The session's words after one `result` event. Every platform fits one shape — committed finals and
 * the current partial — though each gets there differently:
 *
 * - iOS 17 grows one transcript and sends one final at the end.
 * - iOS 18 and later restart the transcript after a pause. The module sends a final for each
 *   segment, prefixes later segments with a space, and ends with an empty final.
 * - Android 13 and later send a final per segment, then the next segment's partials.
 * - The web sends a final per segment, and a partial of the segment still forming.
 *
 * An empty final is ignored, and so is a final repeating the one just before it.
 */
export function heardFrom(words: HeardWords, event: VoiceResult): HeardWords {
  const transcript = (event.results[0]?.transcript ?? '').trim();
  if (!event.isFinal) return { ...words, partial: transcript, afterFinal: false };
  if (!transcript) return words;
  if (words.afterFinal && words.finals[words.finals.length - 1] === transcript) return words;
  return { finals: [...words.finals, transcript], partial: '', afterFinal: true };
}

/** Everything heard so far, one space between segments. */
export function heardText(words: HeardWords): string {
  return [...words.finals, words.partial].filter((part) => part !== '').join(' ');
}

/** The composer's text while listening: what was typed, a space if it needs one, then the words. */
export function draftWithWords(typed: string, heard: string): string {
  if (!heard) return typed;
  if (!typed || /\s$/.test(typed)) return typed + heard;
  return `${typed} ${heard}`;
}

/**
 * The note an error code shows, or `null` for none. A refusal is for good on iOS and Android, where
 * listening asked first and was still refused. On the web it was the browser's own prompt, which
 * may ask again; the next tap finds out if it now blocks the microphone.
 */
export function noteForError(code: string, os: PlatformOSType): VoiceNote | null {
  if (code === 'not-allowed') return { kind: 'refused', forGood: os !== 'web' };
  if (!Object.prototype.hasOwnProperty.call(NOTE_FOR_ERROR, code)) return { kind: 'failed' };
  const kind = NOTE_FOR_ERROR[code];
  return kind ? { kind } : null;
}
