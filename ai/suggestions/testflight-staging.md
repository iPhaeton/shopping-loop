# Suggestion — a staging database for TestFlight, a fresh one for production

**Status:** turned into task 35 on 2026-10-22 ([ai/tasks/35-testflight-staging/](../tasks/35-testflight-staging/)),
which is the spec, in three steps: the two projects, the marker, and TestFlight builds. None of them
has started. This page keeps the reasons and the alternatives. The cloud setup in "Setting up the
production project" is operations, run command by command on the owner's go-ahead.

**Date:** 2026-10-21, written against commit `b6d362b`. Revised 2026-10-22 against `9a9dfa2`: the
visible staging marker (D4) moved from "Not covered" into scope.

**What this is.** Today there is one cloud Supabase project, `gvosanjceygakbubjfkv` (eu-west-1).
The dev build on the iPhone 13 uses it, and so would every EAS build, because EAS's `production`
environment points there too. This document separates them:

| database | project | who reaches it | `STAGING` marker |
|---|---|---|---|
| local | Docker, `npx supabase start` | the browser and the simulator, unchanged | no |
| **staging** | `gvosanjceygakbubjfkv`, renamed, data kept | the dev build on a phone (`npm start`) and every `testflight` EAS build | **yes** |
| **production** | a new, empty project, also in eu-west-1 | `production` EAS builds only, i.e. the App Store | no |

**Why now.** No EAS build has run, nothing has shipped, and the current project holds only the
owner's test accounts. This is the cheapest moment to start production clean.

## Decisions — settled with the owner, 2026-10-21

| # | decision |
|---|---|
| D1 | **One app, two EAS build profiles.** `testflight` builds in staging's address and `production` builds in production's. Both upload to the same App Store Connect app (`com.shoppingloop.app`), so nothing changes for Apple, Google or Sign in with Apple. |
| D2 | **The dev phone uses staging.** Only production-profile builds ever reach production. |
| D3 | **Fresh production.** The current project becomes staging, with its data and setup. A new, empty project becomes production, and production's setup (task 33 era, release plan 4.3) is redone there. |
| D4 | **A staging build shows it is one, both in the app and in TestFlight** (owner, 2026-10-22: "A visible marker in TestFlight builds is needed"; then "Can the staging build be also reflected in the build number or version so that it is seen in testflight?"). Production-profile builds land in TestFlight too, so otherwise a tester can't tell which database the installed build talks to. The owner accepted the in-app marker as designed below. In TestFlight, a build note and tester groups do the job, because the version and build number can't. |

## Alternatives not taken

- **A separate beta app** (`com.shoppingloop.app.beta`, "ShoppingLoop Beta", its own TestFlight).
  It could be installed beside the real app, and testers could not get a production build by
  mistake. But it needs:
  - a new App ID with Sign in with Apple;
  - a new App Store Connect record;
  - a new Google iOS OAuth client and URL scheme;
  - an Apple key that signs for the second bundle ID (`BUNDLE_ID` is hard-coded in
    `supabase/functions/_shared/apple.ts`);
  - a dynamic `app.config.ts`, which every KB check that reads `require('./app.json')` would have
    to follow.

  Too much for a solo hobby release. Worth revisiting if outside testers become many.
- **Detecting TestFlight at runtime**, so that one binary picks staging in TestFlight and production
  from the App Store. Expo has no API for it, so it would need a native module. App Review installs
  are reported to run in Apple's sandbox like TestFlight ones, so reviewers could land on staging. A
  misfire in the other direction would send real users to the test database.

## How this fits the runtime target choice

[supabase-target-picked-at-runtime](../kb/entries/supabase-target-picked-at-runtime.md) chooses
`local` or `cloud` at runtime because one Metro serves the browser and the dev client at once, so a
value baked in at build time would be wrong for one of them. **That choice stays.** What this
document adds is which project `cloud` means, and that comes from the environment:

| where the bundle is built | `cloud` pair comes from | project |
|---|---|---|
| Metro on this Mac (`npm start`) | `.env` | staging |
| EAS, `testflight` profile | EAS environment `preview` | staging |
| EAS, `production` profile | EAS environment `production` | production |

An EAS build has one runtime and no shared Metro, so the original objection does not apply.
**How the target is picked does not change.** `pickTarget()` in `src/lib/supabaseTarget.ts` already
sends a physical device to `cloud`. The user's `.env` already points `cloud` at
`gvosanjceygakbubjfkv`, so it needs no edit. The only new app code is the marker below.

