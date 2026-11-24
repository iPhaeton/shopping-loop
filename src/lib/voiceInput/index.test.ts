import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Platform } from 'react-native';

import { LOCALES } from '../../i18n/locales/constants';
import type { AppLocale } from '../../i18n/locales/types';
import { NO_WORDS } from './constants';
import {
  askToListen,
  draftWithWords,
  heardFrom,
  heardText,
  noteForError,
  permissionFrom,
  pickVoiceLanguage,
  voiceAvailable,
} from './index';
import type { HeardWords, VoiceResult } from './types';

/**
 * The seam to the recognizer, against `jest.setup.ts`'s mock of `expo-speech-recognition`, and the
 * pure rules beside it: which language listens, how the words are built from each platform's
 * events, and which note each failure shows.
 */
jest.mock('expo-localization', () => ({ getLocales: jest.fn(() => [{ languageTag: 'pl-PL' }]) }));

const speech = jest.mocked(ExpoSpeechRecognitionModule);
const originalOS = Platform.OS;
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

function runningOn(os: typeof Platform.OS) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true, writable: true });
}

afterEach(() => {
  runningOn(originalOS);
  jest.clearAllMocks();
  if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
  else delete (globalThis as { navigator?: unknown }).navigator;
});

/**
 * The module afresh, loaded as on `os`: it decides at load whether it will ask for the recognizer's
 * languages, and keeps them for the app's run. Its own copy of the recognizer's mock comes with it.
 */
function loadedOn(os: typeof Platform.OS) {
  let voice!: typeof import('./index');
  let module!: jest.Mocked<typeof ExpoSpeechRecognitionModule>;
  jest.isolateModules(() => {
    const freshPlatform = (require('react-native') as typeof import('react-native')).Platform;
    Object.defineProperty(freshPlatform, 'OS', { value: os, configurable: true, writable: true });
    module = jest.mocked(
      (require('expo-speech-recognition') as typeof import('expo-speech-recognition')).ExpoSpeechRecognitionModule
    );
    voice = require('./index') as typeof import('./index');
  });
  return { voice, module };
}

/**
 * The list an iPhone 13 on iOS 27.0.1 gave (task 46 step 2's log): alphabetical, with no Slovenian,
 * Serbian, Belarusian or Bulgarian.
 */
const IOS_LIST = [
  'ar-SA', 'ca-ES', 'cs-CZ', 'da-DK', 'de-AT', 'de-CH', 'de-DE', 'el-GR', 'en-AE', 'en-AU', 'en-CA', 'en-GB',
  'en-ID', 'en-IE', 'en-IN', 'en-NZ', 'en-PH', 'en-SA', 'en-SG', 'en-US', 'en-ZA', 'es-419', 'es-CL', 'es-CO',
  'es-ES', 'es-MX', 'es-US', 'fi-FI', 'fr-BE', 'fr-CA', 'fr-CH', 'fr-FR', 'he-IL', 'hi-IN', 'hi-IN-translit',
  'hr-HR', 'hu-HU', 'id-ID', 'it-CH', 'it-IT', 'ja-JP', 'ko-KR', 'ms-MY', 'nb-NO', 'nl-BE', 'nl-NL', 'pl-PL',
  'pt-BR', 'pt-PT', 'ro-RO', 'ru-RU', 'sk-SK', 'sv-SE', 'th-TH', 'tr-TR', 'uk-UA', 'vi-VN', 'wuu-CN', 'yue-CN',
  'zh-CN', 'zh-HK', 'zh-TW',
];

