# Suggestion — speaking to the chat and hearing it answer

**Status:** proposal, not an approved step. Adopting any part of it needs a new
`ai/tasks/<n>/description-step-<n>.md` first, and
[scope-boundaries](../kb/entries/scope-boundaries.md) updated afterwards by the librarian: voice is
out of scope today. **Adopted in task 46** ([ai/tasks/46-chat-voice-input/](../tasks/46-chat-voice-input/),
2026-11-20): the speaking half of C1 with A1. Microphone and Send sit side by side, and Send while
listening stops and sends. Apple's servers are allowed, against the on-device mode recommended
below. V2 is (a), V5 and V6 are accepted, and V1 is settled by hiding the Microphone in languages
the recognizer lacks. Reading aloud (B1, B2), V3 and V4 remain proposals.

**Date:** 2026-11-20

**Source:** the owner asked what options there are for letting the user speak to the chat and hear
the answers. Voice is required on the phone and optional on web. This revisits "Extension 1 —
speaking to the chat" in [ai-chat.md](ai-chat.md) (2026-10-26) against the chat that task 36 built.
Where the two differ, this one is newer. Facts looked up on 2026-11-20 are listed at the end, with
their sources.

## The short version

- **The model keeps taking text and returning text.** Voice is two layers on the device: one turns
  speech into the message the user would have typed, the other reads the reply aloud. The server's
  loop, tools, handles, quarantined model and cards are unchanged.
- **Recommended first:** push-to-talk and read-aloud, both on the phone's own engines:
  `expo-speech-recognition` (third party, 57.1.1 for SDK 57) in on-device mode, plus `expo-speech`
  (in the SDK). It is free and private, adds no data processor, and gives web nearly for nothing in
  Chrome and Safari.
- **The risk is languages.** No source confirms that Apple's recognizer covers Belarusian, Bulgarian,
  Serbian or Slovenian, and on-device mode covers fewer languages than Apple's server mode. Measure
  on the iPhone 13 before building anything (order step 1).
- **Cloud recognition covers every language,** but recordings leave the phone, a new processor goes on
  the privacy pages and the consent sheet, and each message costs money. Use it for the gap
  languages only, if at all.
- **Cloud voices sound far better, but are the expensive part:** about five times a typed turn's model
  cost per reply. Leave them for later.
- **Not recommended:** a speech-to-speech model (OpenAI Realtime, Gemini Live, Mistral's voice
  agents). It would replace Haiku as the model that drives the tools, and lose every protection
  task 36 built.

## What changed since ai-chat.md's Extension 1

- **The recognition module exists for this SDK.** `expo-speech-recognition` has followed Expo's version
  numbers since SDK 56. 57.1.1 is the latest for SDK 57, and 58.0.1 is current (npm, 2026-10-29).
  Extension 1's "check that it supports SDK 57" is answered.
- **The reply can be read aloud exactly as shown.** Extension 1 said the voice could not say "you have
  milk, eggs and bread left", because the model never reads titles, and planned one Lingui template per
  card kind. Since task 36 step 7a the model writes handles (`⟦I3⟧`), and `ReplySwap`
  ([supabase/functions/chat/tools/handles/ReplySwap.ts](../../supabase/functions/chat/tools/handles/ReplySwap.ts))
  writes the real names into the streamed reply before it reaches the phone
  ([chat-model-sees-handles-never-text-or-ids](../kb/entries/chat-model-sees-handles-never-text-or-ids.md)).
  Speaking the `assistant` entry speaks the names. Templates are still needed for cards, which the app
  draws itself (Decision V3).
- **Apple's recognizer does not work on the current simulators.** `SFSpeechRecognizer` is unavailable or
  fails on the iOS 26.4 and 26.5 simulators (Apple developer forum). The SpeechAnalyzer-based
  `@hzblj/expo-speech` reports that the 26.5 and 27.0 simulator runtimes cannot transcribe. The
  prepared simulator is an iPhone 18 Pro on iOS 27
  ([native-build-toolchain](../kb/entries/native-build-toolchain.md)), so voice is checked on the
  registered iPhone 13.
