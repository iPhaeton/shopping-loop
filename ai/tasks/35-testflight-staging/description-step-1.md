# Step 1 — two cloud projects: `gvosanjceygakbubjfkv` becomes staging, production starts fresh

User requests, verbatim, in order:

1. (2026-10-21) "I want to use separate databases for testing in testflight and for production"
2. Answers to the chat's three questions: build setup "Same app, two profiles (Recommended)"; dev
   phone "Test database (Recommended)"; production "Fresh production".
3. "Create a suggestion" → `ai/suggestions/testflight-staging.md`.
4. (2026-10-22) "A visible marker in TestFlight builds is needed"
5. "That is a good solution. Can the staging build be also reflected in the build number or version
   so that it is seen in testflight?"
6. "Prepare the tasks"

Source: `ai/suggestions/testflight-staging.md` at `ad7541c`. Reasons, alternatives and risks live
there; this description is the spec. Prepared 2026-10-22, **not started**: the step begins on the
owner's go-ahead, after P1.

Task 35 is that suggestion in three steps:

1. **this step:** the two projects and their wiring (`config.toml`, EAS environments, docs);
2. the in-app `STAGING` marker;
3. the `testflight` build profile, its TestFlight note and groups, and the first TestFlight build.

## Prerequisites — owner

- **P1.** Supabase dashboard: a new project in the same organization, region **West EU (Ireland),
  eu-west-1**. `site/free/privacy.md` and `site/free/pl/privacy.md` promise Ireland. Name:
  `shopping-list-production`. Optionally rename the current project `shopping-list-staging`. Hand
  over the ref, `<PROD>` below.
- **P2.** The new database's password is never written to a file or the chat. The owner either
  exports `SUPABASE_DB_PASSWORD` in the shell that runs `db push`, or runs that command themselves.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **Which project is which.** **Staging** = `gvosanjceygakbubjfkv`, data kept. The dev phone reaches it through `.env`'s cloud pair (no `.env` edit), and `testflight` builds through EAS `preview`. **Production** = `<PROD>`, reached only by `production` builds, through EAS `production`. Local is unchanged. `pickTarget()` is unchanged: `cloud` means whichever project the environment names. |
