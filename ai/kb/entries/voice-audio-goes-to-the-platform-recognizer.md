---
id: voice-audio-goes-to-the-platform-recognizer
title: Chat voice sends audio to each platform's own recognizer (Apple, Google, the browser's vendor), never on-device only, with no contextualStrings and no recording kept
type: decision
status: current
tags: [voice, chat, privacy, ios, android, web]
sources: [ai/tasks/46-chat-voice-input/description-step-1.md, ai/tasks/46-chat-voice-input/implementation-log-step-2.md, ai/tasks/46-chat-voice-input/implementation-log-step-4.md, src/lib/voiceInput/constants.ts, app.json, site/free/privacy.md, site/free/support.md]
last_verified: 2026-11-25
verify: grep -q 'requiresOnDeviceRecognition: false' src/lib/voiceInput/constants.ts && ! grep -rq 'contextualStrings:' src && grep -q 'speechRecognitionPermission' app.json && ! grep -q androidRecognitionServicePackage src/lib/voiceInput/constants.ts && grep -q 'Speaking to the assistant' site/free/privacy.md && grep -q 'Mówienie do asystenta' site/free/pl/privacy.md
related: [voice-input-is-one-seam-over-platform-recognizers, anthropic-is-the-chats-processor, scope-boundaries]
indexed: false
---

Decisions D2, D5 and D9 of task 46 ([description-step-1.md](../../tasks/46-chat-voice-input/description-step-1.md)):

- **iOS:** `SFSpeechRecognizer` with `requiresOnDeviceRecognition: false`, so iOS decides and usually
  uses Apple's servers (owner: "Apple's servers allowed always"). Two permissions, microphone and
  speech recognition, are asked at the first Microphone tap; their English usage strings are in
  `app.json`'s `expo-speech-recognition` plugin.
- **Android:** the device's default speech recognition service, over the network: usually Google's,
  but not by name. `START_OPTIONS` sets no `androidRecognitionServicePackage`, so the library calls
  `SpeechRecognizer.createSpeechRecognizer(reactContext)` (`ExpoSpeechService.kt`), and a phone may
  default to another (the library's README lists Samsung's Bixby agent). The privacy pages say
  "usually Google's" on purpose; do not harden it to "Google's".
- **Web:** the browser's recognizer. Chrome sends audio to Google, Safari to Apple (accepted, V5).
- **No `contextualStrings`:** they would send list names and item titles to Apple with the audio.
- **No recording is kept** by the app.

Anything that changes this (on-device only, a named Android service, cloud recognition,
`contextualStrings`) or the set of voice languages is a privacy change: the public pages and the
consent text are published first. Since task 46 step 4 the pages say it: the "Speaking to the
assistant" paragraph in `site/free/privacy.md` and `pl/privacy.md` (inside the assistant's block, so
the dictated text falls under its consent basis; the audio never reaches ShoppingLoop), the
microphone sentence in "What we don't do", Apple's and Google's controller entries, and the How-long
bullet on recordings. Support has a sentence in "What does it send, and to whom?" and the FAQ "Why is
there no microphone in my language?", which names iOS 27's missing languages (Slovenian, Serbian,
Belarusian, Bulgarian) and so goes stale if Apple adds them or the app's language list changes. The
Transfers section and the terms were left alone: Apple and Google receive audio as independent
controllers, as for sign-in.

**The App Store privacy label: voice changes no answer** (read 2026-11-25 at
developer.apple.com/app-store/app-privacy-details/). Apple: "You are not responsible for disclosing
data collected by Apple", and "Data that is processed only on device is not “collected” and does not
need to be disclosed". The app never sends or stores audio (no `recordingOptions`), so "Audio Data"
stays unticked; a transcript never sent stays on the device, and a sent one is the user's message,
already "Other User Content" in task 36 step 8's checklist. No tracking; the age-rating answers are
unchanged. Google Play's Data safety form was not considered. This is for whoever declares the label
at production.
