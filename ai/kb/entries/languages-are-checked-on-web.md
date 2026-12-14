---
id: languages-are-checked-on-web
title: Languages were checked on web only — `__setDevLocale` switches the catalog in a dev page, Playwright fakes `navigator.languages`, RNW cannot shrink text to fit, and the phone checks are still owed
type: environment
status: current
tags: [i18n, web, playwright, verification, ios, maestro]
sources: [ai/tasks/29-languages/implementation-log-step-1.md, ai/tasks/29-languages/implementation-log-step-2.md, ai/tasks/29-languages/implementation-log-step-5.md, 2674b0a, 868b797, d7d66a4]
last_verified: 2026-11-24
indexed: false
verify: grep -q "if (Platform.OS === 'web') exposeDevLocaleSwitch(apply);" src/i18n/index.ts && grep -q '^if (__DEV__) {' src/i18n/index.ts && grep -q 'openLink: shopping-list://dev/locale/' .maestro/flows/set-locale.yaml && ! grep -rq adjustsFontSizeToFit node_modules/react-native-web/dist
related: [phone-is-the-product, lingui-message-conventions, maestro-drives-the-native-ui]
---

Task 29's languages were signed off **in Chromium at the iPhone 13's 390×844**. The user overrode the
simulator rule for this one task ([phone-is-the-product](phone-is-the-product.md)). The rest of this
entry is what that check needs, and what it could not see.

## Switching languages on web

- **`globalThis.__setDevLocale(target)`** switches the catalog in place. `target` is a `locales.ts`
  tag, `'pseudo'`, or `'device'` to go back to the device's choice. It is set by
  `exposeDevLocaleSwitch` in `src/i18n/devLink/index.ts`, but only in a dev bundle (`__DEV__`) and only
  when `Platform.OS === 'web'`. A production export contains none of `__setDevLocale`,
  `exposeDevLocaleSwitch` or `dev/locale`.
- **The device's own choice:** on web, expo-localization's `getLocales()` reads
  `navigator.languages`. To test it, override that with `addInitScript` in a fresh browser context.
- **The coverage lines:** remove `lists:<uid>` from `localStorage`, reload, and abort keyset
  continuations (`or=`) with `page.route`. For offline, use `context.setOffline`.
- **Save screenshots to the scratchpad, never inside the project.** Metro's watcher reacts to any
  PNG written there, and its ⚡ reload badge then shows up in the shots.
- The step-5 layout audit (`.playwright-mcp/step5/audit.js`) was gitignored scratch. A later layout
  pass has to rebuild it or recover it.

## What web cannot show

- **react-native-web has no `adjustsFontSizeToFit`.** `numberOfLines={1}` renders as
  `text-overflow: ellipsis`. So a fix that scales the font would be invisible on web. It drops
  `minimumFontScale` too (it forwards only a whitelist of `Text` props): the chat card's `fit`
  buttons (`ConfirmCard`) still show `…` on web, which is not a bug. Their shrink is unverified on a
  phone until the owner's step 10 TestFlight.
- **Tight labels:** some translations fit on web with less than one letter to spare. Check those
  first on a real phone. The list is in
  [step 5's log](../../../ai/tasks/29-languages/implementation-log-step-5.md), § Pseudo-only and
  tight.

## Owed to a phone session

None of these has been done:

- Settings → ShoppingLoop → Language. `app.json`'s iOS tags are as D1 wrote them, and nobody has
  looked at that Settings screen.
- `-AppleLanguages` through `simctl launch`.
- Which language the Sign in with Apple button follows.
- On the iPhone 18 Pro: `typeof Intl.PluralRules` and `RelativeTimeFormat` without the polyfill, and
  `NumberFormat('de'|'pl').format(1000)`.
- **`.maestro/flows/set-locale.yaml` has never run.** It is the native equivalent of
  `__setDevLocale`: it opens `shopping-list://dev/locale/<tag>`. Nobody knows yet whether the dev
  client passes that link through to `Linking`
  ([maestro-drives-the-native-ui](maestro-drives-the-native-ui.md)).
