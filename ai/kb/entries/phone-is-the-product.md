---
id: phone-is-the-product
title: The product is the phone app — web is where flows are tested, never what the design bends to
type: constraint
status: current
tags: [product, verification, web, ios, android, design]
sources: [ai/tasks/20-ux/description-step-1.md, ai/tasks/20-ux/implementation-log-step-1.md, ai/tasks/20-ux/implementation-log-step-3.md, ai/tasks/20-ux/implementation-log-step-4.md, ai/tasks/20-ux/implementation-log-step-5.md, ai/tasks/20-ux/description-step-6.md, ai/tasks/20-ux/implementation-log-step-6.md, ai/tasks/21-expo-sdk-57/implementation-log-step-1.md, ai/tasks/24-search-and-sort/implementation-log-step-1.md, ai/tasks/24-search-and-sort/implementation-log-step-3.md, ai/tasks/25-account-deletion/implementation-log-step-1.md, ai/tasks/26-apple-sign-in/implementation-log-step-1.md, ai/tasks/26-apple-sign-in/implementation-log-step-2.md, b4cafe0, b15d384, d58a9cf, 962533c, a7416fd, 3ccf224, ai/tasks/28-invitations/implementation-log-step-2.md, ai/tasks/28-invitations/implementation-log-step-4.md, d82484d, 0508f98, ai/tasks/29-languages/implementation-log-step-2.md, ai/tasks/29-languages/implementation-log-step-3.md, ai/tasks/29-languages/implementation-log-step-5.md, ai/tasks/29-languages/implementation-log-step-6.md, d151e7f, ai/tasks/32-in-app-links/implementation-log-step-1.md, ai/tasks/36-ai-chat/implementation-log-step-2.md]
last_verified: 2026-11-12
verify: ! grep -q accessibilityState node_modules/react-native-web/dist/modules/createDOMProps/index.js && ! grep -qE 'accessibilityValue([^A-Za-z]|$)' node_modules/react-native-web/dist/modules/createDOMProps/index.js && grep -q "Platform.OS === 'web'" src/state/ThemeContext/index.tsx && ! grep -rq 'linking={' src --include='*.tsx' && grep -q 'stopColor={colors.bandRim} stopOpacity={0.2}' src/components/Band/index.tsx && grep -q 'stopColor={colors.bandRim} stopOpacity={0.2}' src/components/Horizon/index.tsx && grep -q 'color & 0x00ffffff | alpha << 24' node_modules/react-native-svg/lib/module/lib/extract/extractGradient.js && grep -q 'bandAt(colors, index)' src/components/ItemRow/index.tsx && grep -q "from '../../../src/theme/index.ts'" ai/ux/source/tokens.mjs
related: [maestro-drives-the-native-ui, list-headers-are-pinned-and-opaque, native-build-toolchain, theme-reaches-native-surfaces, supabase-local-stack, queries-go-through-a11y-labels, scope-boundaries, absolute-decoration-needs-pointer-events-on-its-wrapper, flatlist-footer-absent-when-list-is-empty, svg-percent-size-frozen-on-ios, screens-take-navigation-props, search-fold-fallbacks-ship, languages-are-checked-on-web]
---

**Since task 20 step 1: the product is the phone app** — iOS and Android, portrait — by the user's
standing priority. Verifying in the browser ([supabase-local-stack](supabase-local-stack.md)) holds
for flows, not for looks.

| | role |
|---|---|
| **phone** | the product. Visual sign-off happens here |
| **web** | where flows are built and tested against the local stack (Playwright + Mailpit). It must keep working — every screen usable, no crash, the flows passing — but how it *looks* is not a goal |

**When web cannot render what the phone design needs, fix it on the web side**: a
`Platform.OS === 'web'` fallback, a simpler web rendering, or an accepted web-only flaw. **Never
simplify or bend the phone design to suit web.** Typical cases: fonts, SVG, translucency and
shadows, safe areas, overscroll, and anything native-only — `Appearance.setColorScheme` and
`expo-system-ui` are skipped on web in
[ThemeContext.tsx](../../../src/state/ThemeContext/index.tsx) because react-native-web has neither.

