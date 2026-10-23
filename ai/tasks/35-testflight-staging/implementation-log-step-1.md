# Step 1 — implementation log: staging + fresh production

Date: 2026-10-23. Spec: [description-step-1.md](description-step-1.md). `<PROD>` =
`squnmieznquwjqchhxrc`.

User requests after the spec, verbatim, in order:

1. "What do you need from me to implement the task?"
2. Answers to three questions: the prod ref is "Yes, that's production"; DB password "I run them
   myself (Recommended)"; go-ahead "Ask before each one (Recommended)".
3. "Go" — to `config push --project-ref squnmieznquwjqchhxrc --yes`.
4. "Yes" — to the vector-storage override in both remote blocks (below).
5. "1 and 2 - I'll do myself. You can continue" — the OTP to the owner's address and the dashboard
   read-back are the owner's.

## State found (P1, the owner's, 2026-10-22)

`npx supabase projects list`: `squnmieznquwjqchhxrc`, name **`shopping-list-prod`** (spec said
`shopping-list-production`; owner kept it), eu-west-1, ACTIVE_HEALTHY, Postgres 17.11, created
2026-10-22T18:18Z. Staging `gvosanjceygakbubjfkv` keeps the name `shopping-list` (rename optional,
not done). Link unchanged: `supabase/.temp/project-ref` = `gvosanjceygakbubjfkv`.

