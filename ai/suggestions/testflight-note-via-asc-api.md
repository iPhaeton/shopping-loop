# Suggestion — set TestFlight's "What to Test" note through App Store Connect's API

**Status:** proposal, not an approved step. Kept at the owner's request on 2026-10-23, when task 35
step 3 dropped the note.

**Date:** 2026-10-23, written against commit `60eedbe` plus step 3's uncommitted `eas.json`.

**What this is.** Task 35 step 3 meant to label every TestFlight build with a note: `STAGING: test
database, test accounts only.` on `testflight` builds, `PRODUCTION: real users' database. Owner's
check only.` on `production` builds. The plan was `eas build … --auto-submit --what-to-test "<text>"`.
EAS refused the upload: "This submission specified the `changelog` parameter. Changelog submission
is currently available for Enterprise plan only." Builds now go up with no note. The TestFlight
group and the in-app `STAGING` pill tell them apart (README, "TestFlight builds"). This document is
how to get the note back without EAS.

## How

A script, for example `scripts/testflight-note.mjs <testflight|production> <build number>`, run by
the owner after an upload. It does three things:

1. **Signs an App Store Connect API token.** That is an ES256 JWT with the key ID, the issuer ID,
   `aud: appstoreconnect-v1` and a lifetime of at most 20 minutes. Node's built-in `crypto` signs
   it, so no new dependency is needed.
2. **Finds the build** with `GET /v1/builds?filter[app]=<app id>&filter[version]=<build number>`.
   It retries until the build appears; that takes a few minutes after the upload. Whether the note
   can be set before Apple finishes processing the build is unchecked.
3. **Writes the note** with `POST /v1/betaBuildLocalizations`. The body has `locale: "en-US"`, the
   text in `whatsNew`, and a relationship to the build. If that build already has an `en-US`
   localization, it uses `PATCH /v1/betaBuildLocalizations/{id}` instead, so a second run updates
   the note rather than failing.

The two texts live in the script, keyed by profile, so nobody types them.

## What it needs

- **An App Store Connect API key,** created by the owner under Users and Access → Integrations.
  That gives a key ID, an issuer ID and a `.p8` private key.
  - The `.p8` lives outside the repo, for example in `~/.appstoreconnect/private_keys/`.
    `.gitignore` and `.easignore` already exclude `*.p8`.
  - The key needs a role that may edit TestFlight test details. Which is the lowest such role is
    unchecked.
- **The app's numeric App Store Connect ID** (App Information → Apple ID).

## Costs and risks

- One more command after each upload. Forgetting it leaves the note empty, which is no worse than
  today.
- A key with write access to App Store Connect sits on the owner's Mac.
- If Apple changes the API, the script fails and builds go back to having no note. Nothing else
  breaks.

## Alternatives not taken

- **Typing the note by hand** in App Store Connect (the build → Test Details → What to Test). It
  needs no code. Offered in step 3 and not chosen.
- **EAS's Enterprise plan.** Far out of proportion for a free app.
- **EAS Workflows' `testflight` job,** which takes a `changelog` parameter. Whether the same plan
  limit applies to it is unchecked.
- **An EAS build hook** (`eas-build-on-success`). It runs on the build machine before the upload,
  while the build is not yet in App Store Connect, so it cannot set the note.

## Checks, if it is built

- Run it for a `testflight` build. App Store Connect and the TestFlight app show the STAGING text.
- Run it again with the same arguments. The note is updated, not duplicated, and the script exits 0.