**One install switching databases is safe.** That happens when a TestFlight build is installed over
a production one, or the reverse. supabase-js keys the saved session by project ref
(`sb-<ref>-auth-token`), so the other project's session is simply absent and the app asks for
sign-in. The outbox, list cache and name cache (`src/lib/outbox.ts`, `listCache.ts`, `nameCache.ts`)
are keyed by user ID, which differs between projects, so no queued write can replay into the wrong
database.

## The staging marker (D4)

**What it looks like.** A small pill reading `STAGING`, on every screen:

- **Colours:** fixed amber with dark text, the same in Day and Night. It is deliberately outside the
  theme's tokens, so nobody mistakes it for part of the design.
- **Position:** centred, with its bottom edge on the top safe-area inset (`insets.top`). That puts
  it under the iPhone 13's notch or a Dynamic Island, between the clock and the status icons.
- **Size:** roughly 14pt tall. The exact size and position get settled on the owner's phone.

**When it shows: whenever the app is talking to staging.** That is worked out from the database
address, not set by a separate flag:

- `src/lib/supabaseTarget.ts` gets a constant `PRODUCTION_URL` (`https://<PROD>.supabase.co`) and a
  helper, e.g. `onStaging()`.
- The helper is true when `pickTarget()` is `cloud` and `targets.cloud.url` is not `PRODUCTION_URL`.
  It ignores a trailing slash, and compares strings rather than using React Native's `URL`, which
  has no `host`.

| where the app runs | database | marker |
|---|---|---|
| browser, simulator | local | no |
| dev build on a phone (`npm start`) | staging | yes |
| `testflight` EAS build | staging | yes |
| `production` EAS build | production | no |

- **Why not a separate flag.** The obvious alternative is an `EXPO_PUBLIC_` flag set only in EAS's
  `preview` environment. But a flag and the database address are two values that can disagree:
  - if `preview` were ever pointed at production, the marker would still say staging;
  - if `production` were ever given staging's address, nothing would warn anyone.

  Working the marker out from the address means it can't be wrong. The second mistake then shows
  up loudly, as a marker on the production build, during the production smoke test and before App
  Review sees it. The cost is that the production address now lives in two places, which a KB check
  can keep matching (see "When this lands").
- **Why the dev phone shows it too.** The dev phone is on staging. Design sign-off happens on the
  simulator, which runs against the local database, so sign-off shots and mockup comparisons never
  show the marker, and neither do Maestro flows ([phone-is-the-product](../kb/entries/phone-is-the-product.md)).
- **Why that spot is free on every screen.** Every screen's content starts at or below
  `insets.top`:
  - `ScreenHeader`'s row at `insets.top + HEADER_GAP`;
  - Lists' title row at `insets.top + spacing.lg`;
  - List detail's and Sharing's pinned headers at `insets.top`.

  So the strip just above that line holds only the status bar's own clock and icons, at the sides.
  No screen opens a native modal, so a single overlay drawn in `App.tsx`, after the navigator,
  stays on top of all of them.
- **What still covers it.** System sheets (Apple, Google), alerts and the native launch screen. The
  launch screen is the same in both builds, so the marker appears from the first screen the app
  draws.
- **Not translated, no Lingui message.** It is shown only to testers, like `ShoppingLoop` in
  `AuthFrame`, so it costs no translation and changes no catalog.
- **No taps, hidden from VoiceOver.** It uses `pointerEvents="none"` and
  `accessibilityElementsHidden` / `importantForAccessibility="no-hide-descendants"`. So it never
  catches a tap meant for the status bar, and the accessibility tree is the same as production's,
  which every test and Maestro query goes through
  ([queries-go-through-a11y-labels](../kb/entries/queries-go-through-a11y-labels.md)).
- **In the production bundle, but never drawn.** The component's code is still in the production
  bundle, because the condition is only known at runtime; there it is always false.

**Alternatives not taken for the marker:**

- **A different icon or name for TestFlight builds.** This would show on the home screen before the
  app is even opened. But it needs a dynamic `app.config.ts` plus three more icons (light, dark,
  tinted). TestFlight's own orange dot next to the app's name is no substitute: it marks *every*
  TestFlight install, production-profile ones included.
- **A line on the Account screen only.** A tester would have to go looking for it, and bug
  screenshots of other screens wouldn't show it.

