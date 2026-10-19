# Step 1 — implementation log: release settings in app.json

Date: 2026-10-19. Spec: [description-step-1.md](description-step-1.md). Closes 4.1 of
`ai/suggestions/app-store-release-free.md` § Phase 3 (the paid plan's Phase 4 § 4.1).

No user requests after the spec.

## What was built

| file | change |
|---|---|
| `app.json` | `ios.supportsTablet` `true` → `false`. New `ios.config` object: `{ "usesNonExemptEncryption": false }`. Nothing else touched. |
| `ai/suggestions/app-store-release-free.md` | "Already done" bullet; 4.1 struck through as done; "How this fits the repo's workflow" now names 4.2's `eas.json` as the only repo file left, as a later step of task 33. |

No source, tests, translations, mockups or site pages changed.

## What the keys produce (SDK 57, read from the installed packages)

- `ios.supportsTablet: false` → `@expo/config-plugins` `build/ios/DeviceFamily.js`
  `getDeviceFamilies()` returns `[1]`. `setDeviceFamily()` writes `TARGETED_DEVICE_FAMILY = "1"`
  into every pbxproj build configuration that has a `PRODUCT_NAME`. It's a pbxproj change
  (`withXcodeProject`), so `expo config --type introspect` doesn't show it.
- `ios.config.usesNonExemptEncryption: false` → `build/ios/UsesNonExemptEncryption.js` (Info.plist
  property guard) writes `ITSAppUsesNonExemptEncryption = false`. The key path is
  `ios.config.…`, not `ios.…`. Checked in `@expo/config-types` `ExpoConfig.d.ts`.

## Decisions taken in the doing

- **The local `ios/` was not regenerated.** It is gitignored, so EAS Build doesn't upload it and
  runs prebuild on its side. As of this step, `ios/ShoppingLoop.xcodeproj/project.pbxproj` still
  has `TARGETED_DEVICE_FAMILY = "1,2"` (2 configurations), and `ios/ShoppingLoop/Info.plist` has no
  `ITSAppUsesNonExemptEncryption`. The next prebuild fixes both, so an archive made from the local
  `ios/` before then would be universal and would get the export-compliance question again.
- **Site pages unchanged.** `site/free/terms.md` and `site/free/pl/terms.md` line 48 list "an
  iPhone or iPad with iOS or iPadOS 16.4 or later". iPads run iPhone-only apps in compatibility
  mode, so that line is still true.
- **Task folder `33-release-build`** covers all of the free plan's Phase 3, so 4.2 (EAS) can be
  step 2.

## Verification

1. `getConfig('.')` (`@expo/config`) passed through `IOSConfig.DeviceFamily.getDeviceFamilies` and
   `IOSConfig.UsesNonExemptEncryption.getUsesNonExemptEncryption` (`@expo/config-plugins`, both
   resolved through `expo/package.json`): before `[ 1, 2 ] null`, after `[ 1 ] false`.
2. `npx expo config --type introspect --json` → `ios.infoPlist.ITSAppUsesNonExemptEncryption`:
   before `undefined`, after `false`.
3. `npm run typecheck`: clean. `npm run kb:audit`: 83 entries, 0 errors. The 4 warnings were
   "ground moved — app.json (uncommitted changes)" on `app-icon-is-still-expo-template`,
   `ios-scene-support-is-opt-in`, `native-build-toolchain` and
   `shoppingloop-is-the-visible-name-only`. They mean app.json changed, not that the entries are wrong.
4. No simulator or device run. Nothing changes on an iPhone, and the store-side effect (no iPad
   screenshots, no export-compliance prompt) is seen only at the first EAS build and upload.

## Open before submission (not this step)

- `assets/icon.png` is still Expo's template icon
  ([app-icon-is-still-expo-template](../../kb/entries/app-icon-is-still-expo-template.md)). The
  paid plan's 4.1 says "the icon is already fine". That's only true of its format (1024×1024, no
  alpha, checked with `sips`), not of the artwork.