| D2 | **The link stays on staging** (`supabase/.temp/project-ref`). Every production command names `--project-ref <PROD>`: `db push`, `config push`, `functions deploy`, `migration list` and `secrets list`, all of which take the flag on CLI 2.116.0. If a command refuses the flag, stop and ask. Never `supabase link` to production as a workaround: every bare command after that would hit production. |
| D3 | **`supabase/config.toml`, the overrides block at its end.** <ul><li>Rename `[remotes.production]` and its four sub-tables (`.auth`, `.auth.email`, `.auth.email.smtp`, `.auth.rate_limit`) to `[remotes.staging]`, keeping `project_id = "gvosanjceygakbubjfkv"`.</li><li>Add a new `[remotes.production]` set with `project_id = "<PROD>"` and the same keys and values. The explanatory comments stay once, on the production set; the staging set gets one line saying it is identical on purpose.</li><li>Rewrite the header: there are two remotes, matched by `project_id`, kept identical so a TestFlight build behaves like the store build. A push names its target with `--project-ref`. The `--yes` rule follows [supabase-config-push-sends-the-whole-root](../../kb/entries/supabase-config-push-sends-the-whole-root.md).</li><li>Templates still inherit from the root and are restated in neither set: `otp-email-templates-carry-the-code`'s check counts exactly two `content_path` lines.</li></ul> |
| D4 | **Staging gets no push of any kind.** The rename changes no value it receives, and it already has all 23 migrations, the auth config, the three functions and both Apple secrets. |
| D5 | **Production setup**, in order, each run on the owner's go-ahead, output into the log. <ol><li>`npx supabase db push --project-ref <PROD> --dry-run`, which should list all 23 migrations; then the same without `--dry-run`. The three nightly purges come with the migrations.</li><li>`set -a; . ./.env; set +a`. Confirm `RESEND_API_KEY` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` are non-empty by printing their **lengths only**. Then `npx supabase config push --project-ref <PROD> --yes`, run once, to apply. Its printed diff goes in the log, secrets redacted. The diff must show the remote values (`site_url = "shopping-list://"`, `max_frequency = "60s"`, SMTP enabled, `email_sent = 30`). Root values there mean the remote block did not match: report it, and push nothing else.</li><li>`npx supabase functions deploy --project-ref <PROD>`, for all three functions, with `verify_jwt` taken from `config.toml`.</li><li>**Owner:** `npx supabase secrets set --project-ref <PROD> APPLE_SIGN_IN_KEY_ID=… APPLE_SIGN_IN_PRIVATE_KEY=…`, with `.env`'s values. Agents are refused `secrets set`.</li><li>**Owner, EAS** (`eas` runs only under nvm's Node 24). <ul><li>Production: take the `sb_publishable_…` key from `npx supabase projects api-keys --project-ref <PROD>`. Run `eas env:update production` for `EXPO_PUBLIC_SUPABASE_URL_CLOUD` (`https://<PROD>.supabase.co`) and for `EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD`.</li><li>Preview: run `eas env:create preview` for `EXPO_PUBLIC_SUPABASE_TARGET=cloud` and for staging's URL and publishable key (`.env`'s cloud pair), with the same visibility as production's variables.</li></ul></li></ol> |
| D6 | **`.env` is read, never edited.** Any read prints names, lengths or digests, never values. A grep that redacted only `*KEY=` once leaked `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` into a transcript. |
| D7 | **`.env.example`, comments only.** The header table and the cloud comment say three things: the cloud pair is **staging**; production's pair lives only in EAS's `production` environment and never in a dev `.env`; the `api-keys` hint names staging. The lines `EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://gvosanjceygakbubjfkv.supabase.co` and the blank `…_ANON_KEY_CLOUD=` stay (the check in `supabase-local-stack`). The stale "Expo Go" wording goes. |
| D8 | **`scripts/load-test.mjs`.** `--target cloud` now reaches staging (`.env`'s cloud pair), so its `--production` guard becomes `--staging`. Update the guard's message ("--target cloud is the staging project (.env's cloud pair): pass --staging to mean it"), the usage line and the two header examples. Nothing else in the script changes. Load tests belong on staging; production is never load-tested. |
| D9 | **`README.md` § "Two databases, chosen by where the app is running"** becomes three databases: local; staging (dev phone and TestFlight builds); production (production builds only). <ul><li>Fix the section's "Expo Go" wording along the way.</li><li>Add the deploy rule: every migration, function or auth-config change goes to staging first, then again with `--project-ref <PROD>`, with the commands.</li><li>The toolchain paragraphs at the end of the section are stale, but they are not this step's.</li></ul> |
| D10 | **`ai/suggestions/app-store-release-free.md` 4.3:** production is now `<PROD>`, set up on the step's date; the old project is staging. 4.2 and Phase 4 are step 3's. |
| D11 | **`site/free` is unchanged.** Supabase stays the processor and Ireland the location. The log says so. |

## Files

- `supabase/config.toml`: the overrides block (D3).
- `.env.example`: comments (D7).
- `scripts/load-test.mjs`: the guard flag (D8).
- `README.md`: the databases section (D9).
- `ai/suggestions/app-store-release-free.md`: 4.3 (D10).

## Verification

1. **Production project:**
   - `npx supabase migration list --project-ref <PROD>`: 23 applied, matching local.
   - `GET https://<PROD>.supabase.co/auth/v1/settings` with production's publishable key: `email`,
     `google` and `apple` all `true`.
   - `POST https://<PROD>.supabase.co/functions/v1/delete-account` with only the publishable key:
     not 404.
   - `npx supabase secrets list --project-ref <PROD>`: both Apple digests equal the SHA-256 of
     `.env`'s values. Compute them without printing the values.
   - `POST …/functions/v1/reset-apple-sign-in` with `{"authorizationCode":"fake"}`: 400
     `apple_code_rejected`.
   - **Only with the owner's OK:** one `POST /auth/v1/otp` to the owner's address answers 200
     `{}`. This proves Resend SMTP; it sends a real code and creates the owner's production user.
   - **Auth config read-back:** there is no CLI read-back. The owner checks in the dashboard, or
     signs in so Playwright can read it: Site URL `shopping-list://`, SMTP on (Resend), email rate
     limit 30, and the Cron page listing the three purges.
2. **Staging untouched:** `npx supabase migration list` (linked) is unchanged, and staging's
   `/auth/v1/settings` is unchanged.
3. **What each environment bundles:**
   - Run `eas env:exec preview "npx expo export -p ios --output-dir <scratchpad>/preview"`, then
     the same for `production`.
   - Grep each bundle for both refs. Preview carries `gvosanjceygakbubjfkv` and not `<PROD>`;
     production the reverse.
   - This also shows that EAS's values beat `.env`'s. It is a JavaScript bundle only, no native
     build.
4. `node scripts/load-test.mjs cleanup --target cloud` without `--staging` exits 2 with the new
   message. Run nothing else from the script.
5. `npm test`, `npm run typecheck`, `npm run kb:audit`. The KB checks grep for
   `[remotes.production]`, `[remotes.production.auth.rate_limit]`,
   `[remotes.production.auth.email.smtp]` and `project_id = "gvosanjceygakbubjfkv"`, and all of
   them remain. A failure goes to the librarian, not into an `ai/kb/` edit.

## Afterwards

Write the implementation log, then run `/librarian deposit 35`. Candidate facts:

- the two projects and which is which;
- `cloud` = the project the environment names;
- the link stays on staging, and production is always `--project-ref`;
- two remote blocks, kept identical;
- every deploy happens twice;
- EAS `preview` = staging;
- the load test's `--staging`;
- production's Apple, functions and SMTP status starts over, since nothing has run there yet.

Entries likely touched: `supabase-local-stack`, `supabase-target-picked-at-runtime`,
`native-build-toolchain`, `supabase-config-push-sends-the-whole-root`,
`edge-functions-local-dev-loop`, `cloud-auth-mail-goes-through-resend`,
`apple-refresh-token-revoked-before-account-deletion`.
