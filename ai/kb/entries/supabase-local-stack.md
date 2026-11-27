---
id: supabase-local-stack
title: Three Supabase environments — a local Docker stack whose code lands in Mailpit, plus two cloud projects, staging (linked) and production (always `--project-ref`), each deployed to staging first
type: environment
status: current
tags: [supabase, auth, environment, verification, docker, cloud]
sources: [ai/tasks/2/implementation-log-step-2.md, ai/tasks/3/implementation-log-step-1.md, ai/tasks/5-supabase-cloud/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-2.md, ai/tasks/7-list-sharing/implementation-log-step-1.md, ai/tasks/8-realtime/implementation-log-step-1.md, ai/tasks/9-deletion/implementation-log-step-1.md, README.md, .env.example, ai/tasks/13-google-sign-in/implementation-log-step-1.md, ai/tasks/13-google-sign-in/implementation-log-step-2.md, ai/tasks/20-ux/implementation-log-step-1.md, ai/tasks/22-sticky-headers/implementation-log-step-1.md, ai/tasks/20-ux/implementation-log-step-5.md, ai/tasks/24-search-and-sort/implementation-log-step-2.md, ai/tasks/24-search-and-sort/implementation-log-step-3.md, a572bd3, ai/tasks/27-sign-in-email/implementation-log-step-1.md, ai/tasks/28-invitations/implementation-log-step-1.md, 47965d5, ai/tasks/28-invitations/implementation-log-step-3.md, 5ab9b85, ai/tasks/29-languages/implementation-log-step-3.md, 2c0d4df, ai/tasks/29-languages/implementation-log-step-6.md, 1b1ded3, ai/tasks/35-testflight-staging/implementation-log-step-1.md, ai/tasks/47-invite-by-email/implementation-log-step-1.md, ai/tasks/47-invite-by-email/implementation-log-step-3.md, ai/tasks/36-ai-chat/implementation-log-step-10.md]
last_verified: 2026-11-27
verify: grep -q '^EXPO_PUBLIC_SUPABASE_URL_LOCAL=http://127.0.0.1:54321$' .env.example && grep -q '^EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://gvosanjceygakbubjfkv.supabase.co$' .env.example && grep -q '^EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD=$' .env.example && ! grep -q 'squnmieznquwjqchhxrc.supabase.co' .env.example && test "$(awk '/^\[/{s=$0} /^project_id = "squnmieznquwjqchhxrc"$/{print s}' supabase/config.toml)" = '[remotes.production]' && test "$(awk '/^\[/{s=$0} /^project_id = "gvosanjceygakbubjfkv"$/{print s}' supabase/config.toml)" = '[remotes.staging]' && grep -qx gvosanjceygakbubjfkv supabase/.temp/project-ref && grep -qE '^\[local_smtp\]' supabase/config.toml && grep -qE '^port = 54324' supabase/config.toml && grep -q 'is already defined and IS NOT overwritten' node_modules/@expo/env/build/index.js && grep -qF "mode !== 'test' && \`.env.local\`, \`.env.\${mode}\`, \`.env\`" node_modules/@expo/env/build/index.js && test "$(awk '/^\[/{s=$0} /^max_frequency = "1s"$/{print s}' supabase/config.toml)" = '[auth.email]'
related: [edge-functions-local-dev-loop, rls-blocks-like-index-conditions, trigram-index-needs-three-characters, cloud-auth-mail-goes-through-resend, phone-is-the-product, maestro-drives-the-native-ui, otp-email-templates-carry-the-code, supabase-target-picked-at-runtime, supabase-config-push-sends-the-whole-root, supabase-client-module-boundary, native-build-toolchain, list-data-scoped-by-rls, select-policy-gates-update-and-delete, supabase-default-grants-defeat-revokes, realtime-is-a-nudge-to-a-per-user-inbox, deletion-is-a-tombstone, supabase-load-ceilings, agent-shell-has-a-bare-path, invite-opt-out-link-is-signed]
---

| | where | what reaches it |
|---|---|---|
| **local** | Docker on this machine, `npx supabase start` | the browser (`npm run web`), the iOS simulator, and the Android emulator (`npm run ios`/`npm run android`) |
| **staging** | `gvosanjceygakbubjfkv`, eu-west-1, data kept; the CLI's link | a physical device on the dev build (`npm start`, `.env`'s cloud pair); TestFlight builds (EAS `preview`) |
| **production** | `squnmieznquwjqchhxrc` (`shopping-list-prod`, eu-west-1) | store builds only, through EAS `production` — its pair never goes in a dev `.env` |

`cloud` is whichever project the environment names; the branch is made at runtime —
[supabase-target-picked-at-runtime](supabase-target-picked-at-runtime.md) has the rule and the override.