- **Cloud recognition has an EU option with the Slavic languages.** Mistral says Voxtral Transcribe 3
  covers 50 languages, including all 24 official EU languages. Scaleway, where the chat's open-weight
  models were proven ([chat-open-models-run-on-scaleway-only](../kb/entries/chat-open-models-run-on-scaleway-only.md)),
  lists only `whisper-large-v3` for transcription.

## Hearing the user

### A1. The phone's own recognizer, `expo-speech-recognition` (recommended first)

- **Engines.** On iOS it wraps `SFSpeechRecognizer` (Siri's engine), not iOS 26's `SpeechAnalyzer`; its
  README says nothing of the newer one. On Android it wraps Google's `SpeechRecognizer`. On web it wraps
  the browser's `webkitSpeechRecognition`: Chrome desktop and Chrome on Android (Google's servers),
  Safari 16 and later (Siri must be on). Firefox, Brave and Chrome on iOS have none.
- **Live words.** Interim results stream while the user speaks, so the composer fills as they talk.
- **Vocabulary hints.** `contextualStrings` biases recognition towards given words. Passing the open
  list's item titles and the list names should help with "mozzarella" said in Polish. They never leave
  the phone in on-device mode.
- **On-device mode** (`requiresOnDeviceRecognition`). Audio stays on the phone, and iOS needs only the
  microphone permission, not the speech-recognition one (README). Without it, Apple's servers do the
  recognition: more languages, but Apple then processes the audio, which the privacy pages would have
  to say.
- **Languages.** Unconfirmed for Belarusian, Bulgarian, Serbian (both scripts) and Slovenian. No source
  found lists them, for either `SFSpeechRecognizer` or `SpeechTranscriber`. `getSupportedLocales()` on
  the phone is the only reliable answer.
- **Cost.** Free.

### A2. Cloud recognition

- **Shape.** The app records with `expo-audio` (SDK 57, "Recording sounds" in its docs) and posts the
  clip to a new Edge Function. That function calls a speech-to-text service and returns the text, which
  the app then sends to `chat` as a typed message would go. A separate function keeps `chat`'s JSON
  protocol unchanged.
- **Services.** Mistral Voxtral Transcribe 3 (EU, 50 languages, about $0.0035–0.008 a minute from
  third-party listings; read Mistral's own page before relying on it); `whisper-large-v3` on Scaleway;
  OpenAI, ElevenLabs or Deepgram outside the EU.
- **Gains.** Every one of the 20 languages, better with a foreign word inside a sentence, and the same
  behaviour in every browser.
- **Costs.**
  - Recordings leave the phone. That is a new processor on the privacy pages, and new wording on the
    consent sheet, which means bumping `CONSENT_VERSION`
    ([src/state/ChatContext/constants.ts](../../src/state/ChatContext/constants.ts); see
    [chat-phone-side-streams-and-keeps-the-conversation-in-memory](../kb/entries/chat-phone-side-streams-and-keeps-the-conversation-in-memory.md))
    so every account is asked again.
  - The user sees no words until they stop speaking, then waits about a second more for upload and
    transcription, unless a streaming endpoint is used.
  - A 5-second clip costs $0.0003–0.0007, which is half to all of a typed turn's model cost ($0.00065,
    [chat-cost-and-size-measured](../kb/entries/chat-cost-and-size-measured.md)). It must be counted
    in `ai_usage` against `CHAT_DAILY_LIMIT_USD`.
  - The service's API key lives in the function's secrets, as the model keys do.

### A3. Both: the phone where it can, the cloud for the rest

The app uses A1 when `getSupportedLocales()` lists the interface language, and A2 otherwise. It has
both costs in code. The processor and consent change still apply, because some users' audio leaves
the phone. Choose it only if A1 misses languages the owner wants voice in.

### Rejected: a bundled on-device Whisper model

`whisper.rn` or WhisperKit cover every language and keep audio on the phone. But the model is a
75–500 MB download, and it is slow on an iPhone 13. That cost is not worth paying for push-to-talk
over a shopping list.

## Speaking the answer

### B1. `expo-speech`, system voices (recommended first)

- **What it is.** In the SDK 57 docs, free, offline, and on web it uses the browser's `speechSynthesis`.
  `getAvailableVoicesAsync()` lists the voices, and `onDone`/`onStopped` say when speech has finished.
