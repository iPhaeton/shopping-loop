---
id: expo-speech-recognition-is-outside-the-sdk-pin
title: expo-speech-recognition is not in SDK 57's pinned list, so a bare `expo install` fetches the SDK 58 line; the project pins ~57.1.1 by hand
type: gotcha
status: current
tags: [expo, versions, voice, dependencies]
sources: [ai/tasks/46-chat-voice-input/implementation-log-step-2.md, package.json]
last_verified: 2026-11-30
verify: grep -q '"expo-speech-recognition": "~57\.' package.json && ! grep -q 'expo-speech-recognition' node_modules/expo/bundledNativeModules.json
related: [expo-sdk-version, voice-input-is-one-seam-over-platform-recognizers]
indexed: false
---

`node_modules/expo/bundledNativeModules.json`, the list `npx expo install` pins from, has
`expo-speech` but **no `expo-speech-recognition`**. A bare `npx expo install expo-speech-recognition`
therefore installs npm's `latest`, 58.0.1, which is an SDK 58 module. Task 46 installed
`expo-speech-recognition@~57.1.1` explicitly, and [package.json](../../../package.json) says `~57.1.1`.

**What to do:** on any SDK upgrade, pick the module's line for the new SDK by hand
(`npm view expo-speech-recognition versions`); `expo install --check` will not flag it. If the
`verify:` fails because the module has joined the bundled list, drop this entry and let `expo install`
own the version.