`.env` by length only (D6): `URL_CLOUD` 40 (= staging's URL), `ANON_KEY_CLOUD` 46, `RESEND_API_KEY`
36, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` 35, `APPLE_SIGN_IN_KEY_ID` 10,
`APPLE_SIGN_IN_PRIVATE_KEY` 344.

## What was built

| file | change |
|---|---|
| `supabase/config.toml` | Header rewritten: two remotes, matched by `project_id`, kept identical; the link stays on staging, a push names `--project-ref` (both commands shown); `--yes` rule per the KB entry; source `.env` first. `[remotes.production]` now `project_id = "squnmieznquwjqchhxrc"`, comments kept on it ("Expo Go" → "the native app"). New `[remotes.staging]` (`gvosanjceygakbubjfkv`) with the same keys and values, one comment line. **Not in the spec:** `[remotes.production.storage.vector]` and `[remotes.staging.storage.vector]` `enabled = false` (below). Templates not restated: `content_path` and `subject` still count 2. |
| `.env.example` | Comments only (D7): header table says physical device dev build → cloud = staging; `cloud` = the project the environment names; production's pair only in EAS `production`, never a dev `.env`; EAS `preview` carries staging's; the cloud comment and `api-keys` hint name staging. "Expo Go" wording gone. The `URL_CLOUD=https://gvosanjceygakbubjfkv…` line and blank `ANON_KEY_CLOUD=` kept. |
| `scripts/load-test.mjs` | `--production` → `--staging`: option, guard, message ("--target cloud is the staging project (.env's cloud pair): pass --staging to mean it."), usage line, two header examples. Nothing else. |
| `README.md` | "Two databases" → "Three databases": table rows for dev build (staging), TestFlight (EAS `preview`, staging), App Store (EAS `production`, production); "Expo Go" → "the dev build"; `cloud` paragraph; load tests on staging only; deploy-twice rule with the six commands; `db push` password and `.env`-sourcing note. Toolchain paragraphs after it untouched (stale, not this step's). |
| `ai/suggestions/app-store-release-free.md` | "Already done" bullet and 4.3 rewritten for the new project, dated 2026-10-23 (D10). 4.2 and Phase 4 untouched (step 3's). |

`site/free` unchanged (D11): Supabase stays the processor, Ireland the location — the new project is
eu-west-1.

## Production setup (D5)

1. **Migrations — owner ran all three password commands.**
   `db push --project-ref squnmieznquwjqchhxrc --dry-run`: "Loading config override:
   [remotes.production]", "Would push these migrations:" 23, `20260830000000_users.sql` …
   `20261018000001_purge_sign_in_history_schedule.sql`, identical to `ls supabase/migrations`.
   Then without `--dry-run`: the same 23 "Applying migration …", "Finished supabase db push."
   `migration list --project-ref squnmieznquwjqchhxrc`: 23 rows, Local = Remote for every one.
   The "Loading config override: [remotes.production]" line is the first evidence that
   `--project-ref` selects the remote block by `project_id`.
2. **`config push` — owner ran it.** The auto-mode classifier denied the agent's
   `set -a; . ./.env; set +a; … config push --project-ref squnmieznquwjqchhxrc --yes` despite the
   owner's "Go"; not worked around. Owner's pasted run:
   ```
   Loading config override: [remotes.production]
   Pushing config to project: squnmieznquwjqchhxrc
   Remote API config is up to date.
   Remote DB config is up to date.
   Remote Auth config is up to date.
   Updating Storage service with config: diff remote[storage] local[storage]
    [vector]
   -enabled = false
   +enabled = true
   Do you want to push storage config to remote? [Y/n] y
   unexpected status 402: {"message":"Please upgrade the project to a paid tier to enable vector buckets"}
   ```
   "Auth up to date" on a project created the day before means an earlier run had already applied
   it; that run's output (the auth diff the spec wanted logged) was not pasted and is not in this
   log. Evidence in its place: the clean rerun below and production's `/auth/v1/settings`
   (Verification).
   **Vector storage:** the root's `[storage.vector] enabled = true` is `supabase init`'s default
   (commit `e2623c2`, 2026-08-27); the app uses no storage. The free plan refuses vector buckets
   with 402, so every push would fail at the storage step (order observed: API, DB, Auth, Storage).
   Fix, on the owner's "Yes": `enabled = false` under both remote blocks, with a comment on the
   production one. Owner's rerun after it:
   ```
   Loading config override: [remotes.production]
   Pushing config to project: squnmieznquwjqchhxrc
   Remote API config is up to date.
   Remote DB config is up to date.
   Remote Auth config is up to date.
   Remote Storage config is up to date.
   ```
   Staging got no push (D4). Task 6 step 2's push (2026-09-17) reported staging's Storage up to
   date with the same root `true`, so staging's vector state is unknown; its next push will set it
   `false`, which is harmless.
3. **Functions — owner ran** `npx supabase functions deploy --project-ref squnmieznquwjqchhxrc`:
   delete-account (749 kB), reset-apple-sign-in (6.1 kB), store-apple-token (748 kB), "Deployed
   Functions on project squnmieznquwjqchhxrc".
4. **Apple secrets — owner** (`secrets set` with `"$APPLE_SIGN_IN_KEY_ID"` /
   `"$APPLE_SIGN_IN_PRIVATE_KEY"` from the sourced `.env`).
5. **EAS — owner**, under nvm Node 24.11.0, eas-cli 25.1.1. `eas env:update` is marked deprecated
   there ("use eas env:set"), so the commands were `eas env:set <env> --name … --value …
   --visibility plaintext --non-interactive`. Visibility `plaintext` matches production's existing
   three (listed as `PUBLIC`). Result by `eas env:list --format long`, names only:
   production `URL_CLOUD` and `ANON_KEY_CLOUD` updated Oct 23, `TARGET` still Oct 21; preview
   `TARGET`, `URL_CLOUD`, `ANON_KEY_CLOUD` created Oct 23.

## Verification

1. **Production:**
   - `migration list`: 23/23 (owner's run, above).
   - `GET /auth/v1/settings` with production's publishable key, which was taken from
     `projects api-keys -o json` inside a pipe and never printed: `email`, `google` and `apple` all
     `true`, `phone` false, `disable_signup` false, `mailer_autoconfirm` true. Staging returns the
     same fields with the same values.
   - `functions list --project-ref … -o json`: all three ACTIVE, v1; `verify_jwt` true for
     `delete-account` and `store-apple-token`, false for `reset-apple-sign-in`.
   - `POST /functions/v1/delete-account` with only the publishable key: 401
     `{"code":"no_authorization",…}`, not 404.
   - `secrets list -o json`: `APPLE_SIGN_IN_KEY_ID` and `APPLE_SIGN_IN_PRIVATE_KEY` digests equal the
     SHA-256 of `.env`'s values, compared in node without printing either.
   - `POST /functions/v1/reset-apple-sign-in` `{"authorizationCode":"fake"}`: 400
     `apple_code_rejected`.
   - **OTP to the owner's address and the dashboard read-back** (Site URL, SMTP, email rate limit
     30, Cron's three purges): the owner's, per request 5; results not reported when this log was
     written. Until then, Resend SMTP on production is unproven, as are the four dashboard values.
2. **Staging untouched:** `migration list --linked`: 23/23, unchanged. It needed no password:
   "Initialising login role...". Whether `--project-ref` does the same was not tried. Staging's
   `/auth/v1/settings` is the same as before the step.
3. **Bundles:** `eas env:exec <env> "npx expo export -p ios --output-dir <scratchpad>/<env>"`.
   - **First try, without `--clear`:** both exports produced the same file,
     `index-10f8961ad280bcd6d7608e6ea17dded7.hbc`, and both named only `gvosanjceygakbubjfkv`.
     Metro reused its cache with the old inlined `EXPO_PUBLIC_*` values.
   - **With `--clear`:** production `index-7a94e2c2….hbc` has `squnmieznquwjqchhxrc` once and
     `gvosanjceygakbubjfkv` 0 times. Preview `index-10f8961a….hbc` has `gvosanjceygakbubjfkv` once
     and `squnmieznquwjqchhxrc` 0 times.
   - So EAS's values beat `.env`'s (production's URL is not `.env`'s), but only after `--clear`. An
     EAS cloud build starts with no cache.
4. `node scripts/load-test.mjs cleanup --target cloud`: exit 2, new message. Nothing else run.
5. `npm run typecheck` clean. `npx jest` 1215/1215. The first `npm test` run, straight after the KB
   audit, failed 9 tests in 8 suites (one at `src/components/UserAutocomplete.test.tsx:101`); no
   `src/` file changed, and both reruns passed everything. `npm run kb:audit`: 87 entries, **1
   error**. `shoppingloop-is-the-visible-name-only` fails at its last clause:
   `sed -n 's/^site_url = "\(.*\):\/\/"$/\1/p'` now prints `shopping-list` twice, once per remote
   block, and the result is compared with the single scheme. Left for the librarian per the spec.
   The four "ground moved" warnings are the uncommitted edits.

## Problems and slips

- The classifier blocked the agent's `config push --yes`. The owner ran `config push` and
  `functions deploy` instead.
- `eas env:list --format long` prints each value on a `Value  …` line with no colon. A sed meant to
  mask `Value:` missed it, and staging's `sb_publishable_…` key reached the transcript. It is a
  client-bundle key, not a secret. Filter with awk on `Name`/`Visibility`/`Updated at` only.
- macOS has no `timeout`.

## Candidate facts for the librarian

- Two cloud projects: staging `gvosanjceygakbubjfkv` (data kept; the dev phone via `.env`'s cloud
  pair; TestFlight via EAS `preview`), production `squnmieznquwjqchhxrc` (`shopping-list-prod`,
  eu-west-1; `production` builds only via EAS `production`). `cloud` = the project the environment
  names; `pickTarget()` unchanged.
- The link stays on staging. Production is always `--project-ref squnmieznquwjqchhxrc`, never
  `supabase link`. The CLI prints "Loading config override: [remotes.production]" when the ref
  matches.
- Two identical remote blocks, `[remotes.production]` and `[remotes.staging]`. The
  `shoppingloop-is-the-visible-name-only` check needs fixing for the two `site_url` lines.
  `supabase-config-push-sends-the-whole-root`'s check still passes, but its text describes one
  block and the old project.
- Vector storage: the root `true` is an init default, and a free project answers 402. Both remote
  blocks override it to `false`.
- Every migration, function and auth-config change is deployed twice, staging first (README).
- EAS `preview` = staging, three plaintext variables. Production's `URL_CLOUD` and
  `ANON_KEY_CLOUD` are the new project's since 2026-10-23. eas-cli 25.1.1 deprecates `env:update`
  in favour of `env:set`.
- A local `expo export` checking `EXPO_PUBLIC_*` across environments needs `--clear`, or Metro's
  cache serves the old inlined values.
- `scripts/load-test.mjs --target cloud` needs `--staging`. Production is never load-tested.
- Production's history starts over: functions v1 and the Apple secrets set 2026-10-23. No real
  Apple exchange, Google sign-in, realtime client or (until the owner reports) SMTP send has run
  there. The facts in `apple-refresh-token-revoked-before-account-deletion` and
  `cloud-auth-mail-goes-through-resend` about "cloud since …" now describe staging.
- `migration list --linked` uses a temporary login role, so it needs no password.
