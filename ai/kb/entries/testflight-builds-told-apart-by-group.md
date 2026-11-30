---
id: testflight-builds-told-apart-by-group
title: TestFlight builds are told apart only by their group and the STAGING pill — `--what-to-test` is refused below EAS Enterprise after the build has run, both groups must exist before the first upload, and build 1 is a staging build never to submit for review
type: environment
status: current
tags: [eas, testflight, app-store-connect, ios, release, staging]
sources: [ai/tasks/35-testflight-staging/implementation-log-step-3.md, eas.json, README.md, ai/suggestions/testflight-note-via-asc-api.md, ai/suggestions/app-store-release-free.md, ai/tasks/50-ota-updates/implementation-log-step-1.md, ai/tasks/50-ota-updates/implementation-log-step-2.md]
last_verified: 2026-11-30
verify: node -e "const j=require('./eas.json'), b=j.build, s=j.submit; process.exit(b.testflight.environment==='preview'&&b.testflight.autoIncrement===true&&b.testflight.channel==='staging'&&b.production.environment==='production'&&JSON.stringify(s.testflight.ios.groups)==='[\"Staging\"]'&&JSON.stringify(s.production.ios.groups)==='[\"Production check\"]'?0:1)" && ! grep -rqE 'what-to-test|whatToTest|changelog' eas.json package.json scripts
related: [native-build-toolchain, supabase-target-picked-at-runtime, supabase-local-stack, ios-device-build-skips-provisioning-flags, suggestions-are-proposals, ota-updates-publish-through-the-script]
indexed: false
---

**Two EAS profiles, two internal TestFlight groups, one App Store Connect app.** `eas.json`'s
`testflight` build runs in EAS environment `preview` (staging) and its submit profile adds it to
group `Staging`; `production` runs in `production` and goes to `Production check` (owner only).
README's "TestFlight builds" holds the commands. Inside the app only the `STAGING` pill
([supabase-target-picked-at-runtime](supabase-target-picked-at-runtime.md)) tells them apart, and
in App Store Connect only the group: version and build number cannot (Apple allows digits and dots
only, and one remote counter serves both profiles), and there is no note. The `testflight` profile's
channel is `staging`, so from build 11 (2.0.0, the first carrying `expo-updates`) a TestFlight install
can run code its build number does not identify — a published update, or its own bundle again after a
rollback — and every tester in `Staging` gets each one
([ota-updates-publish-through-the-script](ota-updates-publish-through-the-script.md)).

**Never pass `--what-to-test`.** eas-cli 25.1.1 sends it as the submission's `changelog`, and EAS's
server refuses that below the Enterprise plan ("Changelog submission is currently available for
Enterprise plan only") — Expo's docs and `--help` say nothing. It fails only at upload, after the
build has finished: task 35 lost one upload, and the rerun spent a second free-plan build. Writing
the note through App Store Connect's API is a proposal, not scope
([ai/suggestions/testflight-note-via-asc-api.md](../../../ai/suggestions/testflight-note-via-asc-api.md)).

**A failed or slow upload never needs a rebuild.** `eas submit -p ios --profile <p> --id <build id>`
uploads a finished build. "Waiting for an available submitter" is the submission `IN_QUEUE` on
EAS's servers (7+ minutes once), not a hung terminal — stopping the watch changes nothing.

**Both groups are internal with automatic distribution off**, so a build reaches only its profile's
group and testers are never offered a production build. Automatic distribution cannot be switched
on an existing group (eas-cli's own comment: `hasAccessToAllBuilds` "cannot be patched"; Apple
shows the checkbox only when creating) — to change it, delete and recreate the group.
**Create the groups before any upload.** When the app has no beta group at all, eas-cli
(`ensureTestFlightGroup.js`, behind `eas submit`'s default `--auto-testflight-setup`) creates
`Team (Expo)`: every admin, access to every build. If it appears, delete it.

**`eas submit` never submits for App Store review**, and internal groups need no beta review. But
the version page's build picker lists every `1.0.0` build, staging ones included: when submitting
for review, pick a build from `Production check` and confirm it shows no pill. Build 1
(`b1ebe81d…`, `production` profile, 2026-10-21) predates the production project's EAS values and
the pill — store-signed, talks to staging, shows nothing. The owner asked for it to be expired;
check App Store Connect rather than assume it is gone, and never pick it.

**One bundle ID means one app per phone**: a TestFlight install replaces the dev client, and
getting it back is the owner's device rebuild
([ios-device-build-skips-provisioning-flags](ios-device-build-skips-provisioning-flags.md)).
