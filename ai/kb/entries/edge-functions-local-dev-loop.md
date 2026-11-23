---
id: edge-functions-local-dev-loop
title: Edge Functions, local and cloud — locally a new function needs a full `supabase start`, a code edit an edge-runtime restart, `[edge_runtime.secrets]` holds only `env()` values right on cloud too, because `secrets set` uploads that table, and Kong answers CORS itself; on cloud nothing runs until `functions deploy` to each project, staging first, secrets come from the owner's `secrets set`, and `verify_jwt` lets a publishable-key-only call through, so `callerOf` is the real auth check
type: environment
status: current
tags: [supabase, edge-functions, deno, local, cloud, cors, secrets, deploy, mailpit]
sources: [ai/tasks/26-apple-sign-in/implementation-log-step-3.md, ai/tasks/26-apple-sign-in/implementation-log-step-4.md, 9421c3c, 42cd547, ops-2026-10-20, ai/tasks/35-testflight-staging/implementation-log-step-1.md, ai/tasks/47-invite-by-email/implementation-log-step-3.md, ai/tasks/47-invite-by-email/implementation-log-step-5.md]
last_verified: 2026-11-23
verify: grep -q '^\[edge_runtime.secrets\]' supabase/config.toml && grep -q '^APPLE_SIGN_IN_KEY_ID = "env(APPLE_SIGN_IN_KEY_ID)"' supabase/config.toml && grep -q '^APPLE_SIGN_IN_PRIVATE_KEY = "env(APPLE_SIGN_IN_PRIVATE_KEY)"' supabase/config.toml && test "$(awk '/^\[edge_runtime.secrets\]/{f=1;next} /^\[/{f=0} f && /^[A-Z_]+ = /' supabase/config.toml | grep -vc '= "env(')" = 0 && grep -q "^const LOCAL_SUPABASE_URL = 'http://kong:8000';$" supabase/functions/_shared/inviteSettings.ts && ! grep -q 'Deno.env' supabase/functions/invite-by-email/index.ts supabase/functions/invite-email-opt-out/index.ts && ! grep -qE '^(APPLE_SIGN_IN_[A-Z_]*|RESEND_INVITE_API_KEY|INVITE_OPT_OUT_SECRET)=' .env.example && grep -q corsHeaders supabase/functions/delete-account/index.ts && grep -q corsHeaders supabase/functions/invite-by-email/index.ts && ! grep -q corsHeaders supabase/functions/store-apple-token/index.ts supabase/functions/reset-apple-sign-in/index.ts supabase/functions/invite-email-opt-out/index.ts && test -z "$(find supabase/functions -name 'deno.json*' -o -name package.json)" && grep -A1 '^\[functions.reset-apple-sign-in\]' supabase/config.toml | grep -q '^verify_jwt = false' && grep -A1 '^\[functions.invite-email-opt-out\]' supabase/config.toml | grep -q '^verify_jwt = false' && test "$(grep -c '^\[functions\.' supabase/config.toml)" = 2 && grep -q 'auth.getUser(' supabase/functions/_shared/supabase.ts && grep -q 'await callerOf(request)' supabase/functions/delete-account/index.ts && grep -q 'await callerOf(request)' supabase/functions/store-apple-token/index.ts && grep -q 'await callerOf(request)' supabase/functions/invite-by-email/index.ts && grep -q '^npx supabase functions deploy --project-ref squnmieznquwjqchhxrc$' README.md
related: [apple-refresh-token-revoked-before-account-deletion, supabase-local-stack, supabase-target-picked-at-runtime, supabase-config-push-sends-the-whole-root, invite-by-email-hides-its-send-decision]
indexed: false
---

Five functions live in `supabase/functions/` — `delete-account`, `store-apple-token`,
`reset-apple-sign-in`, `invite-by-email`, `invite-email-opt-out` — and run in the local stack's
edge-runtime container (CLI 2.116.0, Deno 2). What costs a cycle:

- **A new function needs a full stack restart.** The router builds its function list from
  `SUPABASE_INTERNAL_FUNCTIONS_CONFIG` at `supabase start`; an unknown name gets **404**. A code
  edit to an existing function needs only `docker restart supabase_edge_runtime_shopping-list`. A
  `supabase start` straight after `stop` once came back with no containers; a second `start` worked.
- **`[edge_runtime.secrets]` feeds the local runtime — and `secrets set` uploads it to cloud.**
  CLI 2.116.0 resolves it in [supabase/config.toml](../../../supabase/config.toml) at
  `supabase start` — an `env()` value from `.env` (or the shell, which wins) — and puts it in the
  container's environment, so a changed secret also needs a restart. It holds only
  `APPLE_SIGN_IN_KEY_ID` and `APPLE_SIGN_IN_PRIVATE_KEY` (the `.p8` in base64 on one line); unset,
  the Apple functions answer `apple_not_configured` once they reach Apple. **Never put a local-only
  value there** — see *On cloud*. The invitation email's local values (Mailpit, the opt-out link's
  base and secret) live in [_shared/inviteSettings.ts](../../../supabase/functions/_shared/inviteSettings.ts),
  chosen when `SUPABASE_URL` is `http://kong:8000`. [.env.example](../../../.env.example) says where
  every secret comes from and has no `KEY=` line for any of them on purpose.