describe('the language listened in', () => {
  const withList: Record<AppLocale, string | null> = {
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
    sl: null,
    hr: 'hr-HR',
    hu: 'hu-HU',
    'sr-Cyrl': null,
    'sr-Latn': null,
    be: null,
    ru: 'ru-RU',
    uk: 'uk-UA',
    bg: null,
  };

  it.each(LOCALES.map((locale) => [locale, withList[locale]]))(
    '%s takes %s from the list on a device with no such language',
    (locale, tag) => {
      expect(pickVoiceLanguage(locale, [], IOS_LIST)).toBe(tag);
    }
  );

  it.each(LOCALES.map((locale) => [locale]))('%s with no list is the locale itself', (locale) => {
    expect(pickVoiceLanguage(locale, [], null)).toBe(locale);
  });

  it.each(LOCALES.map((locale) => [locale]))("%s with no list takes the device's tag in its language", (locale) => {
    const tag = `${locale.split('-')[0]}-XX`;
    expect(pickVoiceLanguage(locale, ['ja-JP', tag], null)).toBe(tag);
  });

  it("prefers the device's region when the recognizer has it", () => {
    expect(pickVoiceLanguage('en', ['pl-PL', 'en-GB'], IOS_LIST)).toBe('en-GB');
    expect(pickVoiceLanguage('de', ['de-AT'], IOS_LIST)).toBe('de-AT');
  });

  it("takes the language's main region when the device's region is not on the list, not the alphabet's first", () => {
    expect(pickVoiceLanguage('en', ['en-PL'], IOS_LIST)).toBe('en-US');
    expect(pickVoiceLanguage('de', ['de-PL'], IOS_LIST)).toBe('de-DE');
    expect(pickVoiceLanguage('es', ['es-PL'], IOS_LIST)).toBe('es-ES');
  });

  it("falls back to the list's first tag in the language when its main region is missing too", () => {
    expect(pickVoiceLanguage('en', ['en-PL'], ['en-AE', 'en-GB'])).toBe('en-AE');
  });

  it("gives the owner's iPhone, en-PL, pl-PL, be-PL and ru-PL, a tag for each language it can", () => {
    const owner = ['en-PL', 'pl-PL', 'be-PL', 'ru-PL'];
    expect(pickVoiceLanguage('en', owner, IOS_LIST)).toBe('en-US');
    expect(pickVoiceLanguage('pl', owner, IOS_LIST)).toBe('pl-PL');
    expect(pickVoiceLanguage('ru', owner, IOS_LIST)).toBe('ru-RU');
    expect(pickVoiceLanguage('be', owner, IOS_LIST)).toBeNull();
  });

  it("takes Brazil's Portuguese from a Brazilian device, and Portugal's otherwise", () => {
    expect(pickVoiceLanguage('pt-PT', ['pt-BR'], IOS_LIST)).toBe('pt-BR');
    expect(pickVoiceLanguage('pt-PT', ['pt-AO'], IOS_LIST)).toBe('pt-PT');
  });

  it('matches both Serbian scripts to the language sr', () => {
    expect(pickVoiceLanguage('sr-Cyrl', [], ['sr_RS'])).toBe('sr_RS');
    expect(pickVoiceLanguage('sr-Latn', ['sr-Latn-RS'], ['sr_RS'])).toBe('sr_RS');
    expect(pickVoiceLanguage('sr-Latn', ['sr-Latn-RS'], null)).toBe('sr-Latn-RS');
  });

  it("compares case-insensitively with _ read as -, and answers in the list's own spelling", () => {
    expect(pickVoiceLanguage('pl', ['pl-PL'], ['PL_pl'])).toBe('PL_pl');
  });

  it('takes the first matching device language, in the order the person ranked them', () => {
    expect(pickVoiceLanguage('en', ['en-AU', 'en-GB'], ['en-AU', 'en-GB'])).toBe('en-AU');
  });
});