- **Silent mode.** The SDK 57 docs say it makes no sound on an iPhone in silent mode. Its iOS option
  `useApplicationAudioSession` hands speech the app's own audio session, which is the usual way around
  that. Check this on the phone.
- **Voices.** Quality depends on which voices the device has: the default ones are plainer than the
  "enhanced" ones a user can download in Settings. Check that Belarusian and Serbian voices exist.

### B2. A cloud voice

- **Services.** Mistral Voxtral TTS (about $13–16 per million characters, third-party figures), OpenAI or
  ElevenLabs.
- **Gains.** Natural voices, the same in every language and on every device.
- **Costs.**
  - The reply text goes to another processor, list and item names included.
  - A 200-character reply costs about $0.003, about five times a typed turn's model cost. Under
    `CHAT_DAILY_LIMIT_USD` (0.25) a user would get about 65 spoken turns a day instead of about 380.
  - Audio has to stream and play through `expo-audio`, sentence by sentence, or the user waits for the
    whole reply to be synthesised.

## The shape of a conversation

### C1. Push-to-talk with read-aloud (recommended first)

- **Speaking.** A microphone button takes Send's place in the composer while the box is empty
  ([src/screens/ChatScreen/index.tsx](../../src/screens/ChatScreen/index.tsx)). Recognised words fill
  the draft. On iOS non-continuous recognition stops by itself after about 3 seconds of silence
  (README).
- **Listening.** The reply is spoken sentence by sentence as the `assistant` entry streams in
  `ChatProvider` ([src/state/ChatContext/index.tsx](../../src/state/ChatContext/index.tsx)). Stop, New
  chat and leaving the screen silence it.
- **When the voice is on.** Either always after a spoken message, or behind a speaker toggle. A typed
  message is probably not answered aloud.

### C2. Hands-free

The microphone reopens when the spoken reply ends. This needs echo cancellation
(`iosVoiceProcessingEnabled`), a way to talk over the voice, ducking music, and handling phone
calls. It is a larger, separate project. Extension 1 said the same.

### C3. Speech-to-speech models (rejected)

OpenAI Realtime, Gemini Live and Mistral's Voice Agents API ($0.04–0.08 a minute) answer fastest and
sound the most natural. But each puts its own model in charge of the tool calls, in place of the loop
in [supabase/functions/chat/](../../supabase/functions/chat/). Lost would be the handles, the
quarantined model
([chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md)),
the confirmation cards, the per-user allowance, and every eval result measured on Haiku 5.5.

## Decisions to make before any code