- **`SUPABASE_SERVICE_ROLE_KEY` is injected** by the local edge runtime, as a legacy JWT. Cloud
  injects it too (it shows in `secrets list`); its format there is not checked.
- **Inside the runtime `SUPABASE_URL` is `http://kong:8000`**, which a browser cannot open — hence
  `inviteSettings`' local link base `http://127.0.0.1:54321`; cloud's link uses `SUPABASE_URL`.
- **Local email from a function goes to Mailpit's HTTP API**, `POST /api/v1/send` (Mailpit v1.30.2),
  at `http://supabase_inbucket_shopping-list:8025` on the stack's Docker network (the host's 54324).
- **`EdgeRuntime.waitUntil` works** locally and on staging: the work runs after the answer has gone.
- **Local CORS proves nothing.** Locally, Kong answers the preflight itself and adds the headers, so
  a web call worked with or without the function's own; through Kong a `POST` with `Origin` returns
  exactly one `Access-Control-Allow-Origin`. To test the function's own headers, bypass Kong: Node
  `fetch` from inside `supabase_studio_shopping-list` to
  `http://supabase_edge_runtime_shopping-list:8081/<name>`. Direct to the runtime with no
  `Authorization`, the runtime's own gate answers `401 UNAUTHORIZED_NO_AUTH_HEADER`, so send one.
  The functions a browser calls set CORS headers — `delete-account` and `invite-by-email`, whose
  headers staging proved by answering `http://localhost:8081`; the others do not
  (`invite-email-opt-out` answers a navigation, not a fetch).
- **`deno` is not on PATH**, so functions are verified by request and on the device, not by
  `deno check`. `npm:@supabase/supabase-js@2.112.4` imports load with no `package.json` or
  `deno.json`. (A `_shared` module with no Deno and no imports, like the generated
  `inviteEmail.generated.ts`, can still be loaded by Jest.)
- **"wall clock duration warning … early termination"** lines in the runtime log are idle workers
  being reaped, not failures.

## On cloud

There are two cloud projects, and every function change is deployed to both, **staging first**
(README): staging `gvosanjceygakbubjfkv` (the linked project, so a bare `functions deploy` reaches
it) and production `squnmieznquwjqchhxrc` (always named with `--project-ref`; never `supabase link`
to it). The three Apple functions are on both; no real Apple code exchange or revoke has run on
either. Whether production's Apple secrets are set is not recorded here — probe it as below. The
two invitation functions are on **staging only** (2026-11-23); they must reach production before
a store build whose Sharing calls `invite-by-email`, which is a 404 until then.

- **The local stack serves `supabase/functions/` with no deploy step**, so a function that works
  locally can be absent from cloud — that once looked done when it was not. Deploy is
  `npx supabase functions deploy` (staging), then the same with
  `--project-ref squnmieznquwjqchhxrc` (all functions each time).