## Telling the builds apart in TestFlight (D4)

**Not through the version or build number.** TestFlight lists a build as `1.0.0 (42)`, the version
then the build number.

- Apple allows only digits and dots in both (`CFBundleShortVersionString`, `CFBundleVersion`), so a
  word like `staging` can't go in either.
- A number code, such as odd build numbers for staging, would need one counter per profile. EAS
  keeps a single remote counter for the whole app (`appVersionSource: "remote"`), shared by both
  profiles, so the two kinds of build take turns on it. Even if it worked, a tester couldn't read
  the code.
- A different version for staging builds would start a second version line in App Store Connect,
  beside the one the store release is built on.

**Through two things TestFlight shows for each build.** Both are set at upload by eas-cli 25.1.1;
checked in its `--help` and the `eas.json` submit schema.

- **The "What to Test" note.** `eas build … --auto-submit --what-to-test "<text>"` sets it. Testers
  see it with the build in the TestFlight app, and so does App Store Connect. The submit profile
  has no field for it, so it goes on the command line, and the README keeps both commands:
  - `eas build -p ios --profile testflight --auto-submit --what-to-test "STAGING: test database, test accounts only."`
  - `eas build -p ios --profile production --auto-submit --what-to-test "PRODUCTION: real users' database. Owner's check only."`

  If someone forgets the flag, the note is just empty, not wrong, and the marker inside the app
  still shows.
- **Tester groups.** A submit profile's `ios.groups` adds every upload to the named internal
  TestFlight groups:
  - `testflight` → `["Staging"]`, which holds the testers and the owner;
  - `production` → `["Production check"]`, which holds only the owner.

  Both groups have automatic distribution off, so a build reaches a group only through its profile.
  Testers are then never offered a production build, and App Store Connect shows each build's group
  next to it. This replaces the hand-sorting that "Living with two cloud projects" described.
  `groups` covers internal groups only, meaning App Store Connect users on the team. An outside
  tester in an external group still gets builds added by hand, and the first one goes through
  Apple's beta review.

## What changes in the repo

1. **`supabase/config.toml`, the production overrides block at its end:**
   - Rename `[remotes.production]` and its four sub-tables (`.auth`, `.auth.email`,
     `.auth.email.smtp`, `.auth.rate_limit`) to `[remotes.staging]`, keeping
     `project_id = "gvosanjceygakbubjfkv"`.
   - Add an identical `[remotes.production]` set with the new ref: `site_url`,
     `additional_redirect_urls`, `max_frequency = "60s"`, the Resend SMTP block and
     `email_sent = 30`.
   - The header comment says the two are kept identical on purpose, so a TestFlight build behaves
     like the store build. Templates keep inheriting from the root
     ([supabase-config-push-sends-the-whole-root](../kb/entries/supabase-config-push-sends-the-whole-root.md)).
2. **`eas.json`:**
   - add build profile `"testflight": { "environment": "preview", "autoIncrement": true }`;
   - set `"submit": { "production": { "ios": { "groups": ["Production check"] } }, "testflight": { "ios": { "groups": ["Staging"] } } }`.

   Then `eas build -p ios --profile testflight --auto-submit` builds, uploads and hands the build to
   its group in one go. Build numbers stay one shared remote counter.
3. **`.env.example`:** the header and the cloud comment say:
   - the cloud pair is staging;
   - production's pair lives only in EAS's `production` environment and never goes in a dev `.env`.

   Its `EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://gvosanjceygakbubjfkv.supabase.co` line stays, and so
   does the KB check on it. Its stale "Expo Go" wording goes.
4. **`src/lib/supabaseTarget.ts`:**
   - add one sentence to the `pickTarget()` doc comment saying which project `cloud` is in each
     place;
   - add `PRODUCTION_URL`, built from the same new ref as `config.toml`, so both wait until the owner
     has created the project;
   - add the `onStaging()` helper (D4), with unit tests for the four rows of the marker table.

   The tests set `process.env` and load the module inside `jest.isolateModules`, because `targets`
   is read when the module loads.
5. **The marker:** a new `src/components/StagingMarker.tsx`, drawn once in `App.tsx` inside
   `SafeAreaProvider`, after the navigator. It returns `null` unless `onStaging()` is true.
6. **`README.md` § "Two databases, chosen by where the app is running":** three databases, as in the
   table at the top, plus the deploy commands for both projects, one line about the marker, and the
   two `eas build` commands with their `--what-to-test` notes.
