# Task 46, step 2 — The Microphone in the chat

The requests and decisions D1–D9 are in [description-step-1.md](description-step-1.md). Read that first. **This step
needs step 1**: build to its images, and take every visible string and VoiceOver label from its log. Where its prose and
its images differ, the images win.

**Read before writing code:** the SDK 57 docs (AGENTS.md); the README of `expo-speech-recognition` 57.1.1, for option and
event names, which this description quotes from but does not replace; and
[coding-rules](../../kb/entries/coding-rules.md), [chat-phone-side-streams-and-keeps-the-conversation-in-memory](../../kb/entries/chat-phone-side-streams-and-keeps-the-conversation-in-memory.md),
[supabase-client-module-boundary](../../kb/entries/supabase-client-module-boundary.md) (the seam pattern),
[queries-go-through-a11y-labels](../../kb/entries/queries-go-through-a11y-labels.md),
[lingui-message-conventions](../../kb/entries/lingui-message-conventions.md),
[native-build-toolchain](../../kb/entries/native-build-toolchain.md),
[supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md),
[edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md).

## What the user sees

Chat's composer holds Microphone and Send. Tapping Microphone the first time, iOS asks for the microphone, then for speech
recognition. Allowed, the Microphone fills and its glyph becomes a sound wave, the box shows "Listening…", and words
appear as the user speaks, after anything already typed. Tapping Microphone again stops; the words stay, editable, and
the user taps Send. Tapping Send while listening stops and sends what was heard. While the assistant answers, Microphone is disabled. A refusal, silence or
a failure shows one quiet line above the composer.

## Install and native configuration

- `npx expo install expo-speech-recognition`, which must resolve to `~57.1.1`. Nothing else is added: no `expo-speech`,
  no `expo-audio`.
- Its config plugin in [app.json](../../../app.json), with English usage strings. Proposed, final wording the owner's:
  - `microphonePermission`: "ShoppingLoop uses the microphone only while you speak to the AI assistant, to turn what you
    say into a message."
  - `speechRecognitionPermission`: "Apple's speech recognition turns what you say to the AI assistant into text. To do
    this, your recording may be sent to Apple."
  - `androidSpeechServicePackages`: the plugin's default.
  `ShoppingLoop` is never translated (scope-boundaries). Step 3 translates both strings.
- **Agents never build the iOS dev client** ([native-build-toolchain](../../kb/entries/native-build-toolchain.md)). An
  `app.json` edit needs a prebuild before `npm run ios`, and prebuild cleans by default. Write the owner's exact commands
  into the log: prebuild, then the build onto the iPhone 13. No Android build: the Android dev client is behind (D6).

## One module owns the recognizer: `src/lib/voiceInput/`

Only this module imports `expo-speech-recognition`, as only `src/lib/supabase.ts` imports supabase-js. Screens and hooks
import it; tests mock it. It exposes, in names the implementer chooses:

- **Availability:** `isRecognitionAvailable()`.
- **The language (D4).** A pure function from the interface locale (`AppLocale`), the device's locale tags
  (`getLocales()` from `expo-localization`) and the recognizer's list (`getSupportedLocales().locales`) to a recognizer tag,
  or `null`, which hides the Microphone:
  1. the first device tag whose language subtag is the interface locale's and which the list holds (`pl-PL` for `pl`);
  2. for `pt-PT`, `pt-PT` if listed;
  3. the first listed tag with that language subtag;
  4. otherwise `null`.
  `sr-Cyrl` and `sr-Latn` both match the subtag `sr`. Compare case-insensitively, with `_` read as `-`. **When the list
  can't be had** (web, Android 12 and earlier, an error), use rule 1's device tag if its language matches, else the
  interface locale itself, and let a `language-not-supported` error hide the Microphone (below).
- **Permission:** `requestPermissionsAsync()` (both on iOS, the microphone alone on Android and web), mapped to granted,
  refused-may-ask-again, and refused-for-good (`canAskAgain` false). On iOS a refusal is for good after the first prompt.
- **Listening:** start with `lang`, `interimResults: true`, `continuous: true`, `maxAlternatives: 1`,
  `addsPunctuation: true` and `requiresOnDeviceRecognition: false` (D2). No `contextualStrings` (D9), no recording
  persisted. Stop (`stop()`, which still delivers the final words) and abort (`abort()`, which ends with an `aborted`
  error to be ignored).
- **The words heard.** Build one string per session from `result` events, correct on each platform: on iOS the transcript
  grows within the session and one final result comes before the end; on Android 13 and later continuous mode runs in
  segments, each final result followed by a new segment's partials; on web the results are a list of segments. Committed
  finals plus the current partial, joined with single spaces.
- **Errors** as one of the notes (below), from the module's error codes.

## Behaviour, precisely

1. **Shown** when the chat is usable (the consent sheet is not up), recognition is available, and the language is not
   `null`. Otherwise absent, not disabled.
2. **Disabled while a turn runs** (`phase` `sending` or `streaming`, `busy` in
   [useChatScreen.ts](../../../src/screens/ChatScreen/useChatScreen.ts)), when Send is Stop. Enabled while cards wait
   (`awaiting`): a message sent then cancels them, as a typed one does.
3. **Tap to start.** Dismiss the keyboard; ask permission if not yet granted; on a refusal show the refused note (with
   Settings when refused for good) and stop. Then start listening. Clear any note.
4. **While listening** the draft is what was typed before, a single space when it doesn't end in whitespace and words were
   heard, then the words heard so far. Write it through `setDraft` from
   [ChatContext](../../../src/state/ChatContext/index.tsx), so it is the same draft the user would type into and survives
   leaving Chat. The box is not editable. Its placeholder is step 1's listening text. Send is enabled.