- **`verify_jwt` comes from each function's `[functions.<name>]` block** in `config.toml`. Two have
  one, both `false`: `reset-apple-sign-in` (its caller's sign-in just failed) and
  `invite-email-opt-out` (the first function reached from an email: the recipient has no account,
  and the link's signature is the check). The rest stay `true` — on production too, checked for the
  Apple ones.
- **`secrets set` uploads the whole `[edge_runtime.secrets]` table too**, resolved from `.env`,
  and the `NAME=value` pairs it is given win (seen on staging 2026-11-23: six secrets with one
  `updated_at`, the local literals' digests among them; inferred, not read in the source, and
  `--help` is silent). `config push` and `functions deploy` do not send it (CLI 2.116.0 source).
  So every value in that table must be right on cloud too, and any `secrets set` also re-uploads
  the Apple pair from `.env` — compare `secrets list` digests before and after on production. Cloud
  needs `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET` (different on each project); on cloud
  `inviteSettings` reads nothing else. Staging still holds inert `MAILPIT_URL` and
  `INVITE_LINK_BASE` from that upload until the owner unsets them. Changing `INVITE_OPT_OUT_SECRET`
  breaks every opt-out link already sent.
- **Hosted `verify_jwt = true` does not reject a call carrying only the publishable key** — no
  `Authorization` header, and the gateway still runs the function. Only a call with no key at all
  gets the gateway's 401 `UNAUTHORIZED_NO_AUTH_HEADER`. The functions' own `callerOf`
  ([supabase/functions/_shared/supabase.ts](../../../supabase/functions/_shared/supabase.ts),
  `auth.getUser`) is what authenticates: never drop it trusting the gateway. A 401
  `no_authorization` "requires a valid Bearer token" is GoTrue's, passed through by `callerOf` —
  production answers a publishable-key-only call exactly so.
  `store-apple-token` reads its body first, so an empty body is 400 `invalid_request` before any auth.
- **Agents do not set cloud secrets.** The Claude Code auto-mode classifier denied
  `supabase secrets set`; the owner sets them by hand (the private key as `.env`'s one-line base64).
  `functions deploy`, `functions list`, `secrets list`, `migration list --linked` and
  `projects list` were allowed.
- **`secrets list` prints nothing at all until a function is deployed** — not even the built-ins.
  An empty list is not proof the secrets are missing.
- **A secret's `secrets list` digest is the SHA-256 hex of its value**, so compare against `.env`
  without printing it: `grep '^NAME=' .env | cut -d= -f2- | tr -d '\n' | shasum -a 256`.

**Read-only probes of cloud** — never `config push`, which is no probe
([supabase-config-push-sends-the-whole-root](supabase-config-push-sends-the-whole-root.md)):

- providers on: `GET /auth/v1/settings` with the publishable key as `apikey`;
- a function deployed: `POST /functions/v1/<name>` with only the publishable key — 404
  `NOT_FOUND` means absent;
- Apple secrets loaded: `POST reset-apple-sign-in` (`verify_jwt` off) with
  `{"authorizationCode":"<fake>"}` — 500 `apple_not_configured` means unset, 400
  `apple_code_rejected` means the key parsed and Apple answered 4xx. A fake code revokes nothing,
  and does **not** prove the key is the right one
  ([apple-refresh-token-revoked-before-account-deletion](apple-refresh-token-revoked-before-account-deletion.md)).

The `verify:` asserts the Apple secrets resolve through `env()` and nothing else in
`[edge_runtime.secrets]` is a literal, `inviteSettings`' local test and the invitation functions
reading no environment themselves, no
`KEY=` line for any function secret in `.env.example`, CORS on `delete-account` and
`invite-by-email` only, no `deno.json`/`package.json` under `supabase/functions`, exactly two
`[functions.*]` blocks, both `verify_jwt = false`, README's production deploy line, and `callerOf`
checking through `auth.getUser` in the three authenticated functions.