| # | Question | Why it blocks | Options |
|---|---|---|---|
| V1 | **Which languages get voice?** | It decides between A1 alone and A3. | Proposed: measure first (order step 1). If A1 misses some of the 20, either (a) hide the microphone in those languages, or (b) add A2 for them, with its processor and consent change. |
| V2 | **Send at once, or let the user check the words first?** | A misheard item name lands in a list. | (a) The words wait in the composer, editable, and the user taps Send; (b) send when speech ends, and rely on Undo and the cards. Proposed: (a) first. It is closer to typing, and it needs no new safety reasoning. |
| V3 | **How does a voice user answer a confirmation card?** | Six actions always wait for a tap, more when marked ([chat-marks-make-a-call-wait-for-a-card](../kb/entries/chat-marks-make-a-call-wait-for-a-card.md)). | (a) The voice reads the card and says to tap it; (b) a spoken "yes" or "no" answers it. A misheard "yes" removes a person or a list, and the card's text is drawn by the app, so either way it needs a spoken Lingui template per card kind. Proposed: (a). |
| V4 | **Are the fainter "Let me check…" notes spoken?** | Tools run for seconds, and silence by voice feels broken (ai-chat.md's latency point). | `aside` entries ([src/state/ChatContext/types.ts](../../src/state/ChatContext/types.ts)) are the model's text before a tool call. Speaking them fills the gap but sometimes says something odd. Alternatively, speak a fixed short line per `working` state (`read`/`write`). |
| V5 | **Web: which browsers?** | It is optional on web. | Proposed: show the microphone only where `isRecognitionAvailable()` says yes, and accept that Chrome sends the audio to Google. The privacy pages would have to say so. |
| V6 | **Android?** | The module covers Android, but the project tests on iOS only, and the Android dev client is behind ([native-build-toolchain](../kb/entries/native-build-toolchain.md)). | Proposed: build for both, check on iOS only, and record Android as unverified, as other steps have. |

## What any option needs

- **A new native build, which the owner runs.** `expo-speech-recognition` has a config plugin. Its
  `microphonePermission` (and `speechRecognitionPermission`, unless on-device only) strings go in
  [app.json](../../app.json). Agents never build the iOS dev client on this Mac
  ([native-build-toolchain](../kb/entries/native-build-toolchain.md)). `expo-speech` alone needs no
  permission. Read the SDK 57 docs before writing the code (AGENTS.md).
- **Translated permission strings.** iOS shows them in the device's language, so the 20 languages need
  them. That is a translation run, which costs money and needs the owner's go-ahead
  ([lingui-message-conventions](../kb/entries/lingui-message-conventions.md)). New UI strings (the
  microphone's label, spoken card templates) go the same way.
- **One seam for tests.** Only one module should import the two native modules, in the way only
  `chatApi` knows the chat's wire format. Jest then mocks that module. Maestro cannot speak into a
  microphone, so flows feed in text.
- **Checking on the iPhone 13.** The simulators cannot recognise speech (above).
- **The gate stays.** Voice lives inside the chat, so it inherits `chatAvailable()`: local and staging
  only, never production.
- **Site pages.** Bring the privacy pages in [site/free](../../site/free) in line: on-device recognition
  needs a sentence, and a cloud service needs a processor entry with its retention.

## Suggested order

1. **Measure, before building.** On the iPhone 13, log `getSupportedLocales()` (its `locales`, and
   its `installedLocales`, the ones usable on-device) and `Speech.getAvailableVoicesAsync()`, and
   compare them with the 20 interface languages. This settles V1, and it needs the native build
   anyway.
2. **C1 with A1 and B1:** microphone in the composer, words into the draft (V2 (a)), reply read aloud,
   cards read but tapped (V3 (a)). Web where the browser supports it.
3. **The gap languages,** by V1's answer: hide the microphone, or add A2 for them.
4. **Later, each its own decision:** B2 cloud voices, C2 hands-free, and Extension 2 of
   [ai-chat.md](ai-chat.md) (a deep link that opens the chat with the microphone on).

## Facts looked up (2026-11-20)

- `expo-speech-recognition`: versions on npm (`npm view`); README of 57.1.1 for engines, the
  platform and browser tables, `contextualStrings`, on-device permissions and
  `iosVoiceProcessingEnabled` — [github.com/jamsch/expo-speech-recognition](https://github.com/jamsch/expo-speech-recognition).
- `expo-speech` and `expo-audio`, SDK 57 —
  [docs.expo.dev/versions/v57.0.0/sdk/speech](https://docs.expo.dev/versions/v57.0.0/sdk/speech/),
  [docs.expo.dev/versions/v57.0.0/sdk/audio](https://docs.expo.dev/versions/v57.0.0/sdk/audio/).
- Simulator failures —
  [Apple developer forum thread 840302](https://developer.apple.com/forums/thread/840302);
  [@hzblj/expo-speech 0.1.3 release notes](https://github.com/hzblj/expo-speech/releases/tag/%40hzblj/expo-speech%400.1.3).
- Apple's languages: no list found naming be, bg, sr or sl; SpeechTranscriber at 42 locales in 22
  languages, none of the four — [LoroNote, 2026-08](https://loronote.com/en/blog/apple-speechanalyzer-vs-whisper).
- Voxtral — [mistral.ai/news/voxtral-3](https://mistral.ai/news/voxtral-3/); prices from third parties,
  conflicting — [voiceaicost.com](https://www.voiceaicost.com/mistral-voxtral/pricing),
  [tokencost.app](https://tokencost.app/models/voxtral-tts).
- Scaleway's audio models —
  [scaleway.com supported models](https://www.scaleway.com/en/docs/generative-apis/reference-content/supported-models/)
  (page about 98 days old when read).