describe('the words heard', () => {
  const partial = (transcript: string): VoiceResult => ({ isFinal: false, results: [{ transcript }] });
  const final = (transcript: string): VoiceResult => ({ isFinal: true, results: [{ transcript }] });
  const emptyFinal: VoiceResult = { isFinal: true, results: [] };

  /** The text after each event. */
  function texts(events: VoiceResult[]): string[] {
    const out: string[] = [];
    let words: HeardWords = NO_WORDS;
    for (const event of events) {
      words = heardFrom(words, event);
      out.push(heardText(words));
    }
    return out;
  }

  it('iOS 17: one transcript grows, and one final ends it', () => {
    expect(texts([partial('add'), partial('add milk'), partial('add milk and eggs'), final('Add milk and eggs.')])).toEqual([
      'add',
      'add milk',
      'add milk and eggs',
      'Add milk and eggs.',
    ]);
  });

  it('iOS 18: a final per pause, later segments behind a space, and an empty final at the end', () => {
    expect(
      texts([
        partial('Add milk'),
        final('Add milk.'),
        partial(' And two'),
        partial(' And two bags of flour'),
        final(' And two bags of flour.'),
        emptyFinal,
      ])
    ).toEqual([
      'Add milk',
      'Add milk.',
      'Add milk. And two',
      'Add milk. And two bags of flour',
      'Add milk. And two bags of flour.',
      'Add milk. And two bags of flour.',
    ]);
  });

  it("Android: a final per segment, then the next segment's partials", () => {
    expect(texts([partial('add milk'), final('add milk'), partial('two bags'), final('two bags of flour')])).toEqual([
      'add milk',
      'add milk',
      'add milk two bags',
      'add milk two bags of flour',
    ]);
  });

  it('web: a final per segment, and a partial of the segment still forming', () => {
    expect(texts([partial('add milk'), final('add milk'), partial(' two bags'), final(' two bags of flour')])).toEqual([
      'add milk',
      'add milk',
      'add milk two bags',
      'add milk two bags of flour',
    ]);
  });

  it('skips a final that repeats the one just before it, but not words said twice', () => {
    expect(texts([final('Add milk.'), final('Add milk.')]).at(-1)).toBe('Add milk.');
    expect(texts([final('milk'), partial('milk'), final('milk')]).at(-1)).toBe('milk milk');
  });

  it('keeps the words of a partial an empty final follows', () => {
    expect(texts([partial('add milk'), emptyFinal]).at(-1)).toBe('add milk');
  });

  it('is empty before any words', () => {
    expect(heardText(NO_WORDS)).toBe('');
  });
});

describe('the draft while listening', () => {
  it.each([
    ['', 'two bags', 'two bags'],
    ['Add milk and', 'two bags of flour', 'Add milk and two bags of flour'],
    ['Add milk and ', 'two bags', 'Add milk and two bags'],
    ['Add milk\n', 'eggs', 'Add milk\neggs'],
    ['Add milk and', '', 'Add milk and'],
  ])('%j with %j heard is %j', (typed, heard, draft) => {
    expect(draftWithWords(typed, heard)).toBe(draft);
  });
});

describe('the note for each error', () => {
  it.each([
    ['no-speech', 'nothing'],
    ['speech-timeout', 'nothing'],
    ['network', 'offline'],
    ['audio-capture', 'busy'],
    ['busy', 'busy'],
    ['interrupted', 'busy'],
    ['service-not-allowed', 'unavailable'],
    ['language-not-supported', 'unsupported'],
    ['client', 'failed'],
    ['too-many-requests', 'failed'],
    ['unknown', 'failed'],
    ['bad-grammar', 'failed'],
    ['toString', 'failed'],
  ])('%s shows %s', (code, kind) => {
    for (const os of ['ios', 'android', 'web'] as const) expect(noteForError(code, os)).toEqual({ kind });
  });

  it('shows none for an abort', () => {
    expect(noteForError('aborted', 'ios')).toBeNull();
    expect(noteForError('aborted', 'web')).toBeNull();
  });

  it('shows a refusal, for good on a phone, and one the browser may ask again on the web', () => {
    expect(noteForError('not-allowed', 'ios')).toEqual({ kind: 'refused', forGood: true });
    expect(noteForError('not-allowed', 'android')).toEqual({ kind: 'refused', forGood: true });
    expect(noteForError('not-allowed', 'web')).toEqual({ kind: 'refused', forGood: false });
  });
});

