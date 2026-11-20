# Task 46, step 1 — Speaking to the chat: requests, decisions, and the mockups

Requested 2026-11-20 in conversation, on branch `feat/ai-chat-dual` after commit `dde1485`, after the owner read
[ai/suggestions/chat-voice.md](../../suggestions/chat-voice.md). The suggestion is a proposal; this description is the
scope ([suggestions-are-proposals](../../kb/entries/suggestions-are-proposals.md)).

## Requests, verbatim

1. > First, I want to implement handling of the user's voice:
   > 1. push-to-talk
   > 2. using the phone's own engines
   >
   > Decisions so far:
   > V2: a
   > V5: accepted
   > V6: accepted
   >
   > Create a task to implement that

   "Push-to-talk" is the suggestion's C1, speaking half only. "The phone's own engines" is its A1. V2 (a): the words
   wait in the composer and the user taps Send. V5: the microphone shows only where the browser has a recognizer, and
   Chrome sending audio to Google is accepted. V6: built for Android too, checked on iOS only.
2. Asked how the microphone button works:
   > There are 2 buttons - Microphone and Send. Tap Microphone to start and stop speaking, then tap Send. Or tap
   > Microphone to start speaking and tap Send to stop speaking and send.
3. Asked whether Apple's recognizer may use Apple's servers: **"Apple's servers allowed always"**, over "on the phone
   only" and "phone first, Apple's servers otherwise".

## Decisions

| # | decision |
|---|---|
| D1 | **Two buttons in the composer: Microphone and Send** (request 2). Microphone starts listening; a second tap stops it, and the words stay in the box for the user to edit and send. Send while listening stops listening and sends what was heard, final words included. Send is always the user's tap: nothing is sent when speech ends. |
| D2 | **The phone's own recognizer, through `expo-speech-recognition` `~57.1.1`** (third party, versioned with Expo since SDK 56; 57.x is SDK 57's line). iOS: `SFSpeechRecognizer` with `requiresOnDeviceRecognition: false` (request 3), so iOS decides where it runs, usually on Apple's servers. Android: Google's recognizer. Web: the browser's `webkitSpeechRecognition`. No cloud service of ours, no new Edge Function, no recording kept. |
| D3 | **iOS asks for two permissions, microphone and speech recognition**, at the first Microphone tap, not at launch. Both usage strings name what happens: see step 2. They are English until step 3. |
| D4 | **The recognizer's language is the app's interface language** (`i18n.locale`, which follows the device; the app has no language picker, [scope-boundaries](../../kb/entries/scope-boundaries.md)), in the device's region where the two agree. **Where the recognizer has no such language, the Microphone is hidden**. There is no fallback to another language or to a cloud service. Which of the 20 languages get voice on iOS is measured in step 2. |
| D5 | **Web: the Microphone shows only where `isRecognitionAvailable()` is true** (V5). Chrome sends the audio to Google, Safari to Apple; accepted. Firefox, Brave and Chrome on iOS get no Microphone. |
| D6 | **Android: built for, checked on iOS only, recorded as unverified** (V6), as steps since task 20 have been ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)). |
| D7 | **Nothing changes on the server.** A dictated message reaches `chat` exactly as a typed one: no protocol, prompt, tool or `ai_usage` change, so `promptVersion()` is unchanged and no open conversation goes `conversation_outdated`. |
| D8 | **The gate is the chat's.** Voice lives inside the Chat screen, so `chatAvailable()` keeps it to the local stack and staging. |
| D9 | **Not in this task:** reading replies aloud (the suggestion's B1, B2), answering cards by voice (V3), speaking asides (V4), cloud recognition (A2), hands-free (C2), the deep link (ai-chat.md Extension 2), and `contextualStrings`. With Apple's servers allowed, `contextualStrings` would send list names and item titles, including what co-members typed, to Apple with the audio; that is a separate decision. |

## The steps

| step | delivers |
|---|---|
| 1 (this) | mockups of the composer with Microphone and Send, listening, and the voice notes; signed off by the owner. No app code |
| 2 | the app: the native module and its config, one module that owns it, the composer's Microphone, listening, the notes, web. English strings only. The owner builds the dev client and checks on the iPhone 13 |
| 3 | translations of step 2's strings, and the two iOS permission prompts in all 21 locales. Paid, on the owner's go-ahead |
| 4 | the privacy pages (EN + PL): what happens to the voice. Together with, or after, task 36 step 8, which first puts the assistant on the pages |

- Step 2 needs step 1 (its images, and the strings and a11y labels in its log).
- Step 3 needs step 2. It may share one paid run with task 36 step 9, which translates the chat's own strings.
- Step 4 needs step 2 and task 36 step 8.

## Step 1: the mockups

**Why:** the mockups in `ai/ux/primary/` are the design, rendered by the harness in [ai/ux/source/](../../ux/source/README.md)
and never hand-edited ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)). The composer changes on every
chat image.

