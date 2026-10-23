# Step 3 — implementation log: the `testflight` profile, its groups, the first TestFlight build

Date: 2026-10-23. Spec: [description-step-3.md](description-step-3.md). Base: `a8c1056` (step 2).

User requests after the spec, verbatim, in order:

1. "Implement step 3". Plan questions: production build "Leave it to Phase 4 (Recommended)"; the
   stale README dev-setup lines "Fix them here (Recommended)". Plan approved.
2. "On eas build, I'm getting: "This submission specified the `changelog` parameter. Changelog
   submission is currently available for Enterprise plan only. Request ID:
   9ef8d681-4c67-4246-b48a-e14745a4d138""
3. Note choice: "I'll go for "No note at all" But keep "Set it via the ASC API" as a suggestion"
4. Questions, answered in chat: "What is "automatic distribution"? Why delete "Team (Expo)"
   group?"; "Can I switch Automatic Distribution of an existing group?"; "What is "--id" for?"
5. "The build seems to be stuck at "Submitting your app to Apple App Store Connect: waiting for an
   available submitter"", then "Yes, I started another build. You can stop watching."
6. "The build is updaload, works as expected. A couple of questions: - was the build submitted for
   review - when I do the production build, will I be able to choose the build in testflight?"

## What was built

| file | change |
|---|---|
| `eas.json` | D1 as specified: build `testflight` = `{ environment: "preview", autoIncrement: true }`; submit `production.ios.groups = ["Production check"]`, `testflight.ios.groups = ["Staging"]`. `cli` and `build.production` unchanged. |
| `README.md` | New `### TestFlight builds` after the databases subsection, before `## Checks`: profile → environment → database → group table; "`eas` only under nvm's Node 24"; both commands **without** `--what-to-test`; what `--auto-submit` does; `eas submit -p ios --profile <p> --id <build id>` to upload a finished build without rebuilding; builds told apart by group (and the pill in-app), never version/build number (D2's reasons), no note and why; groups internal, automatic distribution off, external testers by hand + beta review; create both groups before the first upload, else `Team (Expo)` (below), delete it if it appears; one bundle ID, one app per phone (D6) with a link to `ios-device-build-skips-provisioning-flags`; session keyed by project ref, cache and outbox by user id. Databases table rows name the profiles. **Owner's OK, beyond the spec:** `npm run ios`/`npm start` comments no longer say Expo Go; the two stale toolchain paragraphs (Xcode 26.6, "Android SDK not installed", "no `ios.bundleIdentifier` yet") replaced with current facts, no version numbers. |
| `ai/suggestions/app-store-release-free.md` | D7. "Already done": the iPhone 13 line said "only against the local database", now staging (beyond D7); EAS bullet gains the profile and groups. 4.2: a "TestFlight against staging" sub-bullet (profile, `preview` = staging, groups, automatic distribution off, commands, no note). Phase 4 retitled "Test in TestFlight against staging, then one production build as a smoke test": the old list runs on a `testflight` build; then one `production` build — `Production check` only, **no** pill (a pill → stop, don't submit), sign-in in production's Auth → Users, and pick that build on the version page, whose picker lists staging builds too (from request 6). |
| `ai/suggestions/testflight-note-via-asc-api.md` | New proposal (request 3): a script writing the note via `POST`/`PATCH /v1/betaBuildLocalizations` (`whatsNew`, `en-US`) with an ASC API key kept outside the repo; needs, risks, alternatives (hand-typed note, Enterprise, Workflows' `changelog` — gate unchecked, build hook — runs before upload). |

README placement: a separate subsection, not the databases one. The databases section answers "which
database does this run against"; this one answers "how do I build and hand out an iOS build", and
that reader finds it by heading.

## Deviations from the spec, and why

1. **No "What to Test" note (D3 failed).** eas-cli 25.1.1 passes `--what-to-test` as the
   submission's `changelog` (`submit/ios/IosSubmitter.js`: `changelog: whatToTest`). EAS's server
   refuses it below the Enterprise plan (request 2). Expo's TestFlight docs don't mention the limit;
   the plan had checked only eas-cli's `--help` and schema. The build had already started, so build
   #2 finished and only its upload was refused. Owner chose no note (request 3). So D2's "note and
   group" is now **group** (plus the pill), the commands drop the flag, and Phase 4's "PRODUCTION
   note" check is gone.
2. **The spec's "first EAS build" premise was wrong** (below): no credential setup happened in this
   step.
3. README dev-setup lines and the release plan's iPhone 13 line fixed beyond the spec; CLAUDE.md's
   `npm start` comment still says "QR code for Expo Go" — untouched.

## Facts found

- **The first EAS build was 2026-10-21, not this step.** `eas build:list`: `production` build
  `b1ebe81d…`, 1.0.0 (1), 08:01–08:06Z; submission `9840afe9…` FINISHED 08:07Z, so it is in App
  Store Connect. It was built while EAS `production` still named `gvosanjceygakbubjfkv` (staging
  since step 1) and before the pill: a store-signed build that talks to staging and shows nothing.
  Owner asked to expire it; not confirmed when this log was written.
- **Credentials date from that build.** Build #3's log: "Assigning provisioning profile '*[expo]
  com.shoppingloop.app AppStore 2026-10-21T08:01:20.062Z' (Apple Team ID: YZ75T58P4Z)". What the
  2026-10-21 setup asked was never recorded; today's runs' prompts were not reported.
- **Today's builds.** #2 `a076e33d…` testflight, 13:23–13:28Z, upload refused, never uploaded. #3
  `8a31aec8…` testflight, 13:40–13:45Z, from a second `eas build --auto-submit` without the flag;
  submission `720125e8…` sat `IN_QUEUE` ("waiting for an available submitter") at least 7 min after
  the build finished, then FINISHED. The remote counter went 1 → 2 → 3 across both profiles. Two
  free-plan builds spent today.
- **The image.** Build #3's log: Node.js 22.23.1, Xcode 26.6 (17F113), CocoaPods 1.16.2, fastlane
  2.236.1 — Expo's `sdk-57` image (`macos-tahoe-26.5-xcode-26.6`). Node ≥ 22.12, so the Lingui
  ESM worry in `native-build-toolchain` is settled; no `node` pin. The log lists
  `EXPO_PUBLIC_SUPABASE_{TARGET,URL_CLOUD,ANON_KEY_CLOUD}` (values not printed);
  `gvosanjceygakbubjfkv` appears 2×, `squnmieznquwjqchhxrc` 0×.
- **`Team (Expo)`.** eas-cli's `ensureTestFlightGroupExistsAsync`
  (`credentials/ios/appstore/ensureTestFlightGroup.js`) creates an internal group `Team (Expo)`
  with `hasAccessToAllBuilds: true` (automatic distribution on) and every ADMIN user, **only when
  the app has no beta group at all**. It runs from the interactive app lookup (`AppProduce.js`, no
  `ascAppId`) and, with an `ascAppId`, behind `eas submit --auto-testflight-setup` (default true).
  Its comment: `hasAccessToAllBuilds` "cannot be patched", so eas-cli deletes and recreates;
  Apple's help shows the checkbox only in "Create a group". Whether it was created here: not
  reported.
- `eas submit:list --json`'s `iosConfig` carries only `ascAppIdentifier`; group membership is
  visible in App Store Connect only.
- `eas submit` uploads to App Store Connect and adds internal groups; it never submits for App
  Store review, and internal groups need no Beta App Review. The version page's build picker lists
  every build of the version, staging ones included, all `1.0.0`.
- eas-cli 25.3.0 exists; 25.1.1 kept.

## Verification

1. **Local, before any build.**
   - `eas config -p ios -e testflight --json` → `environment: "preview"`, `autoIncrement: true`,
     `distribution: "store"`.
   - `-e production` → `production`, unchanged.
   - eas-cli's own `@expo/eas-json`: `getSubmitProfileNamesAsync` → `production`, `testflight`;
     `getSubmitProfileAsync(…, 'ios', n).groups` → `["Staging"]` and `["Production check"]`;
     `getBuildProfileAsync` → `testflight.environment = preview`.
   - `npm run kb:audit`: 87 entries, 80 checked, 0 errors, 1 warning
     (`component-suite-earned-by-owned-logic`, ground moved by step 2's `src/components` commit).
     `native-build-toolchain` passes with the new profile.
2. **Owner, App Store Connect groups:** created before build #3's upload (request 6); not checked
   by the agent.
3. **Owner, build #3 from TestFlight on the iPhone 13:** "works as expected" (request 6), against
   the three checks asked: in `Staging` only, the pill from the first screen, a fresh plus-alias
   sign-in under staging's Auth → Users and not production's. Details beyond that sentence not
   reported.
4. **Production half:** the release plan's Phase 4, by the owner's choice.

`site/free` unchanged: TestFlight testers are not store users, and Supabase and Ireland are unchanged.

## Problems and slips

- D3's flag was verified in eas-cli's source and `--help`, not against EAS's plan limits; the
  refusal came only from the server. One upload lost; the owner's rerun spent a second build where
  `eas submit --id` would have spent none.
- The plan inherited `native-build-toolchain`'s "No EAS build has run" and asked the owner to note
  the first build's credential prompts. Build #1 (2026-10-21) had already done that setup.

## Candidate facts for the librarian

- `eas.json`: `testflight` → EAS `preview` → staging, submit group `Staging`; `production` →
  production, `Production check`. Both groups internal, automatic distribution off, created before
  the first upload, else eas-cli makes `Team (Expo)` with access to every build. Automatic
  distribution cannot be switched after creation via the API (eas-cli recreates); recreate the
  group.
- Builds are told apart by group in App Store Connect and the pill in the app — never by version
  or build number (digits and dots only; one remote counter). **No "What to Test" note:** EAS
  refuses `--what-to-test` (`changelog`) below Enterprise. The API route is a proposal
  (`ai/suggestions/testflight-note-via-asc-api.md`).
- A finished build is uploaded without rebuilding: `eas submit -p ios --profile <p> --id <id>`.
  Uploads queue on EAS's servers ("waiting for an available submitter" = `IN_QUEUE`), not in the
  terminal.
- First EAS build 2026-10-21 (production 1.0.0 (1), uploaded, talks to staging, no pill — to be
  expired). Distribution certificate and App Store profile date from it. Supersedes "No EAS build
  has run". EAS's `sdk-57` image: Node 22.23.1, Xcode 26.6 — supersedes "the EAS image's Node is
  unchecked".
- A TestFlight install replaces the dev client (D6, by design; not separately reported).
- When submitting for review, the version page lists staging builds too: pick the `Production
  check` build. The owner, in both groups, sees both kinds in the TestFlight app ("Previous
  Builds").
