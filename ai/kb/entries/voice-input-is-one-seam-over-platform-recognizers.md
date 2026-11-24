---
id: voice-input-is-one-seam-over-platform-recognizers
title: Voice input goes through src/lib/voiceInput, and the four platforms' recognizers send different events, so heardFrom keeps finals plus the current partial instead of assuming a growing transcript
type: gotcha
status: current
tags: [voice, chat, testing, ios, android, web]
sources: [src/lib/voiceInput/constants.ts, ai/tasks/46-chat-voice-input/implementation-log-step-2.md, ai/tasks/46-chat-voice-input/description-step-1.md, src/lib/voiceInput/index.ts, src/screens/ChatScreen/useVoiceInput.ts, ai/suggestions/chat-voice.md]
last_verified: 2026-11-24
verify: grep -q 'MAIN_TAG\[locale\]' src/lib/voiceInput/index.ts && grep -q 'setAudioSessionActiveIOS(false' src/lib/voiceInput/index.ts && test -z "$(grep -rl "from 'expo-speech-recognition'" src | grep -v '^src/lib/voiceInput/')" && grep -q "jest.requireActual('../../lib/voiceInput')" src/screens/ChatScreen/index.test.tsx && grep -q "navigator?.permissions" src/lib/voiceInput/index.ts && grep -q 'active.current' src/screens/ChatScreen/useVoiceInput.ts
related: [supabase-client-module-boundary, expo-speech-recognition-is-outside-the-sdk-pin, voice-audio-goes-to-the-platform-recognizer, phone-is-the-product]
indexed: false
---

**The seam.** [src/lib/voiceInput/index.ts](../../../src/lib/voiceInput/index.ts) is the only importer
of `expo-speech-recognition`, as `src/lib/supabase.ts` is for supabase-js. The hook is
`src/screens/ChatScreen/useVoiceInput.ts`, the composer `src/screens/ChatScreen/Composer/`. Chat's
suite mocks the native-touching functions (`voiceAvailable`, `voiceLanguage`, `askToListen`,
`startListening`, `listenForVoice` and the rest) but keeps the pure ones (`pickVoiceLanguage`,
`heardFrom`, `draftWithWords`, `noteForError`…) real with
`...jest.requireActual('../../lib/voiceInput')`. That is possible, unlike for `listsApi`, only because
[jest.setup.ts](../../../jest.setup.ts) mocks `expo-speech-recognition` globally (recognition
unavailable), so requiring the real seam loads nothing native.

**Event shapes differ** (read from the 57.1.1 package source, not observed on a device):

- iOS 17: partials grow one transcript; one final at the end.
- iOS 18+: the module's workaround (`handleRecognitionResult`, `speechRecognitionMetadata.speechDuration > 0`)
  sends `isFinal: true` at each pause; later segments start with a space; the session ends with
  `isFinal: true, results: []`.
- Android 13+: `continuous: true` runs a segmented session: one final per segment, then the next
  segment's partials; an empty segment sends `nomatch` mid-session; any `onError` ends the session.
  Android 12 and older have no segmented session.
- Web: a final is only `results[resultIndex]`; a partial concatenates from `resultIndex` on.

So `heardFrom` keeps the committed finals plus the current partial, trimmed, one space between;
ignores an empty final; skips a final equal to the previous one with no partial between. Reading our
code alone suggests "the transcript grows", which breaks iOS 18+.

**Web quirks.** `requestPermissionsAsync()` and `getSupportedLocales()` are stubs there (always granted,
`[]`) that `console.warn`; the browser asks for the microphone at `start()` and fails with
`not-allowed`. So `askToListen` queries `navigator.permissions` for `microphone` (`denied` means
refused for good, no start). A listener's `remove()` leaves it attached to the running browser
recognizer, so handlers must ignore events after their session ended: `useVoiceInput` gates on its
`active` ref.

**Android's locale list is the wrong recognizer's.** `getSupportedLocales()` with no
`androidRecognitionServicePackage` asks the on-device recognizer (`[]` where there is none, and always
on Android 12 and older), while listening uses the default network service. So only iOS asks for the
list; Android and web take the device's tag in the interface language, else the interface locale, and
a `language-not-supported` error hides the Microphone for the app's run (`voiceLanguageRefused`).

**iOS picks the tag by `MAIN_TAG`, not "the first listed".** iOS's `getSupportedLocales()` is
alphabetical, so the first `en` tag is `en-AE` and the first `de` is `de-AT` (likewise `fr-BE`, `es-419`,
`it-CH`). `pickVoiceLanguage` therefore tries, in order: the device's tag if listed; `MAIN_TAG[locale]`
([constants.ts](../../../src/lib/voiceInput/constants.ts), a `Record<AppLocale, string>`, so a new
catalog must name one: `en-US`, `pt-PT`, `sv-SE`…) if listed; the list's first tag in that language;
`null`. Owner, 2026-11-24, after an `en-PL` device got `en-AE`. The no-list path (Android, web) is
unchanged. Measured on an iPhone 13, iOS 27.0.1 (62 tags): 16 of the 21 catalogs get a Microphone;
**sl, sr-Cyrl, sr-Latn, be and bg do not**, as Apple lists none of those languages.

**iOS ends listening about 5 s after the last speech** (measured, accepted by the owner). With
`continuous: true` and `requiresOnDeviceRecognition: false`, partials stopped at +3485 ms, then at +8493
a real `isFinal` (no error), `audioend`, `end` came: Apple's server recognizer ends it, and the package
resets only on an error or a real final. `iosTaskHint: 'dictation'` changed nothing. The words stay and
a tap goes on (description rule 7). Auto-restarting was offered and not chosen: do not add it unasked.

**The package never gives iOS's audio session back.** `setupAudioSession` activates `.playAndRecord`
with `.notifyOthersOnDeactivation` (meaningful only on deactivation) and `reset()` never deactivates, so
the user's music paused at the first tap and never resumed. `startListening` keeps one permanent `end`
listener and a count, `openSessions`; at 0 it calls `setAudioSessionActiveIOS(false,
{ notifyOthersOnDeactivation: true })`, errors swallowed. A count, because an `end` carries no session
id and a new session started before the old one's `end` would lose its audio to a per-session listener.

**Test gotcha: `Platform` is read lazily.** A suite that loads the seam in `jest.isolateModules` and sets
`OS` on the fresh `require('react-native').Platform` changes only reads made while loading; a
`Platform.OS` read inside a function called later resolves through React Native's lazy getter in the
main registry, i.e. the global `Platform` (iOS under jest-expo). The helper `withEnds` in
`src/lib/voiceInput/index.test.ts` therefore sets both. `src/lib/supabaseTarget/index.test.ts` uses the
same pattern for load-time reads only.

**Where voice can be checked.** Playwright's Chromium has `webkitSpeechRecognition`, so the Microphone
shows with no stand-in; a tap listens with no events and a stop gets `end` within a second. To drive
the flow, an init script installs a scripted `webkitSpeechRecognition` (an `EventTarget` with
`start`/`stop`/`abort`, Chrome-shaped `results`/`resultIndex`) and overrides
`navigator.permissions.query`; with both globals deleted the Microphone is absent. Simulators are
reported unable to recognise speech (iOS 26.4/26.5 forum reports; `@hzblj/expo-speech` on 26.5 and 27.0
runtimes; not tested here), so voice is checked on the iPhone 13.