**The composer today** ([src/screens/ChatScreen/index.tsx](../../../src/screens/ChatScreen/index.tsx), image
`chat-screen-new`): one pill holding the text box and a round filled Send (arrow up), dimmed while the box is empty, which
turns into Stop (a square) while a turn runs.

**What to draw:**

- **Microphone beside Send, inside the pill.** Proposed: an outlined round button with a microphone glyph, left of Send,
  the same diameter; Send keeps its look. The text box narrows by one button and a gap. Settle the size and the look with
  the owner.
- **The microphone glyph.** Add it to `ICON` in [mock.js](../../ux/source/mock.js) in the existing style: 24 viewBox,
  stroke 2, round caps and joins, like `chat`. Step 2 copies the path into a `MicIcon` beside
  [src/components/icons/](../../../src/components/icons/).
- **Listening.** Microphone drawn active; proposed: filled with `primary`, its glyph in `onPrimary`, so the state reads
  without the text. The box shows the words heard so far, in the normal ink, and cannot be edited. Before any words it
  shows a placeholder in place of "Ask about your lists"; proposed: "Listening…". Send is enabled while listening, empty
  or not.
- **Words that joined typed text.** The box holding "Add milk and" typed, then " two bags of flour" heard, while
  listening.
- **While a turn runs:** Send is Stop, as today, and Microphone is disabled (dimmed like an empty-box Send).
- **The notes.** Voice failures are about the composer, not the conversation: proposed: one quiet line just above the
  composer, in the hint ink the conversation uses for its notes, gone at the next Microphone tap or keystroke. One image
  for each kind that has its own layout:
  - permission refused, with a **Settings** button (opens the app's page in the system Settings);
  - nothing heard;
  - a failure with no action (no connection, microphone in use, recognizer unavailable).
- **The keyboard.** The composer with the keyboard up (`chat-screen-keyboard`), Microphone included.

**Scenes.** Add `chat-screen-voice` (the new chat with the Microphone), `chat-screen-voice-listening` (with a reply above,
listening, words in the box), `chat-screen-voice-joined`, `chat-screen-voice-denied`, `chat-screen-voice-nothing`,
`chat-screen-voice-failed`, and `chat-screen-voice-working` (a turn running, Microphone disabled). Re-render every existing
`chat-screen-*` and `chat-consent` scene, since all draw the composer, and update the harness README's scene keys.
`clipped` must stay empty; check the longest English note in the narrowest case.

**Strings.** Write every visible string and VoiceOver label into the log, with a Lingui comment for each (who sees it, where,
what fits: [lingui-message-conventions](../../kb/entries/lingui-message-conventions.md)). At least: Microphone's label when
idle and when listening, the listening placeholder, each note, Settings. The two iOS permission strings are step 2's.

## Done when

- The new scenes and the re-rendered chat scenes are in `ai/ux/primary/`, day and moonlit, `clipped` empty, signed off by
  the owner.
- `implementation-log-step-1.md` lists the scenes, the strings and labels with their comments, the glyph, and what the
  owner changed.
- No app code changed. `npm run kb:check` passes if a KB entry was touched.