**Where visual sign-off happens: the iOS simulator only.** No step since task 20 step 5 has been
checked on the `Pixel_10` emulator, and task 25 rules it out for every step ("only on iPhone").
The prepared simulator, Maestro's too, is the **iPhone 18 Pro**: 1206×2622 @3x (402×874 pt), not
the mockups' 390×844 pt, so compare by measure: a shot sits **~15.3 pt lower throughout**, and with
that offset taken out relative geometry matches to ≤ 0.4 pt. The **iPhone 18 Pro Max** has never
been run, by the user's decision. Screenshots under `ai/tasks/*/screenshots/` come from the
simulator. **Shoot only the screens a step changed** — the user's standing rule, not
`shoot-all.sh`'s full tours. How to reach each screen: [maestro-drives-the-native-ui](maestro-drives-the-native-ui.md).
**Tasks 29 and 32 are the exceptions; the rule stands.** Both were checked **on web only**, in
Chromium at the iPhone 13's 390×844, by the user's say, and are **unverified on any phone**: task
29's languages (override, 2026-10-14; owed: [languages-are-checked-on-web](languages-are-checked-on-web.md)),
and task 32's site links at Account's foot ("Do not test on simulator", 2026-10-19) — their look
against the mockup, a tap opening Safari, `pl` opening `/pl/privacy`, and the hit slop on a real touch.

**Android is behind** — the user skipped it from task 20 step 5 on (the `expo-blur` build filled
the disk; the installed dev client predates it, [native-build-toolchain](native-build-toolchain.md)).
**Unverified on Android**: Account's `BlurTargetView` blur and scroll cost, the splash emblem under
Android 12+'s circular mask, hardware back from Account and Sharing, `useKeyboardReveal` (it assumes
the window shrinks), Sharing's pinned header, `KeyboardAvoidingView` (no `behavior` on Android) and
taps on suggestion rows below the header's edge (iOS reaches them only through Fabric's
overflow-aware hit test), and task 24's search and sort screens — the user stopped the check.
**Task 28 is not signed off on the phone at all**: its Account card, Notifications' Block and
confirm and Blocked people were checked on web only, and step 3's screens are unshot.

**The design is the mockups in `ai/ux/primary/`** — each screen, some in several states, day and
moonlit, compared by measure against the simulator. Where a description's prose about looks and
its images differ, the images win; its constraints and done-when still govern. Task 28's withdraw
confirm has no image, by the user's call.

**Stale records — keep them untouched, never build to what they get wrong:**

- [lists-screen-quiet-horizon](../../../ai/ux/primary/lists-screen-quiet-horizon.png) and
  [list-detail-screen-quiet-horizon](../../../ai/ux/primary/list-detail-screen-quiet-horizon.png)
  (and `-moonlit`), since task 24 step 1. They show **create mode without its header button**; the
  resting design is `lists-screen-search-resting*` / `list-detail-screen-search-resting*`. Their
  toggles carry a count (`Show 2 deleted`; the label is `Show deleted`, always), and List detail's
  items sit on one pale ground, where the app has drawn one band per row (`ItemRow`) since `a7416fd`.
- `account-screen-quiet-horizon*` and `account-screen-editing-*`, since task 25 step 1: no
  `Delete account` card; `-editing-` still draws the name editor, which is otherwise unchanged.
- Superseded by the user on 2026-10-08: the lost harness's three `sharing-screen-invite-header*`
  stems (→ `sharing-screen-invited`; `sharing-screen-member*` stays current), and
  `account-screen-delete*` and `account-screen-hidden-email*` **as layouts** — their states (delete,
  confirm, offline, the relay sentence) stay valid. **The resting Account is
  `account-screen-links-quiet-horizon*` scrolled to its end** (the site links under the last card,
  since task 32), with `account-screen-blocked*` still current as its top half.

