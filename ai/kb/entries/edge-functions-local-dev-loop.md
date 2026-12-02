---
id: edge-functions-local-dev-loop
title: Edge Functions, local and cloud — locally a new function needs a full `supabase start`, a code edit an edge-runtime restart, `[edge_runtime.secrets]` holds only `env()` values (from `.env` or the shell) right on cloud too, because `secrets set` uploads that table, and Kong answers CORS itself; on cloud nothing runs until `functions deploy` to each project, staging first, secrets come from the owner's `secrets set`, and `verify_jwt` lets a publishable-key-only call through, so `callerOf` is the real auth check
type: environment
status: current
tags: [supabase, edge-functions, deno, local, cloud, cors, secrets, deploy, mailpit]
sources: [ai/tasks/26-apple-sign-in/implementation-log-step-3.md, ai/tasks/26-apple-sign-in/implementation-log-step-4.md, 9421c3c, 42cd547, ops-2026-10-20, ai/tasks/35-testflight-staging/implementation-log-step-1.md, ai/tasks/36-ai-chat/description-step-1.md, supabase/functions/chat/adapters/types.ts, ai/tasks/36-ai-chat/implementation-log-step-1.md, ai/tasks/36-ai-chat/implementation-log-step-4.md, ai/tasks/37-coding-rules/implementation-log-step-9.md, ai/tasks/47-invite-by-email/implementation-log-step-3.md, ai/tasks/47-invite-by-email/implementation-log-step-5.md, ai/tasks/36-ai-chat/implementation-log-step-10.md]
last_verified: 2026-12-02
verify: grep -q '^\[edge_runtime.secrets\]' supabase/config.toml && grep -q '^APPLE_SIGN_IN_KEY_ID = "env(APPLE_SIGN_IN_KEY_ID)"' supabase/config.toml && grep -q '^APPLE_SIGN_IN_PRIVATE_KEY = "env(APPLE_SIGN_IN_PRIVATE_KEY)"' supabase/config.toml && test "$(awk '/^\[edge_runtime.secrets\]/{f=1;next} /^\[/{f=0} f && /^[A-Z_]+ = /' supabase/config.toml | grep -vc '= "env(')" = 0 && grep -q "^export const LOCAL_SUPABASE_URL = 'http://kong:8000';$" supabase/functions/_shared/inviteSettings/constants.ts && ! grep -q 'Deno.env' supabase/functions/invite-by-email/index.ts supabase/functions/invite-email-opt-out/index.ts && ! grep -qE '^(APPLE_SIGN_IN_[A-Z_]*|RESEND_INVITE_API_KEY|INVITE_OPT_OUT_SECRET)=' .env.example && grep -q corsHeaders supabase/functions/delete-account/index.ts && grep -q corsHeaders supabase/functions/chat/index.ts && grep -q corsHeaders supabase/functions/invite-by-email/index.ts && grep -q '^CHAT_PROVIDER = "env(CHAT_PROVIDER)"' supabase/config.toml && grep -q "LOCAL_SUPABASE_URL = 'http://kong:8000'" supabase/functions/chat/adapters/constants.ts && ! grep -q corsHeaders supabase/functions/store-apple-token/index.ts supabase/functions/reset-apple-sign-in/index.ts supabase/functions/invite-email-opt-out/index.ts && test -z "$(find supabase/functions -name 'deno.json*' -o -name package.json)" && grep -A1 '^\[functions.reset-apple-sign-in\]' supabase/config.toml | grep -q '^verify_jwt = false' && grep -A1 '^\[functions.invite-email-opt-out\]' supabase/config.toml | grep -q '^verify_jwt = false' && test "$(grep -c '^\[functions\.' supabase/config.toml)" = 2 && grep -q 'auth.getUser(' supabase/functions/_shared/supabase.ts && grep -q 'await callerOf(request)' supabase/functions/delete-account/index.ts && grep -q 'await callerOf(request)' supabase/functions/store-apple-token/index.ts && grep -q 'await callerOf(request)' supabase/functions/invite-by-email/index.ts && grep -q '^npx supabase functions deploy --project-ref squnmieznquwjqchhxrc$' README.md
related: [chat-verbose-log-is-local-only, chat-eval-is-the-owners-paid-run, chat-open-models-run-on-scaleway-only, chat-runs-as-the-caller-conversation-on-the-device, apple-refresh-token-revoked-before-account-deletion, supabase-local-stack, supabase-target-picked-at-runtime, supabase-config-push-sends-the-whole-root, invite-by-email-hides-its-send-decision]
indexed: false
---

Six functions live in `supabase/functions/` — `delete-account`, `store-apple-token`,
`reset-apple-sign-in`, `chat` (the AI assistant, [the decision](chat-runs-as-the-caller-conversation-on-the-device.md)),
`invite-by-email` and `invite-email-opt-out` — and run in the local stack's edge-runtime container
(CLI 2.116.0, Deno 2). What costs a cycle:

- **A new function needs a full stack restart.** The router builds its function list from
  `SUPABASE_INTERNAL_FUNCTIONS_CONFIG` at `supabase start`; an unknown name gets **404**. A code
  edit to an existing function needs only `docker restart supabase_edge_runtime_shopping-list`. A
  `supabase start` straight after `stop` once came back with no containers; a second `start` worked.
- **A cold-started Docker can leave a "started" stack with no edge runtime, and chat is then
  down.** Seen once (2026-12-02, CLI 2.116.0): the first `CHAT_PROVIDER=fake npx supabase start` after
  Docker Desktop's cold start failed its status check with `LegacyStatusDbNotReadyError`
  (`supabase_db_shopping-list container is not ready: starting`). `supabase status` then listed
  `supabase_edge_runtime_shopping-list` under "Stopped services" (imgproxy and pooler always are);
  `docker inspect` showed that container still the one created the day before, exited 255. A second
  `start` only reprinted the status; `npx supabase stop && CHAT_PROVIDER=fake npx supabase start`
  brought it up. The cause (a start-up race) is inferred from the error, not proven. Check
  `status` for the edge runtime before a chat run or `scripts/chat-eval.mjs`, which both need it.
- **`[edge_runtime.secrets]` feeds the local runtime — and `secrets set` uploads it to cloud.**
  CLI 2.116.0 resolves it in [supabase/config.toml](../../../supabase/config.toml) at
  `supabase start` — an `env()` value from `.env` (or the shell, which wins) — and puts it in the
  container's environment, so a changed secret also needs a restart. It holds
  `APPLE_SIGN_IN_KEY_ID` and `APPLE_SIGN_IN_PRIVATE_KEY` (the `.p8` in base64 on one line) — unset,
  the Apple functions answer `apple_not_configured` once they reach Apple — and `chat`'s `CHAT_*`,
  below. **Never put a local-only value there** — see *On cloud*. The invitation email's local
  values (Mailpit, the opt-out link's base and secret) live in [_shared/inviteSettings/](../../../supabase/functions/_shared/inviteSettings/index.ts),
  chosen when `SUPABASE_URL` is `http://kong:8000`. [.env.example](../../../.env.example) says where
  every secret comes from and has no `KEY=` line for any of them on purpose.
- **`chat` has more, all `CHAT_*`** (the list is `config.toml`'s, with `.env.example`; one is
  [`CHAT_VERBOSE`](chat-verbose-log-is-local-only.md)), none in `.env`, the key in no repo file. They come from the shell at start: `CHAT_PROVIDER=fake
  CHAT_DAILY_LIMIT_USD=0.02 npx supabase start`; a change needs `stop && start`. **An `env()` secret
  whose variable is unset is absent from the container** (`docker exec
  supabase_edge_runtime_shopping-list printenv CHAT_MODEL` exits non-zero), so the function's
  defaults in `chat/protocol/index.ts` apply. The free scripted `fake` provider runs only when the
  runtime's `SUPABASE_URL` is `http://kong:8000`, the local one (`LOCAL_SUPABASE_URL` in
  `chat/adapters/constants.ts`), so it can never run on cloud.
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
  `http://supabase_edge_runtime_shopping-list:8081/<name>`.
  The functions a browser calls set CORS headers — `delete-account`, `chat` and `invite-by-email`;
  `chat` sets them on every response, the event stream included. On cloud `invite-by-email`'s and
  `chat`'s are proven: staging answered an `OPTIONS` from `http://localhost:8081` with 200 and
  `access-control-allow-origin: *` (2026-11-25 for `chat`). The others do not set them
  (`invite-email-opt-out` answers a navigation, not a fetch). Direct to the runtime with no `Authorization`, the
  runtime's own 401 `UNAUTHORIZED_NO_AUTH_HEADER` answers with no CORS headers and the function never
  runs; through Kong the same call reaches `callerOf` (401 `no_authorization`, with
  `Access-Control-Allow-Origin: *`). With a bearer token the direct call reaches the function. Kong
  streams server-sent events unbuffered.
- **Workers die on summed CPU time** (1 s soft / 2 s hard): [chat-eval-is-the-owners-paid-run](chat-eval-is-the-owners-paid-run.md).
- **`deno` is not on PATH**, so functions are verified by request and on the device, not by
  `deno check`. A function links its whole import graph on its first request,
  so after a restart a wrong path, or a name the code uses that the target does not export, is 503
  `BOOT_ERROR`, even in a file that never runs. A wrong import nothing uses is dropped in the
  transpile and boots: only `tsc` sees that one. A plain account never reaches `delete-account`: the app
  calls the RPC, and a direct call is 400 `apple_not_linked`. To run it for free, give a local throwaway
  account an `apple` row in `auth.identities` before it signs in: with no stored token nothing goes to
  Apple, and the web app's delete answers 204. `chat`'s pure modules (all but `chat/index.ts`,
  `chat/adapters/anthropic.ts` and `openai-compatible.ts`, which import `npm:` or touch `Deno`) use relative `.ts` imports that
  Deno and Jest both resolve, so Jest runs their suites with no config. `npm run typecheck` covers none of `supabase/functions` (tsconfig excludes it, and
  [tsconfig-explicit-types-array](tsconfig-explicit-types-array.md) needs that); check by hand:
  `find supabase/functions/chat -name '*.ts' ! -path '*/chat/index.ts' ! -path '*/adapters/anthropic.ts' ! -path '*/adapters/openai-compatible.ts' | xargs npx tsc
  --ignoreConfig --noEmit --allowImportingTsExtensions --strict --target esnext --moduleResolution
  bundler --module preserve --lib esnext,dom --skipLibCheck --types node,jest`. The npm-bound
  files need a throwaway tsconfig with absolute `paths` (TS 6 rejects `baseUrl`, TS5101) mapping
  `npm:@supabase/supabase-js@2.112.4/cors` to `node_modules/@supabase/supabase-js/dist/cors.d.mts`,
  `…supabase-js@2.112.4` and `npm:@anthropic-ai/sdk@0.133.0` to their `node_modules` folders (and
  `npm:openai@7.45.1`, [see here](chat-open-models-run-on-scaleway-only.md)), plus a
  `deno.d.ts` declaring `Deno.serve` and `Deno.env.get`, `types: []`, `moduleResolution: bundler`.
  The three exclusions go by path because a module with a folder ends in `index.ts` too, so a `-name`
  exclusion would quietly stop checking it. `npm:` imports
  load with no `package.json` or `deno.json`. The generated `_shared/inviteEmail/` is another such
  pure module, with no Deno, so Jest runs its suite, which sits beside it.
- **From Claude Code's sandbox the host ports time out**: 127.0.0.1:54321/54322 (`curl` exit 28,
  `supabase migration up --local` "Connection timed out"), and running outside the sandbox was denied
  by the auto-mode classifier — the owner runs `migration up --local` by hand. What works: `npx
  supabase status/stop/start`, `docker exec supabase_db_shopping-list psql -U postgres …`, and Node 22
  `fetch`/`WebSocket` from inside `supabase_studio_shopping-list` to `http://kong:8000`, Mailpit at
  `http://supabase_inbucket_shopping-list:8025/api/v1/…`, and the edge runtime at `:8081`. A "wall clock duration warning" in the log is an idle worker reaped.