describe('permission', () => {
  it('maps an answer to granted, ask again, or refused for good', () => {
    expect(permissionFrom({ granted: true, canAskAgain: false })).toBe('granted');
    expect(permissionFrom({ granted: false, canAskAgain: true })).toBe('ask-again');
    expect(permissionFrom({ granted: false, canAskAgain: false })).toBe('refused');
  });

  it('asks the recognizer on a phone', async () => {
    runningOn('ios');
    speech.requestPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      canAskAgain: false,
      status: 'denied',
      expires: 'never',
    } as Awaited<ReturnType<typeof speech.requestPermissionsAsync>>);

    await expect(askToListen()).resolves.toBe('refused');
    expect(speech.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("asks the browser only whether it blocks the microphone, and leaves the prompt to the browser's recognizer", async () => {
    runningOn('web');
    const query = jest.fn(async () => ({ state: 'denied' }));
    Object.defineProperty(globalThis, 'navigator', { value: { permissions: { query } }, configurable: true, writable: true });

    await expect(askToListen()).resolves.toBe('refused');
    expect(query).toHaveBeenCalledWith({ name: 'microphone' });

    query.mockResolvedValueOnce({ state: 'prompt' });
    await expect(askToListen()).resolves.toBe('granted');

    query.mockRejectedValueOnce(new TypeError('microphone is not a permission name'));
    await expect(askToListen()).resolves.toBe('granted');
    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('lets the recognizer ask in a browser with no permissions API', async () => {
    runningOn('web');
    await expect(askToListen()).resolves.toBe('granted');
  });
});

describe('availability and the language, through the recognizer', () => {
  it('is unavailable where the recognizer says so, or throws', () => {
    expect(voiceAvailable()).toBe(false);
    speech.isRecognitionAvailable.mockReturnValueOnce(true);
    expect(voiceAvailable()).toBe(true);
    speech.isRecognitionAvailable.mockImplementationOnce(() => {
      throw new Error('no module');
    });
    expect(voiceAvailable()).toBe(false);
  });

  it('hides the Microphone where there is no recognizer, without asking for its languages', async () => {
    const { voice, module } = loadedOn('ios');
    module.isRecognitionAvailable.mockReturnValue(false);

    expect(voice.knownVoiceLanguage('pl')).toBeNull();
    await expect(voice.voiceLanguage('pl')).resolves.toBeNull();
    expect(module.getSupportedLocales).not.toHaveBeenCalled();
  });

  it("asks iOS for its languages once, then knows the tag without waiting", async () => {
    const { voice, module } = loadedOn('ios');
    module.isRecognitionAvailable.mockReturnValue(true);
    module.getSupportedLocales.mockResolvedValue({ locales: IOS_LIST, installedLocales: [] });

    expect(voice.knownVoiceLanguage('pl')).toBeUndefined();
    await expect(voice.voiceLanguage('pl')).resolves.toBe('pl-PL');
    await expect(voice.voiceLanguage('bg')).resolves.toBeNull();
    expect(voice.knownVoiceLanguage('en')).toBe('en-US');
    expect(module.getSupportedLocales).toHaveBeenCalledTimes(1);
  });

  it("goes by the device's tag when iOS's list fails or is empty", async () => {
    const failing = loadedOn('ios');
    failing.module.isRecognitionAvailable.mockReturnValue(true);
    failing.module.getSupportedLocales.mockRejectedValue(new Error('error_5'));
    await expect(failing.voice.voiceLanguage('pl')).resolves.toBe('pl-PL');
    expect(failing.voice.knownVoiceLanguage('bg')).toBe('bg');

    const empty = loadedOn('ios');
    empty.module.isRecognitionAvailable.mockReturnValue(true);
    await expect(empty.voice.voiceLanguage('pl')).resolves.toBe('pl-PL');
  });

  it('keeps a tag the recognizer refused hidden for the rest of the run, but not the next language', async () => {
    const { voice, module } = loadedOn('android');
    module.isRecognitionAvailable.mockReturnValue(true);

    voice.voiceLanguageRefused('de');
    expect(voice.knownVoiceLanguage('de')).toBeNull();
    await expect(voice.voiceLanguage('de')).resolves.toBeNull();
    expect(voice.knownVoiceLanguage('pl')).toBe('pl-PL');
  });

  it.each(['android', 'web'] as const)('never asks for a list on %s, and knows the tag at once', async (os) => {
    const { voice, module } = loadedOn(os);
    module.isRecognitionAvailable.mockReturnValue(true);

    expect(voice.knownVoiceLanguage('pl')).toBe('pl-PL');
    expect(voice.knownVoiceLanguage('de')).toBe('de');
    await expect(voice.voiceLanguage('pl')).resolves.toBe('pl-PL');
    expect(module.getSupportedLocales).not.toHaveBeenCalled();
  });
});

describe('listening', () => {
  it('starts with the language and D2’s options, and stops and aborts', () => {
    const { voice, module } = loadedOn('ios');

    voice.startListening('pl-PL');
    voice.stopListening();
    voice.abortListening();

    expect(module.start).toHaveBeenCalledWith({
      lang: 'pl-PL',
      interimResults: true,
      continuous: true,
      maxAlternatives: 1,
      addsPunctuation: true,
      requiresOnDeviceRecognition: false,
    });
    expect(module.stop).toHaveBeenCalledTimes(1);
    expect(module.abort).toHaveBeenCalledTimes(1);
  });

  it('hands each event to its handler, and removes every listener', () => {
    const { voice, module } = loadedOn('ios');
    const listeners: Record<string, (event: unknown) => void> = {};
    const remove = jest.fn();
    module.addListener.mockImplementation(((name: string, listener: (event: unknown) => void) => {
      listeners[name] = listener;
      return { remove };
    }) as unknown as typeof module.addListener);
    const handlers = { onResult: jest.fn(), onNoMatch: jest.fn(), onError: jest.fn(), onEnd: jest.fn() };

    const subscription = voice.listenForVoice(handlers);
    const result = { isFinal: false, results: [{ transcript: 'milk', confidence: 0, segments: [] }] };
    listeners.result(result);
    listeners.nomatch(null);
    listeners.error({ error: 'network', message: 'offline' });
    listeners.end(null);
    subscription.remove();

    expect(handlers.onResult).toHaveBeenCalledWith(result);
    expect(handlers.onNoMatch).toHaveBeenCalled();
    expect(handlers.onError).toHaveBeenCalledWith('network');
    expect(handlers.onEnd).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledTimes(4);
  });
});

describe('the audio session', () => {
  /**
   * The seam loaded as on `os`, with every `end` listener it adds collected, and a way to send `end`.
   * React Native's index reads `Platform` lazily, so a call after loading sees the global one: set it too.
   */
  function withEnds(os: typeof Platform.OS) {
    const loaded = loadedOn(os);
    runningOn(os);
    const ends: ((event: null) => void)[] = [];
    loaded.module.addListener.mockImplementation(((name: string, listener: (event: null) => void) => {
      if (name === 'end') ends.push(listener);
      return { remove: jest.fn() };
    }) as unknown as typeof loaded.module.addListener);
    return { ...loaded, end: () => ends.forEach((listener) => listener(null)) };
  }

  it('hands the audio back on iOS, with notice, once every session started has ended', () => {
    const { voice, module, end } = withEnds('ios');

    voice.startListening('en-US');
    expect(module.setAudioSessionActiveIOS).not.toHaveBeenCalled();
    end();
    expect(module.setAudioSessionActiveIOS).toHaveBeenCalledWith(false, { notifyOthersOnDeactivation: true });

    module.setAudioSessionActiveIOS.mockClear();
    voice.startListening('en-US');
    voice.startListening('en-US');
    end();
    expect(module.setAudioSessionActiveIOS).not.toHaveBeenCalled();
    end();
    expect(module.setAudioSessionActiveIOS).toHaveBeenCalledTimes(1);
  });

  it('counts no session when starting throws, and survives a refused hand-back', () => {
    const { voice, module, end } = withEnds('ios');
    module.start.mockImplementationOnce(() => {
      throw new Error('no audio input');
    });
    expect(() => voice.startListening('en-US')).toThrow('no audio input');

    module.setAudioSessionActiveIOS.mockImplementation(() => {
      throw new Error('some I/O still running');
    });
    voice.startListening('en-US');
    expect(() => end()).not.toThrow();
    expect(module.setAudioSessionActiveIOS).toHaveBeenCalledTimes(1);
  });

  it.each(['android', 'web'] as const)('leaves the audio alone on %s', (os) => {
    const { voice, module, end } = withEnds(os);

    voice.startListening('pl-PL');
    end();

    expect(module.setAudioSessionActiveIOS).not.toHaveBeenCalled();
  });
});
