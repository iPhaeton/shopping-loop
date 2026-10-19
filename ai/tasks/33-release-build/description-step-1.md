# Step 1 — release settings in app.json

User requests (2026-10-19), verbatim, in order:

1. "Implement Phase 3 - 4.1app.json" — `ai/suggestions/app-store-release-free.md` § Phase 3, 4.1:
   "`supportsTablet` is still `true`, so set it to `false`. Add `usesNonExemptEncryption: false`."
   The paid plan's 4.1 (`ai/suggestions/app-store-release.md` § Phase 4) gives the reasons and the
   full key path.

The plan was approved in plan mode on 2026-10-19. This description is the spec.

Task 33 covers the free plan's Phase 3 (release build setup). Step 1 is 4.1. 4.2 (EAS: `eas init`,
`eas.json`, `eas env`) is a later step.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **`ios.supportsTablet: false`.** `true` makes App Store Connect require iPad screenshots and App Review test on an iPad. `false` → `@expo/config-plugins` `ios/DeviceFamily.js` writes `TARGETED_DEVICE_FAMILY = "1"` (iPhone only); iPads still run the app in iPhone mode. |
| D2 | **`ios.config.usesNonExemptEncryption: false`.** Path checked in SDK 57's `@expo/config-types` `ExpoConfig.d.ts` and `@expo/config-plugins` `ios/UsesNonExemptEncryption.js` → Info.plist `ITSAppUsesNonExemptEncryption = NO`. The app's only cryptography is HTTPS (exempt), so App Store Connect stops asking the export-compliance question on every upload. |
| D3 | **The local `ios/` is not regenerated.** It is gitignored (`.gitignore` `/ios`), so EAS Build never uploads it and runs prebuild itself. Locally it keeps `TARGETED_DEVICE_FAMILY = "1,2"` and no `ITSAppUsesNonExemptEncryption` until the next prebuild. That doesn't matter for the dev client on an iPhone, and agents don't build iOS on this Mac ([native-build-toolchain](../../kb/entries/native-build-toolchain.md)). |
| D4 | **Site pages unchanged.** `site/free/terms.md` and `site/free/pl/terms.md` line 48, "An iPhone or iPad with iOS or iPadOS 16.4 or later", stays true: iPads run iPhone-only apps. |

## Files

- `app.json` — `ios.supportsTablet` → `false`; new `ios.config.usesNonExemptEncryption: false`.
- `ai/suggestions/app-store-release-free.md` — 4.1 marked done.

## Verification

1. `getConfig` (`@expo/config`) + `IOSConfig.DeviceFamily.getDeviceFamilies` and
   `IOSConfig.UsesNonExemptEncryption.getUsesNonExemptEncryption` (`@expo/config-plugins`, resolved
   through `expo`) print `[ 1 ] false`. Before the change: `[ 1, 2 ] null`.
2. `npx expo config --type introspect --json` → `ios.infoPlist.ITSAppUsesNonExemptEncryption` is
   `false`. Before the change: absent.
3. `npm run kb:audit`, `npm run typecheck`.
4. No simulator or device run: nothing changes on an iPhone. The store-side effect is seen at the
   first EAS build and upload.
