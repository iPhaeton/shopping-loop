---
id: expo-updates-check-sends-and-keeps
title: What expo-updates 57.0.x sends Expo on each launch — the previous launch's fatal error included — and the install ID it keeps past sign-out and account deletion
type: reference
status: current
tags: [expo-updates, privacy, ios, site]
sources: [ai/tasks/50-ota-updates/implementation-log-step-1.md, site/free/privacy.md, site/free/pl/privacy.md, package.json]
last_verified: 2026-11-30
verify: grep -q '"expo-updates": "~57\.0\.' package.json && grep -q 'Expo-Fatal-Error' node_modules/expo-updates/ios/EXUpdates/AppLoader/FileDownloader.swift && grep -q 'EAS-Client-ID' node_modules/expo-updates/ios/EXUpdates/AppLoader/FileDownloader.swift && grep -q '"expo.eas-client-id"' node_modules/expo-eas-client/ios/EASClient/EASClientID.swift
related: [ota-updates-publish-through-the-script, site-pages-markdown-conventions]
indexed: false
---

The privacy pages' "App update checks" paragraph (EN and PL) rests on the iOS source of
`expo-updates` 57.0.x, not on Expo's privacy-explained text, which says less. Re-read the source
before changing that paragraph or after upgrading `expo-updates`.

**Each launch's update request** (`node_modules/expo-updates/ios/EXUpdates/AppLoader/FileDownloader.swift`)
sets `EAS-Client-ID`, `Expo-Platform`, `Expo-Runtime-Version`, `Expo-Current-Update-ID`,
`Expo-Embedded-Update-ID`, `Expo-Recent-Failed-Update-IDs` and `Expo-Fatal-Error`. The last is the
previous launch's fatal error message, truncated to 1024 characters. Expo's own text does not
mention it, which is why the page names the error message. Expo also sees the IP address.

**The install ID outlives the account.** `expo-eas-client`'s `EASClientID.swift` keeps a random UUID
in `UserDefaults` under `expo.eas-client-id`, created on first use. Signing out and deleting the
account keep it, with the last downloaded update; deleting the app removes both. The pages say so
under what the app keeps on the device.

**No retention period is stated** for Expo, because Expo publishes none. Do not add one.
