# Step 3 — TestFlight builds: the `testflight` profile, its note and groups, the first build

User requests: as in [description-step-1.md](description-step-1.md). This step answers request 1's
TestFlight half, and no. 5: "Can the staging build be also reflected in the build number or version
so that it is seen in testflight?". Source: `ai/suggestions/testflight-staging.md` § "Telling the
builds apart in TestFlight (D4)" and § "What changes in the repo" item 2, at `c4a4576`. Prepared
2026-10-22, **not started**.

**Depends on steps 1 and 2.** EAS `preview` must hold staging's values, and the first TestFlight
build must already carry the marker.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **`eas.json`:** <ul><li>a build profile `"testflight": { "environment": "preview", "autoIncrement": true }`;</li><li>submit profiles `"production": { "ios": { "groups": ["Production check"] } }` and `"testflight": { "ios": { "groups": ["Staging"] } }`.</li></ul> Both profiles upload to the same App Store Connect app, `com.shoppingloop.app`. Build numbers stay one shared remote counter (`appVersionSource: "remote"`). |
| D2 | **The version and build number never say which build this is.** Apple allows only digits and dots in `CFBundleShortVersionString` and `CFBundleVersion`. The one shared counter rules out an odd/even code. A separate version for staging would open a second version line in App Store Connect. TestFlight tells the builds apart by **note** and **group** instead. |
| D3 | **The "What to Test" note is a command-line flag.** eas-cli 25.1.1's submit profile schema has no field for it, so `eas build` sets it with `--what-to-test`, which needs `--auto-submit`. The README holds both commands verbatim: <ul><li>`eas build -p ios --profile testflight --auto-submit --what-to-test "STAGING: test database, test accounts only."`</li><li>`eas build -p ios --profile production --auto-submit --what-to-test "PRODUCTION: real users' database. Owner's check only."`</li></ul> A forgotten flag leaves the note empty, never wrong, and the marker still shows. |
| D4 | **Groups.** `ios.groups` covers internal groups only (App Store Connect users on the team). Before the first upload, the owner creates two groups, both with **automatic distribution off**: <ul><li>`Staging`: the testers and the owner;</li><li>`Production check`: the owner only.</li></ul> A build then reaches a group only through its profile, so testers are never offered a production build. An external tester's builds are added by hand, and the first one goes through Apple's beta review. |
| D5 | **The owner runs every `eas build`.** The first one sets up the distribution certificate and the App Store provisioning profile, which means Apple ID login and two-factor. The build runs on EAS, not on this Mac. Each run counts toward the EAS free plan's monthly builds. |
| D6 | **One bundle ID, one app per phone.** Installing the TestFlight build on the iPhone 13 **replaces the dev client** there. Getting the dev client back is the owner's hand-run `xcodebuild -allowProvisioningUpdates` ([native-build-toolchain](../../kb/entries/native-build-toolchain.md)). Moving between the dev client and the TestFlight build keeps the same database (staging), so nothing changes there. Moving between a TestFlight build and a production build is safe because session and caches are kept per project and per user (suggestion § "How this fits the runtime target choice"). |
| D7 | **`ai/suggestions/app-store-release-free.md`:** <ul><li>4.2 gains the `testflight` profile, EAS `preview` = staging, the submit groups and the two commands.</li><li>Phase 4 becomes "test in TestFlight against staging, then one production build as a smoke test". The production build carries the PRODUCTION note, is in `Production check` only, shows **no** marker, and has its sign-in land in production's Auth → Users. A marker there means it has staging's address: stop before submitting it for review.</li></ul> |

## Files

- `eas.json`: D1.
- `README.md`: the two build commands (D3), the groups and the one-bundle-ID consequence (D6), in
  the section that describes the databases or a new "TestFlight" subsection beside it. The
  implementer picks one and logs why.
- `ai/suggestions/app-store-release-free.md`: D7.

## Verification

1. **Local, before any build:**
   - `eas config -p ios -e testflight --json` (nvm's Node 24) resolves `environment: "preview"`.
   - `EasJsonUtils.getSubmitProfileAsync(EasJsonAccessor.fromProjectPath(<repo>), 'ios', name)`
     from eas-cli's own `@expo/eas-json` returns `groups` as in D1 for `testflight` and
     `production`. This is the schema check `eas submit` would make.
   - `npm run kb:audit`.
2. **Owner, App Store Connect:** both groups exist, with automatic distribution off.
3. **Owner, the first TestFlight build:** run the `testflight` command from D3. In App Store Connect
   → TestFlight, the build carries the STAGING note and is in `Staging` only. Install it on the
   iPhone 13 from TestFlight:
   - the marker shows from the first screen;
   - signing in with a fresh plus-alias address puts it under staging's Auth → Users, not
     production's.
4. **The production half** (`Production check` group, PRODUCTION note, no marker) is checked at
   the release plan's Phase 4, not here, unless the owner wants to spend the build now.

## Afterwards

Write the implementation log, then run `/librarian deposit 35`. Candidate facts:

- the `testflight` profile and `preview` = staging;
- TestFlight tells builds apart by note and group, never by version or build number, and why;
- the note is a flag, and the groups need automatic distribution off;
- a TestFlight install replaces the dev client;
- this was the project's first EAS build, and what its credential setup asked for.

Entries likely touched: `native-build-toolchain`, `supabase-target-picked-at-runtime`.

`site/free`: no change expected. TestFlight testers are not users of the store app, and the
privacy pages already name Supabase in Ireland.