5. **Tap Microphone again:** stop, wait for `end`, put the final words in, make the box editable.
6. **Send while listening:** stop, then send the draft, final words included, through the same `send(draft, listId)` Send
   calls, once `end` arrives or after `VOICE_FINISH_MS` (proposed 2,000 ms), whichever is first. A blank draft is refused
   as today.
7. **The engine ends on its own** (an Apple server request's length cap, Android 12 and earlier, which have no continuous
   mode): listening ends and the words stay.
8. **Leaving Chat** (the screen unmounting) **or the app leaving the foreground** (`AppState`): abort. The words heard so
   far are already in the draft.
9. **A `language-not-supported` error** hides the Microphone until the interface language changes, with the failure note.
10. **Notes** (step 1's wording), one at a time, cleared by the next Microphone tap or keystroke:

    | note | error codes |
    |---|---|
    | refused, with Settings (`Linking.openSettings()`) when refused for good | `not-allowed`, a refused permission |
    | nothing heard | `no-speech`, `speech-timeout`, the `nomatch` event, or a stop with no words |
    | no connection | `network` |
    | microphone in use or interrupted | `audio-capture`, `busy`, `interrupted` |
    | unavailable | `service-not-allowed`, `language-not-supported` |
    | none | `aborted` |
    | generic failure | anything else |

    Words heard before an error stay in the draft.

Nothing in `ChatProvider`'s protocol, the server, the prompt or `ai_usage` changes (D7). The composer may become a
sub-component in `src/screens/ChatScreen/` if `index.tsx` grows; state and handlers go in hooks
(`rule1-state`, `rule3-hook`), helpers in `utils.ts` (Rule 7). Add `MicIcon` and `WaveIcon` (listening) from step 1's
glyphs to [src/components/icons/](../../../src/components/icons/). The Settings note's button is a filled `sm`
`PillButton` (step 1: an outline one vanishes on band 0's land). Lower the composer placeholder's "Fits about"
comment to step 1's figure, since the Microphone narrows the box.

## Web

Same code. `isRecognitionAvailable()` decides (D5). The page must be `localhost` or https for the browser's recognizer.
Look matters less on web ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)): fix web on the web side.

## Tests

- **`jest.setup.ts`** mocks `expo-speech-recognition`, as it does `expo-crypto`, with recognition unavailable by default,
  so every suite rendering Chat still loads.
- **`src/lib/voiceInput/`'s suite:** the language rules, for each of the 21 `AppLocale`s with and without a list; the
  words built from an iOS-shaped stream (growing transcript, one final) and from a segmented one (Android, web); each error
  code's note; the permission mapping.
- **Chat's suite** ([index.test.tsx](../../../src/screens/ChatScreen/index.test.tsx), `useChat` mocked as now, the seam
  mocked):
  - Microphone absent when unavailable, when the language is `null`, and under the consent sheet;
  - disabled while a turn runs, enabled while cards wait;
  - a tap asks permission, then starts with the chosen tag;
  - words reach `setDraft` after typed text with one space, and the box isn't editable while listening;
  - a second tap stops and makes it editable again;
  - Send while listening calls `send` once, with the final words, after `end`, and after the timeout when no `end` comes;
  - a refusal for good shows Settings, which calls `Linking.openSettings`;
  - each note and its clearing;
  - unmounting and the app going to the background abort;
  - `language-not-supported` hides the Microphone.
- Query by a11y labels; RNTL 14's `render` and `fireEvent` are awaited.

## Verification

1. `npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check`, `npm run i18n:extract` then
   `npm run i18n:check`. English only; the other catalogs' new entries stay empty until step 3.
2. **Web, by the agent,** in Chromium at 390×844 against the local stack. Before launching, check `.env` and any Metro
   already on 8081 ([supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md)). `chat`
   runs on the fake provider (`CHAT_PROVIDER=fake` at `supabase start`,
   [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md)), so no model is paid for.
   - Playwright's Chromium has no working recognizer, so an init script installs a scripted `webkitSpeechRecognition` that
     emits partials, finals, `end` and chosen errors.
   - Check rules 1–10 against it, and that the request to `/functions/v1/chat` carries the final words.
   - With the fake removed, the Microphone is absent.
   - Screenshot only the composer states step 1 drew.
3. **The phone, by the owner,** on the iPhone 13: the simulators cannot recognise speech (the suggestion's "What changed").
   To reach the local `chat`, start Metro with `EXPO_PUBLIC_SUPABASE_TARGET=local` and
   `EXPO_PUBLIC_SUPABASE_URL_LOCAL=http://<the Mac's LAN IP>:54321` in the shell, `.env` untouched. Give the owner a
   checklist:
   - both permission prompts and their text;
   - English and Polish dictation with live words;
   - stop by Microphone, and Send while listening;
   - a long pause while listening;
   - Back while listening, and the app sent to the background;
   - a phone call or Siri mid-listening;
   - refusing, then Settings;
   - music playing before, and whether it resumes after;
   - VoiceOver on Microphone;
   - the look against step 1's images, from the owner's screenshots.
4. **Which languages get voice on iOS.** Have a temporary `__DEV__`-only log print `getSupportedLocales()` and the tag
   chosen for each of the 21 `AppLocale`s. Record the owner's output as a table in the log (locale, tag or none), then
   remove the log line.

## Done when

The checks above pass. The log `implementation-log-step-2.md` records:
- decisions taken within this description;
- the owner's commands and phone results;
- the language table;
- what stays unverified (Android, real browsers other than the scripted one, unless the owner tried them);
- the KB entries written or changed.

Hand new facts to `kb-writer`. Candidates:
- simulators can't recognise speech;
- where each platform's recognizer sends audio;
- the event shapes per platform;
- the language table.