7. **[app-store-release-free.md](app-store-release-free.md):**
   - 4.2: the `testflight` profile and the `preview` environment.
   - 4.3: production is now the new project, and its setup was redone.
   - Phase 4: test in TestFlight against staging, then smoke-test one production build against
     production.

## Setting up the production project

**The repo stays linked to staging** (`supabase/.temp/project-ref` is already `gvosanjceygakbubjfkv`).
A command that omits the target then hits staging, and production is always named with
`--project-ref <PROD>`. `db push`, `config push`, `migration list` and `functions deploy` all take
that flag (checked on CLI 2.116.0), so the link never moves.

1. **Owner, dashboard:** create the project in the same organization, region **West EU (Ireland),
   eu-west-1**. `site/free/privacy.md` and `pl/privacy.md` promise that accounts and lists are stored
   in Ireland. The free plan allows two active projects, and one exists. Suggested names:
   `shopping-list-production`, with the current one renamed `shopping-list-staging`.
2. **Migrations:** `npx supabase db push --project-ref <PROD> --dry-run` should list all 23. Then run
   it without `--dry-run`. If it asks for the database password, the owner exports
   `SUPABASE_DB_PASSWORD` in their own shell. The three nightly purges are scheduled by migrations,
   so they come along.
3. **Auth config:** run `set -a; . ./.env; set +a` and confirm `RESEND_API_KEY` and
   `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` are non-empty. Then run
   `npx supabase config push --project-ref <PROD> --yes`. It is a fresh project and the intent is to
   apply; the printed diff goes in the step's log. Never run it to look
   ([supabase-config-push-sends-the-whole-root](../kb/entries/supabase-config-push-sends-the-whole-root.md)).
   This turns on email, Google and Apple sign-in. They need nothing new on Google's or Apple's side:
   both use native ID tokens, checked against the same client IDs and bundle ID.
4. **Edge Functions:** `npx supabase functions deploy --project-ref <PROD>` deploys all three, with
   `verify_jwt` from `config.toml`.
5. **Owner, Apple secrets** (agents are refused `secrets set`): run
   `npx supabase secrets set --project-ref <PROD> APPLE_SIGN_IN_KEY_ID=… APPLE_SIGN_IN_PRIVATE_KEY=…`
   with `.env`'s values. The same key serves both projects.
6. **Owner, EAS** (`eas` runs under nvm's Node 24):
   - Production: take the `sb_publishable_…` key from
     `npx supabase projects api-keys --project-ref <PROD>`. Then run
     `eas env:update production --variable-name EXPO_PUBLIC_SUPABASE_URL_CLOUD --value https://<PROD>.supabase.co`,
     and the same for `EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD`.
   - Preview: run `eas env:create preview --name … --value …` three times, for
     `EXPO_PUBLIC_SUPABASE_TARGET=cloud` and for staging's URL and publishable key (the cloud pair
     in `.env`). Use the same visibility as production's variables.
7. **Owner, App Store Connect → TestFlight**, before the first upload: create the internal groups
   `Staging` (testers and owner) and `Production check` (owner only), both with automatic
   distribution off.

Staging needs nothing new. It already holds all 23 migrations, the pushed auth config, the three
functions and the Apple secrets. The block rename does not change its content, so it needs no push.

## Checks

- **Production project**, read-only unless noted:
  - `npx supabase migration list --project-ref <PROD>`: 23 applied, matching local.
  - `GET https://<PROD>.supabase.co/auth/v1/settings` with production's publishable key: email,
    google and apple all `true`.
  - `POST /functions/v1/delete-account` with only that key: not 404.
  - `npx supabase secrets list --project-ref <PROD>`: each digest equals the SHA-256 of `.env`'s
    value.
  - `POST reset-apple-sign-in` with `{"authorizationCode":"fake"}`: 400 `apple_code_rejected`.
  - With the owner's OK: one `/auth/v1/otp` to the owner's address answers 200 `{}`, which proves
    Resend SMTP. It sends a real code and creates the owner's production user.
  - The dashboard's Cron page lists the three purges.
- **What each profile bundles:** run
  `eas env:exec preview "npx expo export -p ios --output-dir <scratch>/preview"`, then the same for
  `production`, and grep each bundle for both refs. Preview should carry `gvosanjceygakbubjfkv` and
  not the new ref; production the reverse. This also shows that EAS's values win over `.env`'s. It
  builds only the JavaScript bundle, not a native build, so it is safe on this Mac
  ([native-build-toolchain](../kb/entries/native-build-toolchain.md)).
