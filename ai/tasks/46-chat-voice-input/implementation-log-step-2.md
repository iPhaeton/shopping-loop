# Step 2 — implementation log: the Microphone in the chat

Done 2026-11-24 on `feat/ai-chat-voice`, from `948673a`. The owner committed the first version as `aa328b0`. After
the owner's phone passes, two fixes followed in the working tree: handing the iOS audio session back, and the
main-region rule. Verified by tests, on web by the agent, and on the iPhone 13 by the owner ("All checks are fine").

## Owner's decisions (2026-11-24)

| question | answer |
|---|---|
| The two iOS usage strings (description's proposal) | **As proposed** (§ Native configuration) |
| "Do you take Android into account as well?" (mid-plan) | Answered with § Android below; plan approved |
| Music paused by listening | **Pause, then resume**: hand the audio session back when listening ends |
| Listening ends at a pause on iOS 27 | Log the events first; then try `iosTaskHint: 'dictation'`; it did not help: **"I accept this behaviour"** (rule 7 as written). Auto-restart was offered and not chosen |
| Rule 3 took `en-AE` from Apple's alphabetical list | **"Do your proposed fix"**: a main region per language, US English |

## Native configuration

- `npx expo install expo-speech-recognition@~57.1.1` → `"expo-speech-recognition": "~57.1.1"`. **A bare
  `npx expo install expo-speech-recognition` would have installed 58.0.1:** the package is not in SDK 57's
  `node_modules/expo/bundledNativeModules.json`, so `expo install` takes `latest`. Nothing else added.
- `app.json` plugin, English until step 3:
  - `microphonePermission`: "ShoppingLoop uses the microphone only while you speak to the AI assistant, to turn what
    you say into a message."
  - `speechRecognitionPermission`: "Apple's speech recognition turns what you say to the AI assistant into text. To do
    this, your recording may be sent to Apple."
  - No `androidSpeechServicePackages`: the plugin's default is `com.google.android.googlequicksearchbox`.
- No new entitlement: speech recognition needs only the usage strings.

## What changed

| file | change |
|---|---|
| `src/lib/voiceInput/{index,types,constants}.ts` | new: the seam, only importer of `expo-speech-recognition`; `MAIN_TAG`; the iOS audio hand-back |
| `src/lib/voiceInput/index.test.ts` | new, 115 tests |
| `src/screens/ChatScreen/useVoiceInput.ts` | new: rules 1–10 |
| `src/screens/ChatScreen/Composer/{index.tsx,styles.ts,types.ts}` | new: note row and pill (box, Microphone, Send/Stop); composer styles moved here from `ChatScreen/styles.ts` |
| `src/screens/ChatScreen/{utils,types}.ts` | new: `voiceNoteText`, `noteHasSettings`; `VoiceInputOptions` |
| `src/screens/ChatScreen/{index.tsx,useChatScreen.ts,constants.ts,styles.ts}` | renders `Composer`; calls `useVoiceInput`; `canSend` true while listening; `VOICE_FINISH_MS = 2000` |
| `src/components/icons/{MicIcon,WaveIcon}.tsx`, barrel | step 1's glyphs |
| `jest.setup.ts` | `expo-speech-recognition` mocked, unavailable by default, `setAudioSessionActiveIOS` included |
| `src/screens/ChatScreen/index.test.tsx` | the seam mocked over `jest.requireActual`; 29 Microphone tests (77 in the suite) |
| `src/locales/*` | 14 new messages (step 1's table); the placeholder comment now "Fits about 24 characters on one line"; the other catalogs empty for them until step 3 |

## The seam, `src/lib/voiceInput/`

- **Reaches the recognizer** (Chat's suite mocks these): `voiceAvailable`; `knownVoiceLanguage`, synchronous (`null`
  no voice, `undefined` until the iOS list was fetched once, else the tag), so Chat draws the Microphone in its first
  frame on later opens; `voiceLanguage`, asynchronous; `voiceLanguageRefused`; `askToListen`; `startListening`;
  `stopListening`; `abortListening`; `listenForVoice` → `{ remove }`.
- **Pure** (real in both suites): `pickVoiceLanguage`, `permissionFrom`, `heardFrom`/`heardText` over `NO_WORDS`,
  `draftWithWords`, `noteForError(code, os)` with `NOTE_FOR_ERROR`.
- Chat's suite keeps the pure functions with `...jest.requireActual('../../lib/voiceInput')`. That works here, unlike
  `listsApi`, because `jest.setup.ts` already mocks the native module the seam imports.

## The language (D4, as changed)

`pickVoiceLanguage(locale, deviceTags, list)`:
1. the first device tag in the interface's language that the list holds (`pl-PL` for `pl`);
2. **`MAIN_TAG[locale]` if listed** — en-US, de-DE, fr-FR, es-ES, it-IT, pt-PT, sv-SE, nb-NO, fi-FI, pl-PL, cs-CZ,
   sk-SK, sl-SI, hr-HR, hu-HU, sr-RS (both scripts), be-BY, ru-RU, uk-UA, bg-BG. It is a `Record<AppLocale, string>`,
   so a new catalog must name one. It replaces the description's `pt-PT` rule, which is its special case;
3. the list's first tag in that language;
4. `null`, which hides the Microphone.

Tags compare case-insensitively with `_` read as `-`. **Only iOS asks for a list (a departure).** Without a package,
Android's `getSupportedLocales()` asks `createOnDeviceSpeechRecognizer`, not the network recognizer `start` uses, and
resolves `[]` where on-device recognition is missing. The web has none. So Android and web take the device tag in
that language, else the interface locale, and a `language-not-supported` error hides the Microphone.

**Why rule 2 exists:** iOS returns its list sorted alphabetically. Under the description's rules the owner's `en-PL`
(not listed) fell to the first `en-*`, `en-AE`. A device whose region Apple lacks would get `de-AT`, `fr-BE`,
`es-419` or `it-CH` the same way.

## Event shapes, read from 57.1.1's source

| platform | `result` events | other |
|---|---|---|
| iOS 17 | partials grow one transcript; one final at the end | — |
| iOS 18+ | the module's iOS-18 workaround (`speechRecognitionMetadata.speechDuration > 0`) may send `isFinal: true` at a pause; later segments start with a space; an empty `isFinal` may end the session | it suppresses the `nomatch` that empty final would cause |
| iOS 27.0.1, observed | partials, then **one real `isFinal` ~4–5 s after the last speech, which ends the session** (§ The phone) | the workaround did not fire |
| Android 13+ | `continuous` feeds the module's own audio as a segmented session: a final per segment (`onSegmentResults`), then the next segment's partials | an empty segment sends `nomatch` mid-session; any `onError` ends the session |
| Android ≤12 | no segmented session; long silence extras (600 s) the engine may ignore | `getSupportedLocales` resolves `[]` |
| web | the module maps the browser's `results`: a final is `results[resultIndex]` only; a partial concatenates from `resultIndex` on | `requestPermissionsAsync()` and `getSupportedLocales()` are stubs (granted / `[]`) with a `console.warn` |

One builder serves all: committed finals plus the current partial, each trimmed, joined by one space. An empty final is
ignored; a final equal to the previous final, with no partial between, is a repeat and skipped.

**On web, `remove()` leaves the listener attached to the running browser recognizer** (`_speechRecognitionRef`), so the
hook's handlers ignore events once their session is over.

## The iOS audio session

The package sets `.playAndRecord` / `.measurement` and calls `setActive(true, options: .notifyOthersOnDeactivation)`,
an option that only means something on deactivation. Its `reset()` never deactivates the session, so Spotify paused at
the first tap and never resumed. `startListening` on iOS now keeps one permanent `end` listener and a count of sessions
started and not yet ended (`openSessions`). At 0 it calls `setAudioSessionActiveIOS(false, { notifyOthersOnDeactivation:
true })`, errors swallowed. It is a count, not a per-session listener, because an `end` carries no session id: a
session started before the old one's `end` would otherwise lose its audio. A `start` that throws is not counted.
Android and web are untouched. Confirmed on the phone: "Music is fine now."

## Android (D6: built for, checked on iOS only)

The same code runs on Android: the default Google service over the network, a segmented session on Android 13+, no
punctuation (Android adds it only on-device), the microphone permission alone. The first refusal leaves `canAskAgain`
true and shows the plain note. The second is for good and shows the Android text with `Settings`
(`Linking.openSettings()`). `speech-timeout` means nothing was heard; `client`, `too-many-requests` and `unknown` get
the generic note. The installed Android dev client is stale and was not rebuilt. **Nothing on Android was run.**

## Decisions within the description

1. **Web permission.** `askToListen` on web asks `navigator.permissions.query({ name: 'microphone' })`: `denied` gives
   the web for-good note without starting; otherwise the browser asks at `start()`. A `not-allowed` error on web gives
   the may-ask-again note, and the next tap shows the for-good one if the browser now blocks.
2. **Nothing heard** shows only when the session heard no words: Android's mid-session `nomatch` and a `no-speech`
   after words show none. It shows for a stop with no words and for an end with no words. It does not show when Send
   while listening sends typed text.
3. **`language-not-supported`** hides the Microphone at once (hook state) and for the app's run
   (`voiceLanguageRefused`, so reopening Chat keeps it hidden) until the interface language gives another tag.
4. **Abort on `AppState` `'background'`, not `'inactive'`**, which iOS also reports for its permission alerts and
   Control Center.
5. **A turn starting while listening** (a card answered) stops listening; the words stay.
6. **The finish timer covers a second Microphone tap too**, not only Send: a recognizer that never sends `end` after
   `stop()` is aborted after 2 s, and the box becomes editable.
7. **`pseudo`** (dev builds) listens as `en`.
8. Notes are read once with `AccessibilityInfo.announceForAccessibility`, as the working line is.
9. **The ~5 s cutoff on iOS 27 is accepted** (owner). Do not add auto-restart without asking.

## Verification

### Checks

- `npm test`: 92 suites, 2,449 tests. `voiceInput`: 115; Chat: 77, 29 of them for the Microphone.
- `npm run typecheck` clean. `npm run rules:check`: 0 to fix.
- `npm run kb:check`: 0 errors. `npm run kb:audit` (after the first version): 0 errors.
- `npm run i18n:extract`, `i18n:compile`, `i18n:check`: PASS. Each other catalog misses 131 messages: the chat's own
  untranslated strings (task 36) plus these 14.

### Test gotchas met

- RNTL 14's `screen.unmount()` must be awaited. Unawaited, it emptied every later render in the suite (67 failures).
- React Native's index reads `Platform` lazily. Inside `jest.isolateModules`, setting `OS` on the fresh `Platform`
  reaches only load-time reads; a call made afterwards sees the global one. So the audio tests set both.

### Web, by the agent

Chromium (Playwright) at 390×844, the local stack, `maya3@example.com`'s session. The agent restarted the stack with
`CHAT_PROVIDER=fake`; the owner later restarted it on Anthropic. An init script installed a scripted
`webkitSpeechRecognition`: an `EventTarget` with `start`/`stop`/`abort`, Chrome-shaped `results`/`resultIndex`, and
`navigator.permissions.query` answering a chosen state for `microphone`. It was not kept.

| rule | seen |
|---|---|
| 1 | absent under the consent sheet; present after Turn on |
| 2 | faded and inert while a `{"fake": [], "waitMs": 8000}` turn ran |
| 3 | `start('en-US', continuous, interim, 1)`; read-only box, `Listening…`, Send enabled |
| 4 | `add milk` → `add milk and two bags`; typed `Add milk and` + heard `two bags of flour` |
| 5 | second tap: still listening until `end`; a final after `stop` included; box editable, no note |
| 6 | Send: nothing sent before `end`; one `/functions/v1/chat` request, `input.text` "Add milk and two bags of flour". With no `end`, "Coffee beans" was sent between 1.5 and 2.5 s, `abort` logged, late events ignored |
| 7 | `nomatch`, final `Eggs`, `end`: words stay, no note |
| 8 | tab hidden (`visibilitychange`): `abort`, words kept. Back while listening: `abort`, draft kept on reopening |
| 9 | Microphone hidden with its note, still hidden after Back and reopening |
| 10 | offline note, cleared by a keystroke; nothing-heard note, cleared by the next tap. Web refusals: may-ask-again after `not-allowed`; the two-line for-good note, no Settings and no `start` when the permission is `denied` |

**Playwright's Chromium has `webkitSpeechRecognition` and `SpeechRecognition`**, so without the stand-in the Microphone
shows (D5: `isRecognitionAvailable()` decides). There, a tap listens with no events, and a second tap gets `end` within
a second and the nothing-heard note. The description expected absence in plain Playwright Chromium. With both globals
deleted, as in Firefox, the Microphone is absent.

Screenshots are in `screenshots/step-2/` (`web-*.png`, 390×844 at DPR 1), compared with step 1's images:
- `new`, `listening`, `joined`, `working`, `nothing` and `failed` match in place and size; the web lacks the status
  bar and home indicator.
- `web-denied.png` is the web's two-line note. The iOS note with `Settings` was checked on the phone.
- `web-no-recognizer.png` shows the composer with no Microphone.

### The phone, by the owner

The iPhone 13 ("iPhone (153)", iOS 27.0.1). Simulators reportedly cannot recognise speech
(`ai/suggestions/chat-voice.md`); this was not tested. Commands, from the repo root:

```
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo prebuild --platform ios --no-clean
cd ios && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 pod install && cd ..
EXPO_PUBLIC_SUPABASE_TARGET=local EXPO_PUBLIC_SUPABASE_URL_LOCAL=http://192.168.99.182:54321 npx expo start --dev-client
# in a second terminal:
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npm run ios -- --device "iPhone (153)"
```

The Mac's address was 192.168.99.182 (`ipconfig getifaddr en0`); `.env` was untouched. The two later fixes were
JavaScript only and reached the phone through a Metro reload.

| check | result |
|---|---|
| both permission prompts and their text | fine |
| English dictation, words live | fine; under `en-US` after the region fix |
| Polish dictation | fine: the interface followed the device to Polish, listening ran in `pl-PL`, "Cześć jak się masz" arrived live and exact |
| stop by Microphone; Send while listening | as expected |
| a long pause | **ends ~4–5 s after the last speech** (below); accepted |
| switching to another app while listening | listening stops (rule 8) |
| music playing before | Spotify paused and did not resume; after the hand-back: "Music is fine now" |
| a call or Siri; refusing, then Settings; VoiceOver; the look against step 1's images | "All checks are fine" (owner's screenshots, not in the repo) |

The pause, from a temporary `__DEV__` event log (English, one word, then silence):

```
+0 start / +0 audiostart
+2168 result final=false ["Hello"]
+3485 result final=false ["Hello"]
+8485 result final=false ["Hello"]
+8493 result final=true ["Hello"]
+8501 audioend / +8502 end
```

iOS 27's server recognizer ends the task with a real `result.isFinal`, no error, in `continuous` mode. With
`continuous`, the package resets only on an error or a real `isFinal` (`ios/ExpoSpeechRecognizer.swift`), and its
3-second timer runs only when not continuous. Nothing in `useVoiceInput` stops on silence. `iosTaskHint: 'dictation'`
made no difference and was removed.

After the region fix, the same log showed `start lang=en-US` (device `en-PL`) and, with the phone in Polish,
`start lang=pl-PL`; both ended ~4 s after the last word. Neither final had punctuation ("Hello", "Cześć jak się
masz") despite `addsPunctuation: true`. That is Apple's output, not a defect in the app.

The temporary logs (`logVoiceLanguages`, `logVoiceEvents`) were added for these checks and are removed.

## Languages on iOS

iPhone 13, iOS 27.0.1, 2026-11-24. Device languages: `en-PL, pl-PL, be-PL, ru-PL`. `getSupportedLocales().locales`
(62, sorted alphabetically): ar-SA, ca-ES, cs-CZ, da-DK, de-AT, de-CH, de-DE, el-GR, en-AE, en-AU, en-CA, en-GB, en-ID,
en-IE, en-IN, en-NZ, en-PH, en-SA, en-SG, en-US, en-ZA, es-419, es-CL, es-CO, es-ES, es-MX, es-US, fi-FI, fr-BE,
fr-CA, fr-CH, fr-FR, he-IL, hi-IN, hi-IN-translit, hr-HR, hu-HU, id-ID, it-CH, it-IT, ja-JP, ko-KR, ms-MY, nb-NO,
nl-BE, nl-NL, pl-PL, pt-BR, pt-PT, ro-RO, ru-RU, sk-SK, sv-SE, th-TH, tr-TR, uk-UA, vi-VN, wuu-CN, yue-CN, zh-CN,
zh-HK, zh-TW.

| locale | tag (this device and any device) | before the region fix |
|---|---|---|
| en | en-US | en-AE |
| de | de-DE | de-AT |
| fr | fr-FR | fr-BE |
| es | es-ES | es-419 |
| it | it-IT | it-CH |
| pt-PT | pt-PT | |
| sv | sv-SE | |
| nb | nb-NO | |
| fi | fi-FI | |
| pl | pl-PL | |
| cs | cs-CZ | |
| sk | sk-SK | |
| sl | none | |
| hr | hr-HR | |
| hu | hu-HU | |
| sr-Cyrl | none | |
| sr-Latn | none | |
| be | none | |
| ru | ru-RU | |
| uk | uk-UA | |
| bg | none | |

**16 of 21 get voice on iOS 27; sl, sr-Cyrl, sr-Latn, be and bg do not.** The two tables matched, because none of the
owner's device tags except `pl-PL` is on the list.

## Unverified

- Android, on any device or emulator (D6).
- Real browsers: Chrome with Google's recognizer, and Safari. Only the scripted recognizer and Playwright's Chromium
  ran.
- That simulators cannot recognise speech: reported by the suggestion, not tried.
- iOS 17 and 18's event shapes: read from the package source only; the phone runs iOS 27.

## KB

All by `kb-writer`, 2026-11-24.

| entry | change |
|---|---|
| `expo-speech-recognition-is-outside-the-sdk-pin` | new (gotcha): a bare `expo install` takes the SDK 58 line; pin by hand |
| `voice-input-is-one-seam-over-platform-recognizers` | new (gotcha): the seam and its suites; per-platform event shapes; web stubs and listener removal; Android's on-device locale list; Playwright's Chromium recognizer; simulators reported unable to recognise speech. Then: the main-region rule and the five iOS 27 languages without voice; the accepted ~5 s cutoff, not to be auto-restarted unasked; the audio hand-back through `openSessions`; RN's lazy `Platform` under `jest.isolateModules` |
| `voice-audio-goes-to-the-platform-recognizer` | new (decision): where each platform sends audio (D2, D5); no `contextualStrings`, no recording; two iOS permissions |
| `scope-boundaries` | voice input to the chat is in since task 46; a task 46 row with D9's outs and the five languages without voice on iOS 27 |
| `phone-is-the-product` | task 46 step 2 checked on the iPhone 13 by the owner, unverified on Android |
| `expo-sdk-version`, `anthropic-is-the-chats-processor` | `related:` links |

The three new entries are `indexed: false`, because `INDEX.md` is over its word budget.

## Next

- Step 3 translates the 14 messages and the two iOS usage strings. It is paid, on the owner's go-ahead.
- Step 4 adds the voice to the privacy pages (EN + PL).
