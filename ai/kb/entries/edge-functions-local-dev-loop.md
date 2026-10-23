---
id: edge-functions-local-dev-loop
title: Edge Functions, local and cloud — locally a new function needs a full `supabase start`, a code edit an edge-runtime restart, secrets come from `.env`, and Kong answers CORS itself; on cloud nothing runs until `functions deploy` to each project, staging first, the owner sets the secrets, and `verify_jwt` lets a publishable-key-only call through, so `callerOf` is the real auth check
type: environment
status: current
tags: [supabase, edge-functions, deno, local, cloud, cors, secrets, deploy]
sources: [ai/tasks/26-apple-sign-in/implementation-log-step-3.md, ai/tasks/26-apple-sign-in/implementation-log-step-4.md, 9421c3c, 42cd547, ops-2026-10-20, ai/tasks/35-testflight-staging/implementation-log-step-1.md]
last_verified: 2026-10-23
verify: grep -q '^\[edge_runtime.secrets\]' supabase/config.toml && grep -q '^APPLE_SIGN_IN_KEY_ID = "env(APPLE_SIGN_IN_KEY_ID)"' supabase/config.toml && grep -q '^APPLE_SIGN_IN_PRIVATE_KEY = "env(APPLE_SIGN_IN_PRIVATE_KEY)"' supabase/config.toml && ! grep -qE '^APPLE_SIGN_IN_[A-Z_]*=' .env.example && grep -q corsHeaders supabase/functions/delete-account/index.ts && ! grep -q corsHeaders supabase/functions/store-apple-token/index.ts supabase/functions/reset-apple-sign-in/index.ts && test -z "$(find supabase/functions -name 'deno.json*' -o -name package.json)" && grep -A1 '^\[functions.reset-apple-sign-in\]' supabase/config.toml | grep -q '^verify_jwt = false' && test "$(grep -c '^\[functions\.' supabase/config.toml)" = 1 && grep -q 'auth.getUser(' supabase/functions/_shared/supabase.ts && grep -q 'await callerOf(request)' supabase/functions/delete-account/index.ts && grep -q 'await callerOf(request)' supabase/functions/store-apple-token/index.ts && grep -q '^npx supabase functions deploy --project-ref squnmieznquwjqchhxrc$' README.md
related: [apple-refresh-token-revoked-before-account-deletion, supabase-local-stack, supabase-target-picked-at-runtime, supabase-config-push-sends-the-whole-root]
indexed: false
---

The functions live in `supabase/functions/` and run in the local stack's edge-runtime container
(CLI 2.116.0, Deno 2). What costs a cycle:

- **A new function needs a full stack restart.** The router builds its function list from
  `SUPABASE_INTERNAL_FUNCTIONS_CONFIG` at `supabase start`; an unknown name gets **404**. A code
  edit to an existing function needs only `docker restart supabase_edge_runtime_shopping-list`. A
  `supabase start` straight after `stop` once came back with no containers; a second `start` worked.
- **Secrets come from `.env`.** CLI 2.116.0 resolves `[edge_runtime.secrets]` in
  [supabase/config.toml](../../../supabase/config.toml) at `supabase start` from `.env` (or the
  shell, which wins) and puts them in the container's environment — so a changed secret also needs a
  restart. The Apple ones are `APPLE_SIGN_IN_KEY_ID` and `APPLE_SIGN_IN_PRIVATE_KEY` (the `.p8` in
  base64 on one line); [.env.example](../../../.env.example) says where each comes from and has no
  `KEY=` line for them on purpose. Unset, the functions answer `apple_not_configured` once they
  reach Apple.
- **`SUPABASE_SERVICE_ROLE_KEY` is injected** by the local edge runtime, as a legacy JWT. Cloud
  injects it too (it shows in `secrets list`); its format there is not checked.
- **Local CORS proves nothing.** Locally, Kong answers the preflight itself and adds the headers, so
  a web call worked with or without the function's own; through Kong a `POST` with `Origin` returns
  exactly one `Access-Control-Allow-Origin`. To test the function's own headers, bypass Kong: Node
  `fetch` from inside `supabase_studio_shopping-list` to
  `http://supabase_edge_runtime_shopping-list:8081/delete-account`. **Cloud CORS is unverified.**
  Only `delete-account` sets CORS headers — it is the only function a browser calls.
- **`deno` is not on PATH**, so functions are verified by request and on the device, not by
  `deno check` or Jest. `npm:@supabase/supabase-js@2.112.4` imports load with no `package.json` or
  `deno.json`.
- **"wall clock duration warning … early termination"** lines in the runtime log are idle workers
  being reaped, not failures.

## On cloud

There are two cloud projects, and every function change is deployed to both, **staging first**
(README): staging `gvosanjceygakbubjfkv` (the linked project, so a bare `functions deploy` reaches
it) and production `squnmieznquwjqchhxrc` (always named with `--project-ref`; never `supabase link`
to it). All three functions are on staging with both Apple secrets set since 2026-10-20, and the owner
deployed all three to production in task 35 step 1. No real Apple code exchange or revoke has run on
either. Whether production's Apple secrets are set is not recorded here — probe it as below.

- **The local stack serves `supabase/functions/` with no deploy step**, so a function that works
  locally can be absent from cloud — that once looked done when it was not. Deploy is
  `npx supabase functions deploy` (staging), then the same with
  `--project-ref squnmieznquwjqchhxrc` (all functions each time); each one's
  `verify_jwt` comes from its `[functions.<name>]` block in `config.toml` (only
  `reset-apple-sign-in` has one: `false`), so `store-apple-token` and `delete-account` stay `true` — on production too, checked.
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
- **`secrets list` prints nothing at all until a function is deployed** — not even the built-ins
  (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWKS`, …). An empty list is not proof the
  secrets are missing.
- **A secret's `secrets list` digest is the SHA-256 hex of its value**, so compare against `.env`
  without printing it: `grep '^NAME=' .env | cut -d= -f2- | tr -d '\n' | shasum -a 256`.

**Read-only probes of cloud** — never `config push`, which is no probe
([supabase-config-push-sends-the-whole-root](supabase-config-push-sends-the-whole-root.md)):

- providers on: `GET /auth/v1/settings` with the publishable key as `apikey`;
- a function deployed: `POST /functions/v1/<name>` with only the publishable key — 404
  `NOT_FOUND` means absent;
- Apple secrets loaded: `POST reset-apple-sign-in` (`verify_jwt` off) with
  `{"authorizationCode":"<fake>"}` — 500 `apple_not_configured` means unset, 400
  `apple_code_rejected` means the key parsed, a client secret was signed and Apple answered 4xx. A
  fake code revokes nothing. It does **not** prove the key is the right one: Apple answers a made-up
  code with `invalid_grant` even for a throwaway key
  ([apple-refresh-token-revoked-before-account-deletion](apple-refresh-token-revoked-before-account-deletion.md)).

The `verify:` asserts the two secrets still resolve through `[edge_runtime.secrets]`, no `KEY=`
line for them in `.env.example`, CORS on `delete-account` only, no `deno.json`/`package.json`
under `supabase/functions`, `reset-apple-sign-in` the only `[functions.*]` block and its
`verify_jwt = false`, README's production deploy line, and `callerOf` checking through `auth.getUser` in both authenticated functions.