**Every migration, Edge Function and auth-config change is deployed twice, staging first** (README,
"Three databases"). The link (`supabase/.temp/project-ref`) stays on staging, so a bare command
reaches staging; production is always `--project-ref squnmieznquwjqchhxrc`. **Never `supabase link`
to production** — every bare command after it would reach production.

| local service | address |
|---|---|
| API / GoTrue | http://127.0.0.1:54321 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Mailpit (all outbound mail; emptied by every `stop`) | http://127.0.0.1:54324 |

Start Docker Desktop, then `npx supabase start` — always `npx`: the CLI is a devDependency.
**If `docker ps` answers 500, Docker Desktop came up half-started** (backend alive, VM unreachable):
`docker desktop stop`, then `open -a Docker`. `osascript -e 'quit app "Docker"'` only reopens the tray.

**Why local is still the verification path:** the code is machine-readable in Mailpit, so Playwright
and Maestro drive OTP end to end; on cloud a human relays it. **Cloud mail is real mail, through Resend to any address** —
[cloud-auth-mail-goes-through-resend](cloud-auth-mail-goes-through-resend.md). **`[auth.email]`'s
`max_frequency = "1s"` answers 429** to an `/otp` for the same address within a second of the last
one — a script sending several must pause between them.

**Each cloud schema lags whenever a step adds a migration, and reads back from the CLI:**
`npx supabase migration list` and `db dump [-s <schema>]`, with `--linked` (staging) or
`--project-ref` (`db dump` shows objects the role does not own, e.g. a `realtime.messages` policy
under `-s realtime`). Ask rather than assume. `pg_cron` is confirmed only on this Docker stack, so the purge schedule is its own migration ([deletion-is-a-tombstone](deletion-is-a-tombstone.md)); **an
unapplied migration wedges every later `db push`** (it retries from the earliest unapplied file) —
`npx supabase migration repair --status applied <timestamp>` is the way out.
**Staging has the chat's schema since 2026-11-25; production does not**: `20261027000000_ai_usage`,
`20261027000001_purge_ai_usage_schedule` (cron `purge-ai-usage` 45 3) and `20261109000000_name_length`.
Staging's `TimeZone` is UTC, so `ai_usage.day` is a UTC day there. **`db push` refuses a pending file
dated before the remote's newest applied one** (`LegacyDbPushMissingRemoteError`) — task 47's
`20261122…` reached staging first — and `--include-all` applies exactly the pending files in order;
production will hit the same refusal. `db push`, `migration list --linked` and `db query --linked`
ask for no database password.
Cloud *auth config* has no read-back at all, and config is a separate push with different rules —
[supabase-config-push-sends-the-whole-root](supabase-config-push-sends-the-whole-root.md).

**Env vars.** Copy [.env.example](../../../.env.example) to `.env` (gitignored). There are two
symmetric pairs, `_LOCAL` and `_CLOUD`, and neither is a default. The local values are the stack's
own defaults — that anon key derives from the JWT secret in `supabase/config.toml`, which is why it
is safe to commit. **The cloud pair is staging's, its key deliberately blank in the committed
example** (`verify:` asserts both); fill it in from
`npx supabase projects api-keys --project-ref gvosanjceygakbubjfkv`, taking the publishable
`sb_publishable_…` key, not the legacy anon JWT. It is built to ship in a client bundle — RLS is
the boundary ([list-data-scoped-by-rls](list-data-scoped-by-rls.md)) — but `sb_secret_…` must never
enter `src/` or `.env.example`. `.env` also holds the un-prefixed Sign in with Apple key, which no
bundle sees: `npx supabase start` hands it to the Edge Functions
([edge-functions-local-dev-loop](edge-functions-local-dev-loop.md)).

- Metro substitutes `process.env.EXPO_PUBLIC_*` by **literal text match**, so a computed
  `process.env[name]` arrives `undefined` and every variable is spelled out in full. To prove what a
  bundle received, fetch it and grep rather than trusting the shell —
  `curl -s 'http://localhost:8081/index.bundle?platform=ios&dev=true' | grep -o '"EXPO_PUBLIC_SUPABASE_TARGET": { enumerable: true, value: "[a-z]*"'`
  (`platform=web` for the browser).
- **Restart** the dev server after editing `.env` (sometimes `--clear`): values are inlined at build.
- **Which wins, measured on SDK 57: shell > `.env.local` > `.env`** (`@expo/env` never overwrites a set key).

