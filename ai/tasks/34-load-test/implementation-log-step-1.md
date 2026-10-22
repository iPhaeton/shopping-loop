# Step 1 — implementation log: load test, 1,000 simulated phones

Date: 2026-10-22. Spec: [description-step-1.md](description-step-1.md). Results:
[results-local-2026-10-22.md](results-local-2026-10-22.md) and
[results-cloud-2026-10-22.md](results-cloud-2026-10-22.md), each with its raw `.json` beside it.

User requests after the spec's three, verbatim, in order:

1. "Explain 1. Change the setup to add items before inviting members", then "ok, do that". This
   became D6's items-before-invitations, which is in the spec.
2. "Explain what the script does exactly", "How does sign in happen exactly?" and "Explain this issue
   "All 1,000 "phones" come from one Mac and one IP address"". These were answered in chat; nothing
   changed.
3. "Is it possible to run the test agains the local database?", "Run the test locally", then "Write
   the numbers down". These produced `results-local-2026-10-22.*`.
4. "Run the test on the cloud db". This was cloud attempt 1, which hit a 429.
5. "The limits were updated before the run. You can check here
   https://supabase.com/dashboard/project/gvosanjceygakbubjfkv/auth/rate-limits. Ask me is you need
   to log in."
6. "Run the test against the cloud db". This was attempt 2 (PGRST303), then attempt 3, which
   completed.
7. "Yes", to saving the cloud numbers, writing this log and running the deposit.

## What was built

| file | change |
|---|---|
| `scripts/load-test.mjs` | New in `b3f584c`: `run` and `cleanup`, per the spec. `5bcbc48`: `--sign-in-rate` (default 5/s) paces `setup`'s password sign-ins; the 429 message and the header comment name "token refreshes". After that, uncommitted when this was written: `setupCall` retries a PGRST303 "JWT issued at future" up to 3 times, 1 s apart, and the `[setup] … households` line prints the count; `Math.max(0, …)` on the pacing sleep stops Node's `TimeoutNegativeWarning`. |
| `ai/tasks/34-load-test/results-local-2026-10-22.{md,json}` | `2d37294`. |
| `ai/tasks/34-load-test/results-cloud-2026-10-22.{md,json}` | New. |

No app source, tests, migrations, translations, mockups or site pages changed, and nothing in
`site/free` describes this. The spec's D3 is wrong (below). It is left as written.

## Decisions taken in the doing, and problems hit

1. **D3 is wrong: a password sign-in draws on GoTrue's token limiter, not on "sign-ups and
   sign-ins".**
   - Source, supabase/auth master, `internal/api/apilimiter/apilimiter.go`:
     `o.Token = tollbooth.NewLimiter(gc.RateLimitTokenRefresh/(60*5), …)…SetBurst(30)`. The
     `grant_type=password` path of `/token` runs through it.
   - So the limit is the dashboard's "Rate limit for token refreshes" (default 150/5 min/IP), with a
     fixed burst of 30.
   - "Sign-ups and sign-ins" (`RateLimitOtp`) feeds the Signups, Otp, MagicLink, Recover, Resend and
     User limiters, each with burst 30. Those cover `/signup` and `/otp`, which is the app's own OTP
     sign-in, not this script's.
   - Cloud attempt 1 raised it to 2000, yet got a 429 after the token burst. Token refreshes was 150
     and sign-ins went 10 at a time.
   - Fix:
     - sign-ins are paced, not only bounded, at `--sign-in-rate`;
     - token refreshes must be ≥ 300 × that rate;
     - the user raised it to 3000.
   - D10's "the refresh limit is 150/5 min/IP" is the same setting.
   - Local GoTrue never limits:
     - `performRateLimiting` (`internal/api/middleware.go`) keys on `Sb-Forwarded-For` or on
       `RateLimitHeader`;
     - the local stack sets neither;
     - so `sign_in_sign_ups = 30` in `config.toml` was never enforced in the local runs.
   - Not used: the dashboard's "IP address forwarding" (off). It would give each phone its own
     limiter key, but it changes a production setting and signs in differently from the app.
2. **PostgREST v14.5 sporadically refuses a fresh token: 401 PGRST303 "JWT issued at future".**
   - Cloud attempt 2 stopped at `set_name Loadtest 0006`.
   - Details and the two probes that failed to reproduce it are in `results-cloud` § Earlier cloud
     attempts.
   - Upstream: PostgREST #5172 and #5196, fixed by #5208 and the v14 backport #5233 in September
     2026, which removed the `auto-update` time cache. The project's PostgREST, v14.5
     (`supabase/.temp/rest-version`), predates that fix.
   - `setupCall` retries it in setup only. This is safe because PostgREST refuses before any SQL
     runs, and a retried `add_item` mints a new id.
   - Stages do not retry it. There it would count as a failed call, as it would fail for the app.
     Attempt 3 saw it 0 times.
   - For the app: `verdictFor` (`src/lib/listsApi.ts`) maps every 401 to `retryable` on the
     assumption that it is an expired JWT. So an outbox write would resend 30 s later and a read
     would fail its hydration until the next one.
     - Inferred from the code, not observed.
     - Nothing in the app tells this 401 from an expired token.
3. **The local stack's ceiling past ~200 phones is Kong, not the database.**
   - The local Realtime tenant caps at 200.
   - Kong 2.8.1 runs one worker with 512 `worker_connections`.
   - From 300 open, calls fail with `fetch failed` while db, rest and realtime sit idle. See
     `results-local` finding 3.
   - The cloud has no such ceiling at 1,000 clients from one IP: 1 failed call in 105,580.
4. **Cloud Realtime on Free admits about 200 clients, and its alerts fall behind at about 96 writes/s.**
   - At 1,000 open, peak live channels were 221: the cap is loose.
   - In the busy stage, 29% of expected nudges arrived within 10 s, at p50 3.8 s. The cause is
     inferred as the 100 messages/s limit, against about 340 broadcasts/s, because
     `notify_list_members` fans each write out to every member. It was not measured.
   - See `results-cloud` findings 3–5.
5. **`caffeinate -i` and D11 (the drain) came from the void 250-phone local run.** Both are in the
   spec. Drain on cloud: 2 s.
6. **Measurement caveats not fixed (the user didn't ask):**
   - `Phone.write` calls `deliveries.sent` before the RPC and never withdraws it on failure, so a
     failed write's members count as missed nudges.
   - A miss, or a receipt, lands in whichever stage is current when its 10 s timer fires.
   - The run stops without draining open timers: the busy stage's 792 nudges were neither received
     nor missed.

## Verification

1. **Local dry runs** (spec verification 1):
   - 20 phones, clean, cleanup to 0;
   - 100 phones: 0 failed of about 9,800;
   - 1,000 phones, recorded in `results-local`;
   - after each script change, 20 phones with stages 10 and 20 × 30 s: 0 failed in every stage,
     cleanup to 0 accounts and 0 lists.
2. **Cloud run** (spec verification 2): attempt 3, 09:40:57–10:09:33 UTC, exit 0.
   `[cleanup] done: 0 test accounts left, 0 "Loadtest" lists left`. Attempts 1 and 2 also ended at
   0 and 0.
3. **Probe accounts** (`ramp9999@ramp.loadtest.invalid`, ×2): each deleted by the probe itself, with
   200 from the admin delete.
4. **Owed by the user** (D3): set "token refreshes" back to 150 and "sign-ups and sign-ins" back to
   30. Not yet confirmed when this was written.
