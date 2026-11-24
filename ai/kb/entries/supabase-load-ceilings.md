---
id: supabase-load-ceilings
title: Under load, the local stack enforces no IP rate limit and fails past ~200 clients at Kong, while staging (cloud Free) carries 1,000 clients but its Realtime admits ~200 and its nudges lag from ~96 writes/s
type: environment
status: current
tags: [supabase, load-test, rate-limits, realtime, kong, cloud, environment]
sources: [ai/tasks/34-load-test/implementation-log-step-1.md, ai/tasks/34-load-test/results-local-2026-10-22.md, ai/tasks/34-load-test/results-cloud-2026-10-22.md, scripts/load-test.mjs, ai/tasks/35-testflight-staging/implementation-log-step-1.md]
last_verified: 2026-11-05
verify: grep -q '^token_refresh = 150$' supabase/config.toml && grep -q '^sign_in_sign_ups = 30$' supabase/config.toml && grep -qF "if (target === 'CLOUD' && !args.staging)" scripts/load-test.mjs && ! grep -q 'args.production' scripts/load-test.mjs
related: [supabase-local-stack, realtime-is-a-nudge-to-a-per-user-inbox, postgrest-jwt-issued-at-future]
indexed: false
---

Measured by `scripts/load-test.mjs` on 2026-10-22, 1,000 simulated phones from one Mac and one IP.
These numbers are what to expect before planning a test, or capacity, on either environment.

**Cloud means staging (`gvosanjceygakbubjfkv`), and production is never load-tested.** The cloud run
below was on the project that became staging in task 35; `--target cloud` refuses to start without
`--staging`. Production (`squnmieznquwjqchhxrc`) has no measurements of its own.

**A cloud run past 200 phones can still restrict production, because the quota is the
organization's.** Task 35's spec put both projects in one Free organization, and Supabase adds each
project's peak Realtime connections into one figure against Free's 200. The script's defaults open
1,000 phones; the 2026-10-22 run peaked at 221 live channels. On 2026-11-05 the dashboard showed a
grace period for "Realtime Connection Count Exceeded", ending 2026-11-24. That run is the likely
cause, inferred: the Usage page was not read. Per Supabase's billing FAQ, once a grace period is over
a second overrun gets none, and the restriction — up to a 402 on every API request — generally covers
every project in the organization, until the next billing cycle or an upgrade to Pro. The warning
clears only after several billing cycles under the limits. Until then, keep a cloud run well under
200 with `--users` and `--stages`, or upgrade first.

**Local GoTrue enforces none of `[auth.rate_limit]`.** `supabase/config.toml`'s `token_refresh =
150` and `sign_in_sign_ups = 30` read like they apply, but GoTrue's IP limiter
(`performRateLimiting`) keys on `Sb-Forwarded-For` or a configured rate-limit header, and the local
stack sets neither — so nothing is limited. A rate-limit behaviour can only be tested on cloud. The
per-address `[auth.email] max_frequency` is a different check and *does* answer 429 locally
([supabase-local-stack](supabase-local-stack.md)).

**The local stack stops standing in for a cloud project past ~200 concurrent clients, and the limit is
Kong, not the database.** Kong 2.8.1 runs one worker with 512 `worker_connections`; from ~300 open
phones, calls fail with `fetch failed` while db, rest and realtime sit idle. The local Realtime
tenant also caps at 200. Use local for dry runs of up to ~100–200 phones; size claims need cloud.

**Staging (Free plan), the same 1,000 clients from one IP:** 1 failed call in 105,580 — no gateway
ceiling. Realtime is the weak part:

- it admits about 200 clients (peak live channels 221 of 1,000 open — the cap is loose);
- at ~96 writes/s only 29% of expected nudges arrived within 10 s (p50 3.8 s). The inferred cause,
  not measured, is Free's 100 messages/s against ~340 broadcasts/s, because `notify_list_members`
  fans every write out to each member's inbox
  ([realtime-is-a-nudge-to-a-per-user-inbox](realtime-is-a-nudge-to-a-per-user-inbox.md)).

**Cloud's auth rate limits are per-project dashboard settings** (Authentication → Rate Limits;
Supabase's defaults 150 token refreshes and 30 sign-ups/sign-ins per 5 min per IP). A load run raises staging's "token
refreshes" first — the script's header says by how much — and the owner sets both back afterwards;
check the dashboard rather than assuming which values are live.

Cloud also showed a sporadic 401 that is not load-related:
[postgrest-jwt-issued-at-future](postgrest-jwt-issued-at-future.md).
