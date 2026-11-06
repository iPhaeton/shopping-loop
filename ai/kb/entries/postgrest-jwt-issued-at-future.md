---
id: postgrest-jwt-issued-at-future
title: Cloud PostgREST v14.5 now and then refuses a fresh token with 401 PGRST303 "JWT issued at future" — the app treats it as an expired token and retries
type: gotcha
status: current
tags: [supabase, postgrest, auth, jwt, cloud, errors]
sources: [ai/tasks/34-load-test/implementation-log-step-1.md, ai/tasks/34-load-test/results-cloud-2026-10-22.md, scripts/load-test.mjs, src/lib/listsApi/index.ts]
last_verified: 2026-11-06
verify: grep -qx 'v14.5' supabase/.temp/rest-version && grep -qF "if (status === 401) return 'retryable';" src/lib/listsApi/index.ts
related: [supabase-load-ceilings, writes-retry-from-an-outbox, postgrest-reads-retry-on-network-errors]
indexed: false
---

**The cloud project's PostgREST (v14.5, `supabase/.temp/rest-version`) sporadically answers a call
made with a token GoTrue has just issued with 401, code `PGRST303`, "JWT issued at future".** It
stopped a cloud load-test setup once (task 34); two targeted probes did not reproduce it, and a
full later run saw it 0 times. Upstream it is PostgREST #5172/#5196, fixed by #5208 and the v14
backport #5233 in September 2026 (the `auto-update` time cache was removed) — v14.5 predates the
fix. PostgREST refuses before any SQL runs, so a retry is always safe.

**What it means for the app (inferred from the code, never observed):** `verdictFor` in
`src/lib/listsApi/index.ts` maps every 401 to `retryable`, assuming an expired JWT, and nothing tells this
401 apart. So a queued write resends on the outbox's next attempt
([writes-retry-from-an-outbox](writes-retry-from-an-outbox.md)) and a read fails its hydration
until the next one. A sporadic cloud 401 right after a sign-in or refresh is this, not a session or
RLS problem.

`scripts/load-test.mjs` retries it in setup only (up to 3 times, 1 s apart); its stages count it as
a failed call, as the app would.

Retire this entry once the project's PostgREST is on a release with the fix — the `verify:` fails
when `rest-version` moves off v14.5 (refresh it with any linked CLI command).