- **Repo:** run `npm test`, `npm run typecheck` and `npm run kb:audit`. The KB checks grep for
  `[remotes.production]` and the staging ref, and both remain.
- **Marker before any build:**
  - Run `EXPO_PUBLIC_SUPABASE_TARGET=cloud npm run web` and look at 390×844: the marker shows, and
    covers nothing on Lists, List detail, Account or Sign in.
  - Run `npm run web` on the local database (check `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET` first):
    no marker.
  - On the owner's dev phone, check that it clears the iPhone 13's notch.
- **End to end (owner, Apple login and two-factor):**
  - Run the `testflight` command from "Telling the builds apart in TestFlight". In App Store
    Connect, the build carries the STAGING note and sits in `Staging` only. Install it from
    TestFlight: the marker shows from the first screen.
  - Sign in with a fresh plus-alias address. It should appear under Auth → Users in staging, not in
    production.
  - The production smoke test (release plan, Phase 4): the build carries the PRODUCTION note, sits
    in `Production check` only, and shows **no** marker. A marker there means the build has
    staging's address. Stop before submitting it for review.

## Living with two cloud projects

- **Every migration, function or auth-config change ships twice:** to staging first, then with
  `--project-ref <PROD>`. A change that reached only staging looks done in TestFlight and is missing
  from the store build; this has happened once already, with Edge Functions
  ([edge-functions-local-dev-loop](../kb/entries/edge-functions-local-dev-loop.md)).
- **Every production-profile build also lands in TestFlight**, because both profiles upload to the
  same app. The submit profiles' groups keep production builds away from testers (see "Telling the
  builds apart in TestFlight"). A tester group with automatic distribution switched back on would
  undo that.
- **Free-plan pausing now applies to two projects.** A project with too little activity for 7 days
  pauses until restored by hand. Staging will pause between test rounds, which is harmless.
  Production's risk is unchanged: decision 0.3 of [app-store-release-free.md](app-store-release-free.md).
- **Apple sign-in is shared.** Both projects use the same bundle ID, so to Apple they are one app.
  Deleting an Apple-linked test account on staging revokes that Apple ID's consent for the app. For
  a while, that person's next Apple sign-in on production gets the returning sheet with no email
  ([apple-revoke-leaves-an-email-less-returning-sheet](../kb/entries/apple-revoke-leaves-an-email-less-returning-sheet.md)).
- **Mail quota is shared.** Both projects send through the same Resend key and
  `no-reply@mail.shopping-loop.com`, and Resend's free plan allows 100 emails a day for all of it,
  support replies included.

## Not covered

- **The build number or the project ref on screen.** The marker says only *staging*. A tester's
  build number is in the TestFlight app.
- **Android.** No Play release is planned; `npm run android` keeps the runtime choice as today.
- **Copying data from staging to production.** Production starts empty by decision D3.
- **Supabase branching** is a Pro-plan feature and would replace the second project only on Pro.

## When this lands

Write the implementation log, then run `/librarian deposit <n>`. Facts for the KB:

- there are two cloud projects, and which is which;
- `cloud` means "the project the environment names";
- the link stays on staging;
- `config.toml` has two remote blocks;
- deploys go to both projects;
- the `testflight` profile and the `preview` environment;
- production's Apple, functions and SMTP status starts over, since nothing has been exercised on
  the new project;
- the `STAGING` marker:
  - it is worked out from the database address, never set by a flag, and why;
  - it is untranslated and hidden from VoiceOver;
  - it is not part of the design, so it never appears in a mockup or a sign-off shot.

  A candidate `verify:` check: the ref in `PRODUCTION_URL` equals `[remotes.production]`'s
  `project_id`.
- in TestFlight, builds are told apart by the What to Test note and the tester group, never by the
  version or build number (digits and dots only, one shared counter).

Entries likely touched: `supabase-local-stack`, `supabase-target-picked-at-runtime`,
`native-build-toolchain`, `supabase-config-push-sends-the-whole-root`,
`edge-functions-local-dev-loop`, `cloud-auth-mail-goes-through-resend`,
`apple-refresh-token-revoked-before-account-deletion`, `scope-boundaries` (its never-translated
list) and `phone-is-the-product`.

`site/free` should need no change, because Supabase stays the processor and Ireland the location.
