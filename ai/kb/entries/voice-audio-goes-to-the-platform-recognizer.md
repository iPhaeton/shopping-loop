---
id: voice-audio-goes-to-the-platform-recognizer
title: Chat voice sends audio to each platform's own recognizer (Apple, Google, the browser's vendor), never on-device only, with no contextualStrings and no recording kept
type: decision
status: current
tags: [voice, chat, privacy, ios, android, web]
sources: [ai/tasks/46-chat-voice-input/description-step-1.md, ai/tasks/46-chat-voice-input/implementation-log-step-2.md, src/lib/voiceInput/constants.ts, app.json]
last_verified: 2026-11-24
verify: grep -q 'requiresOnDeviceRecognition: false' src/lib/voiceInput/constants.ts && ! grep -rq 'contextualStrings:' src && grep -q 'speechRecognitionPermission' app.json
related: [voice-input-is-one-seam-over-platform-recognizers, anthropic-is-the-chats-processor, scope-boundaries]
indexed: false
---

Decisions D2, D5 and D9 of task 46 ([description-step-1.md](../../tasks/46-chat-voice-input/description-step-1.md)):

- **iOS:** `SFSpeechRecognizer` with `requiresOnDeviceRecognition: false`, so iOS decides and usually
  uses Apple's servers (owner: "Apple's servers allowed always"). Two permissions, microphone and
  speech recognition, are asked at the first Microphone tap; their English usage strings are in
  `app.json`'s `expo-speech-recognition` plugin.
- **Android:** Google's recognizer, the default service, over the network.
- **Web:** the browser's recognizer. Chrome sends audio to Google, Safari to Apple (accepted, V5).
- **No `contextualStrings`:** they would send list names and item titles to Apple with the audio.
- **No recording is kept** by the app.

Anything that changes this (on-device only, cloud recognition, `contextualStrings`) is a privacy change:
the public pages and the consent text are published first.