- **Superseded by the user on 2026-10-28, for the floating chat button only:** the six signed-in
  screens' older stems lack it, valid otherwise. Current: `*-chat-quiet-horizon*`, `account-screen-assistant*`,
  `chat-screen*`, `chat-consent*` — signed off on those images only; their keyboard is an email field's. Task 36
  step 5's were checked on web at 390×844 only — on no phone until the owner's TestFlight check (step 10); step 6's `chat-screen-confirm*` (signed off 2026-11-02; shots in `screenshots/step-6/`) likewise. Step 7c's 13 states (the choose cards, the eight new confirmation cards, the consent sheet, the Account card; shots in `ai/tasks/36-ai-chat/screenshots/step-7c/`) were checked on web at 390×844 with the fake provider, unverified on any phone; the owner checks the phone in step 10.

**Sign in differs by platform.** `sign-in-screen-apple*` is the current iOS Sign in;
`sign-in-screen-quiet-horizon*` stays current for Android, which has no Apple button, and
`sign-in-screen-deleted*` has no Apple version. Each mockup step's log records its stems' geometry.

**Mockups are rendered, never hand-drawn.** The harness in `ai/ux/source/`
([README](../../../ai/ux/source/README.md)) imports `src/theme/index.ts` and `bandAt` directly, so the
palettes are the real ones, and it is calibrated against simulator shots. Change a mockup by
editing its scene and re-rendering, never by editing a PNG, and never overwrite one the user has
not asked to change. It renders the set's 390×844 pt @3x, not the 18 Pro's size, and draws eight
screens: Lists, List detail, Account, Sign in, Notifications, Blocked people, Sharing, and Chat — ported
back and calibrated to task 20 step 6's 18 Pro shots within 0.33 pt. Apple's button is native: Apple draws its inside, so only its frame is
design, and the harness's `AppleButton` (`APPLE_INSIDE`) is calibrated to the 18 Pro's, within 0.3 pt.

**Task screenshots are records of their day, like the logs, not the current design.** The user
can hand-tune a look after the shots are taken. **The band rim on Lists is the known case: faint on
purpose.** Task 20 step 3's `screenshots/step-3/lists-*` show a bright white top edge; the user made
it fainter by hand in `d58a9cf`, and task 21 wrongly read that as an SDK 57 regression. Adjacent rows
never share a colour (`src/state/bands/index.ts`), so the rim need not separate them. **Do not "restore"
the bright edge from those shots.** The rim's brightness is `stopOpacity={0.2}` → `0` in `Band.tsx` and in
`Horizon.tsx` (the first band). On native, react-native-svg replaces a stop colour's own alpha with
`stopOpacity`, so the `bandRim` token's alpha (0.22 Day, 0.1 Night) changes nothing there. The
`verify:` pins the 0.2, so a deliberate change to the rim should update this paragraph too.

**Web-only flaws already accepted** — do not spend a cycle "fixing" these:

- **No checked state on web.** react-native-web 0.21 has no `accessibilityState` handling at all
  (it maps `aria-checked`/`accessibilityChecked`, not the state object), so every radio and checkbox
  here — `ItemRow`, `ShowDeletedToggle`, `SegmentedPicker`/`RolePicker` — renders with no
  `aria-checked`. Playwright cannot assert checked state; RNTL and native can. The `verify:` pins
  this, so it fails the day RNW starts mapping the prop.
- **The browser's back and forward buttons do nothing inside the app.** `NavigationContainer`
  (in `RootNavigator`) gets no `linking` prop, and React Navigation writes browser history only
  when it does. The user declined a web-only `linking` config; the drawn `Back` is the way back.
- **No accessibility value on web.** react-native-web 0.21 drops `accessibilityValue` (no
  `aria-valuetext` in the DOM) — the same family as the missing checked state. The sort buttons' and
  the magnifier's values (`SortButtons`, `IconButton`'s `value`) exist on native and in RNTL only.
  The `verify:` fails the day RNW maps the prop.
- The page is blank white before the theme gate opens, even at Night; the browser's blue focus ring.

**Driving the browser DOM catches real bugs RNTL cannot see**: [absolute-decoration-needs-pointer-events-on-its-wrapper](absolute-decoration-needs-pointer-events-on-its-wrapper.md),
[flatlist-footer-absent-when-list-is-empty](flatlist-footer-absent-when-list-is-empty.md), `TextField`'s `position: 'relative'`.