**A new migration: `npx supabase migration up --local`** applies only what is pending and keeps
every row — **but refuses with `LegacyMigrationMissingLocalError`** while the local database holds
the AI-chat branches' `20261027000000`, `20261027000001` and `20261109000000`, which `main` lacks.
Then run the file through psql in one transaction and insert its `supabase_migrations.schema_migrations`
row (`version`, `name`, `statements = '{}'`); leave the chat rows, so those branches still migrate,
and never `migration repair` them. **An edited `supabase/config.toml` or a rewritten
email: `npx supabase stop && npx supabase start`** — auth rereads neither while up. Every database
row stays, **but Mailpit empties**: its store is in its container's `/tmp` (`/api/v1/info`).
`otp-code.html` and both `subject` lines are **generated** by `scripts/build-email.mjs` from the
email catalog (`supabase/templates/locales`) — never edit them by hand. The file is bind-mounted into
kong singly and fetched by GoTrue over HTTP; a save that replaces it leaves the mount on the old copy
until another `stop && start`, so check what is served:
`docker exec supabase_kong_shopping-list cat /home/kong/templates/email/magic_link.html`.
**Only an edited migration needs `db reset`**, since `start` applies nothing to running containers,
and it **wipes every row**, `auth` included — an open tab's next refresh 400s; sign in again:

```bash
npx supabase stop && npx supabase start && npx supabase db reset
```

**On 2026-11-23 the local stack held 44 users; the 1,000,000 load-test users are gone** — but
`supabase/scripts/seed-1m-users.sql` (emails `%@loadtest.invalid`) brings them back, so count first.
With them, `search_users_by_name` takes ~3.5 s cold and once hit the 8 s `statement_timeout` (500,
`57014`), and their names sort ahead of seeded ones ("Jor" → `Aaliyah Jordan 107351`…); the
script's cleanup line or a `db reset` removes them. With them, **look an account up by
`public.users`' `lower(email)`, never `auth.users.email`** (a seq scan), and never delete with
`or … in (select … from auth.users where email like …)` — it runs for minutes; join with
`delete … using auth.users` instead.

**Other local data, as of 2026-10-03 — check first.** **Screenshots use `maya3@example.com`** (the
mockups' set; `maya@`'s lists are load-test `Seed list 43xx`). Paging: `t23lists` has 403 lists,
`Seed list 5` 1,000 extra items, `Seed list 6` 2,100, past the 2,000-row cap.

**To simulate being offline, route `**/127.0.0.1:54321/**` to `route.abort()` — not `setOffline`**,
which blocks the Metro bundle too ([writes-retry-from-an-outbox](writes-retry-from-an-outbox.md)).
**To test row-level security without a browser, switch role inside a psql transaction.**
`set local role authenticated; set local request.jwt.claims = '{"sub":"<user-uuid>","role":"authenticated"}';`
makes `auth.uid()` that person, so a whole role matrix can be scripted against real policies. Mint
accounts with the service-role key, past `email_sent = 2/h`: `POST /auth/v1/admin/users`, then
`/auth/v1/admin/generate_link` type `magiclink`, then `POST /auth/v1/verify` with its `email_otp`. Assert the **row count** — RLS
refuses an UPDATE/DELETE by matching zero rows ([select-policy-gates-update-and-delete](select-policy-gates-update-and-delete.md))
— and read `pg_proc.proacl`/`information_schema.column_privileges`, never trust a `revoke` ([supabase-default-grants-defeat-revokes](supabase-default-grants-defeat-revokes.md)).

**A definer function's inner plans: `auto_explain`, preloaded locally** (`load` is refused). Set its
`log_nested_statements`, `log_analyze`, `log_buffers` `on` and `log_level` `notice` in psql; call it.
Run every `set local auto_explain.*` **before** `set local role authenticated`, or it is refused
("permission denied to set parameter").

**Cold-cache timings and big seeds** (task 49's bench, [rls-blocks-like-index-conditions](rls-blocks-like-index-conditions.md)).
`postgres` is no superuser here; `supabase_admin` is (`postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres`).
`pg_buffercache_evict(bufferid)` (PG 17, `pg_buffercache` 1.5, not installed by default) needs it and
empties shared buffers without a restart; the Docker VM's page cache drops with `docker run --rm
--privileged --entrypoint sh <db image> -c 'sync; echo 3 > /proc/sys/vm/drop_caches'`. The VM has 2.4 GB
RAM; `shared_buffers` and `effective_cache_size` are 128 MB. A seed under `session_replication_role =
replica` also skips FK cascades, so its cleanup deletes dependents by hand (`keep_last_owner` refuses
each list's only owner otherwise).

**Verify flows that touch Supabase in the browser**, with `/opt/homebrew/bin/psql` on 54322 (or
`docker exec -i supabase_db_shopping-list psql -U postgres`; [agent-shell-has-a-bare-path](agent-shell-has-a-bare-path.md)) as the check on what landed; looks are signed off on the simulator ([phone-is-the-product](phone-is-the-product.md)). No
device has signed in against production ([otp-email-templates-carry-the-code](otp-email-templates-carry-the-code.md)).
