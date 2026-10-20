---
id: app-icon-is-still-expo-template
title: The app has no real icon yet — app.json's icon, favicon and Android adaptive icon are still Expo's template images from the first commit, which blocks an App Store release
type: gotcha
status: retired
tags: [release, app-store, assets, icon]
sources: [ai/tasks/31-website/implementation-log-step-1.md, 6ef87a2, ai/tasks/33-release-build/implementation-log-step-1.md, 0c7b7d1]
last_verified: 2026-10-20
related: [app-icon-pngs-are-rendered-by-hand, site-pages-markdown-conventions, phone-is-the-product]
---

**Retired 2026-10-20.** Commit `0c7b7d1` replaced the template with a real icon in `assets/icon/`
([app-icon-pngs-are-rendered-by-hand](app-icon-pngs-are-rendered-by-hand.md)), and the five
template files below are deleted. What follows was true until then.

[app.json](../../../app.json) points `icon` at `assets/icon.png` and `web.favicon` at
`assets/favicon.png`. Both are **Expo's template images**: the blue "A" on a grid. Nobody has
changed them since the first commit (`6ef87a2`, "Simple list"). The Android adaptive icon
(`assets/android-icon-*.png`, background `#E6F4FE`) is the template too. The file names look
real, so nothing tells you this. **The app has no icon of its own.**

**Why it matters:** an App Store submission needs a real icon. Anything that wants "the app's
icon" — the website, a store listing, a screenshot frame — must not take it from `assets/icon.png`.

**"The icon is already fine" is about its format only.** `ai/suggestions/app-store-release.md`
(§ 4.1) says so, and the file does pass the store's format rules — 1024×1024, no alpha
(`sips -g pixelWidth -g pixelHeight -g hasAlpha assets/icon.png`). The artwork is still the template,
so a release checklist that ticks the icon off on that line is wrong.

**What stands in for it:** the launch emblem, `assets/splash/emblem-{day,night}.svg` (and `.png`),
traced off the Quiet Horizon launch mockup. The splash screen and the website both use it
([site-pages-markdown-conventions](site-pages-markdown-conventions.md)).

**Retire this entry** once a real icon replaces these files. The `verify:` pins the template's
hashes, so it fails the moment either file changes.