## On cloud

There are two cloud projects, and every function change is deployed to both, **staging first**
(README): staging `gvosanjceygakbubjfkv` (the linked project, so a bare `functions deploy` reaches
it) and production `squnmieznquwjqchhxrc` (always named with `--project-ref`; never `supabase link`
to it). The three Apple functions are on both; no real Apple code exchange or revoke has run on
either. Whether production's Apple secrets are set is not recorded here — probe it as below. The
two invitation functions are on **staging only** (2026-11-23); they must reach production before
a store build whose Sharing calls `invite-by-email`, which is a 404 until then. **`chat` is on
staging only too** (v1, `verify_jwt=true`, deployed 2026-11-25): production gets no `chat` function
and no key until the owner decides after the staging cost report (task 36 D8).

- **The local stack serves `supabase/functions/` with no deploy step**, so a function that works
  locally can be absent from cloud — that once looked done when it was not. Deploy is
  `npx supabase functions deploy` (staging), then the same with
  `--project-ref squnmieznquwjqchhxrc` (all functions each time). **So README's production line
  would now ship `chat` and the two invitation functions, all staging-only: until they are meant
  for production, a production deploy names each function.**
- **`verify_jwt` comes from each function's `[functions.<name>]` block** in `config.toml`. Two have
  one, both `false`: `reset-apple-sign-in` (its caller's sign-in just failed) and
  `invite-email-opt-out` (the first function reached from an email: the recipient has no account,
  and the link's signature is the check). The rest stay `true` — on production too, checked for the
  Apple ones and `chat`.
- **`secrets set` uploads the whole `[edge_runtime.secrets]` table too**, resolved from `.env`,
  and the `NAME=value` pairs it is given win (seen on staging 2026-11-23: six secrets with one
  `updated_at`, the local literals' digests among them). **A line whose variable is unset in `.env`
  and the shell is skipped** (measured 2026-11-25: `secrets set CHAT_ANTHROPIC_API_KEY=…
  CHAT_DAILY_LIMIT_USD=0.25` in a shell with no `CHAT_*` uploaded those two only, and the Apple pair
  again with a new `updated_at`); the remaining risk is a `CHAT_*` variable exported in the shell. `config push` and `functions deploy` do not send it (CLI 2.116.0 source).
  So every value in that table must be right on cloud too, and any `secrets set` also re-uploads
  the Apple pair from `.env` — compare `secrets list` digests before and after on production. Cloud
  needs `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET` (different on each project); on cloud
  `inviteSettings` reads nothing else. Staging's inert `MAILPIT_URL` and
  `INVITE_LINK_BASE` are gone (2026-11-25). Staging's chat secrets are `CHAT_ANTHROPIC_API_KEY` (a
  key from the owner's staging Anthropic workspace, with its own monthly limit) and
  `CHAT_DAILY_LIMIT_USD=0.25`; every other `CHAT_*` is unset, so `chat/protocol/index.ts`'s defaults
  apply (Anthropic, Haiku 5.5 for both models, effort low). Changing `INVITE_OPT_OUT_SECRET`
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

**Probes of staging's `chat`** (2026-11-25): a `POST` with the publishable key only is 401
`no_authorization` (`callerOf`); with no key, the gateway's 401 `UNAUTHORIZED_NO_AUTH_HEADER`; a
signed-in token with no consent is 403 `consent_required` — and since `chat/index.ts` answers
`chat_not_configured` before it checks consent, that also proves the key and settings loaded. **The
hosted gateway streams the event stream unbuffered**: one paid turn arrived as 8 network chunks over
6.5 s. Its first 6.6 s showed nothing, not even headers — a cold start or the gateway holding
headers to the first body byte; one run does not say which.

The `verify:` asserts the Apple secrets resolve through `env()` and nothing else in
`[edge_runtime.secrets]` is a literal, `inviteSettings`' local test and the invitation functions
reading no environment themselves, no `KEY=` line for any function secret in `.env.example`, CORS
on `delete-account`, `chat` and `invite-by-email` only, `chat`'s `CHAT_PROVIDER` and
`LOCAL_SUPABASE_URL`, no `deno.json`/`package.json` under `supabase/functions`, exactly two
`[functions.*]` blocks, both `verify_jwt = false`, README's production deploy line, and `callerOf`
checking through `auth.getUser` in the three authenticated functions.
