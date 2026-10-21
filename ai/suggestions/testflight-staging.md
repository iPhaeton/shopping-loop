# Suggestion — a staging database for TestFlight, a fresh one for production

**Status:** proposal, not an approved step. Its repo changes need an
`ai/tasks/<n>/description-step-<n>.md` first. The cloud setup in "Setting up the production project"
is operations, run command by command on the owner's go-ahead.

**Date:** 2026-10-21, written against commit `b6d362b`.

**What this is.** Today there is one cloud Supabase project, `gvosanjceygakbubjfkv` (eu-west-1).
The dev build on the iPhone 13 uses it, and so would every EAS build, because EAS's `production`
environment points there too. This document separates them:

| database | project | who reaches it |
|---|---|---|
| local | Docker, `npx supabase start` | the browser and the simulator, unchanged |
| **staging** | `gvosanjceygakbubjfkv`, renamed, data kept | the dev build on a phone (`npm start`) and every `testflight` EAS build |
| **production** | a new, empty project, also in eu-west-1 | `production` EAS builds only, i.e. the App Store |

**Why now.** No EAS build has run, nothing has shipped, and the current project holds only the
owner's test accounts. This is the cheapest moment to start production clean.

## Decisions — settled with the owner, 2026-10-21

| # | decision |
|---|---|
| D1 | **One app, two EAS build profiles.** `testflight` builds in staging's address and `production` builds in production's. Both upload to the same App Store Connect app (`com.shoppingloop.app`), so nothing changes for Apple, Google or Sign in with Apple. |
| D2 | **The dev phone uses staging.** Only production-profile builds ever reach production. |
| D3 | **Fresh production.** The current project becomes staging, with its data and setup. A new, empty project becomes production, and production's setup (task 33 era, release plan 4.3) is redone there. |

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
**No app logic changes.** `pickTarget()` in `src/lib/supabaseTarget.ts` already sends a physical
device to `cloud`. The user's `.env` already points `cloud` at `gvosanjceygakbubjfkv`, so it needs no
edit.

**One install switching databases is safe.** That happens when a TestFlight build is installed over
a production one, or the reverse. supabase-js keys the saved session by project ref
(`sb-<ref>-auth-token`), so the other project's session is simply absent and the app asks for
sign-in. The outbox, list cache and name cache (`src/lib/outbox.ts`, `listCache.ts`, `nameCache.ts`)
are keyed by user ID, which differs between projects, so no queued write can replay into the wrong
database.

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
2. **`eas.json`:** add build profile `"testflight": { "environment": "preview", "autoIncrement": true }`
   and `"submit": { "production": {}, "testflight": {} }`, so that
   `eas build -p ios --profile testflight --auto-submit` builds and uploads in one go. Build numbers
   stay one shared remote counter.
3. **`.env.example`:** the header and the cloud comment say:
   - the cloud pair is staging;
   - production's pair lives only in EAS's `production` environment and never goes in a dev `.env`.

   Its `EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://gvosanjceygakbubjfkv.supabase.co` line stays, and so
   does the KB check on it. Its stale "Expo Go" wording goes.
4. **`src/lib/supabaseTarget.ts`:** add one sentence to the `pickTarget()` doc comment saying which
   project `cloud` is in each place. Comment only.
5. **`README.md` § "Two databases, chosen by where the app is running":** three databases, as in the
   table at the top, plus the deploy commands for both projects.
6. **[app-store-release-free.md](app-store-release-free.md):**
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
- **Repo:** run `npm run typecheck` and `npm run kb:audit`. The KB checks grep for
  `[remotes.production]` and the staging ref, and both remain.
- **End to end (owner, Apple login and two-factor):**
  - `eas build -p ios --profile testflight --auto-submit`, then install from TestFlight.
  - Sign in with a fresh plus-alias address. It should appear under Auth → Users in staging, not in
    production.

## Living with two cloud projects

- **Every migration, function or auth-config change ships twice:** to staging first, then with
  `--project-ref <PROD>`. A change that reached only staging looks done in TestFlight and is missing
  from the store build; this has happened once already, with Edge Functions
  ([edge-functions-local-dev-loop](../kb/entries/edge-functions-local-dev-loop.md)).
- **Every production-profile build also lands in TestFlight**, because both profiles upload to the
  same app. Turn off automatic distribution for the tester groups in App Store Connect, and add
  only `testflight` builds to them.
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

- **A visible marker in TestFlight builds**, so that a tester can tell which database they are on.
  It would be cheap (an `EXPO_PUBLIC_` flag in the `preview` environment) but is not asked for.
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
  the new project.

Entries likely touched: `supabase-local-stack`, `supabase-target-picked-at-runtime`,
`native-build-toolchain`, `supabase-config-push-sends-the-whole-root`,
`edge-functions-local-dev-loop`, `cloud-auth-mail-goes-through-resend`,
`apple-refresh-token-revoked-before-account-deletion`.

`site/free` should need no change, because Supabase stays the processor and Ireland the location.
