# Step 1 — cloud run, 1,000 accounts (2026-10-22)

Raw output: [results-cloud-2026-10-22.json](results-cloud-2026-10-22.json), the script's `--out` file
verbatim. Every table below is generated from it. The local run, for comparison:
[results-local-2026-10-22.md](results-local-2026-10-22.md).

## Run

- `SUPABASE_SECRET_KEY=<npx supabase projects api-keys --reveal, type secret> caffeinate -i node
  scripts/load-test.mjs run --target cloud --production`, all defaults:
  - 1,000 users;
  - stages 100, 200, 300, 500, 750, 1000 × 180 s at one write per phone per 60 s, then 120 s at
    1,000 with one write per 10 s (busy);
  - joins 20/s; setup concurrency 10; sign-ins paced at 5/s (`--sign-in-rate`).
  - Exit 0.
- Script: `scripts/load-test.mjs` as of `5bcbc48` (`--sign-in-rate`), plus the then-uncommitted
  `setupCall` and pacing-sleep fix described in
  [implementation-log-step-1.md](implementation-log-step-1.md).
- Project:
  - `gvosanjceygakbubjfkv`, `eu-west-1`, Free plan.
  - PostgREST v14.5, GoTrue v2.196.0, Postgres 17.6.1.166, per the CLI's `supabase/.temp/`. The
    Realtime version was not read.
  - Auth rate limits read in the dashboard at 09:19 UTC, before the run: token refreshes 3000/5 min,
    sign-ups and sign-ins 2000/5 min. Both had been raised by the user. The rest were at default:
    emails 30/h, token verifications 30/5 min, anonymous 30/h, minimum interval 60 s.
- UTC 09:40:57 → 10:09:33. Stage starts, derived from the durations: setup 09:40:57, drain 09:48:10,
  100 09:48:13, 200 09:51:18, 300 09:54:23, 500 09:57:28, 750 10:00:38, 1000 10:03:51, busy 10:07:04,
  cleanup 10:09:04.
- Load generator: the same MacBook as the local run (8 GB, 8 CPUs, macOS 27.0.1), Node v24.11.0,
  supabase-js 2.112.4. All 1,000 clients came from its one public IP.
- Cleanup: `[cleanup] done: 0 test accounts left, 0 "Loadtest" lists left`. This is the script's own
  service-role count. There is no separate SQL check on production.

## Findings

1. **Through 1,000 open, PostgREST and the gateway held.**
   - 105,580 timed calls over the run, of which 1 failed: at 1000 open, a `write: add item` with
     status 0 `TypeError: fetch failed`. That is a client-side fetch error with no HTTP answer.
   - No 4xx or 5xx in any stage.
   - The local run's ceiling (its finding 3: Kong's 512 `worker_connections`) has no counterpart
     here. This answers that file's open question, but only for this load: 1,000 clients from one IP.

   | stage | local failed / calls | cloud failed / calls |
   |---|--:|--:|
   | 100 open | 0 / 4,509 | 0 / 4,557 |
   | 200 open | 0 / 9,070 | 0 / 9,365 |
   | 300 open | 76 / 9,478 | 0 / 9,639 |
   | 500 open | 3,798 / 5,189 | 0 / 12,408 |
   | 750 open | 7,182 / 7,182 | 0 / 14,597 |
   | 1000 open | 9,252 / 9,252 | 1 / 17,457 |
   | 1000 open, busy | 14,993 / 14,993 | 0 / 22,388 |

2. **Latency grows with load but stays sub-second at p95 until busy.** Values are p50 / p95 / p99 /
   max, in ms.

   | stage | calls/s | read: items | write: tick item | nudge: write sent → member told |
   |---|--:|---|---|---|
   | 100 open | 24.6 | 98 / 191 / 280 / 493 | 106 / 195 / 255 / 279 | 101 / 178 / 240 / 350 |
   | 200 open | 50.6 | 105 / 191 / 239 / 982 | 119 / 215 / 270 / 402 | 118 / 186 / 250 / 461 |
   | 300 open | 52.1 | 106 / 230 / 376 / 688 | 142 / 284 / 394 / 831 | 139 / 281 / 523 / 741 |
   | 500 open | 65.3 | 115 / 271 / 419 / 1515 | 148 / 291 / 426 / 1105 | 145 / 275 / 368 / 895 |
   | 750 open | 75.6 | 134 / 374 / 764 / 2099 | 165 / 363 / 693 / 1699 | 163 / 352 / 642 / 4320 |
   | 1000 open | 90.5 | 145 / 480 / 1058 / 5656 | 168 / 442 / 1058 / 2554 | 165 / 434 / 1180 / 2092 |
   | 1000 open, busy | 186.6 | 185 / 1324 / 2847 / 11616 | 165 / 726 / 1680 / 12562 | 3772 / 9687 / 9937 / 9999 |

   - The ~100 ms p50 floor matches setup's p50 of 96–188 ms per call. It is mostly the Mac's round
     trip to `eu-west-1`. That is inferred: nothing here separates network time from server time.
   - The busy stage's worst calls: `read: one list` max 14,316 ms, `read: list counts` max 12,405 ms.
3. **Realtime admits about 200 concurrent clients**, the Free plan's documented 200.
   - From 300 open, joins past 200 fail with `CHANNEL_ERROR`:
     - `channel error: transport failure`: 100 at 300 open, 200 at 500, 251 at 750, 265 at 1000,
       16 at busy;
     - from 750 on, also `ConnectionRateLimitReached: Too many connected users`: 4, 97 and 103.
     - `TIMED_OUT`: 0.
   - The cap is not exact: 1000 open ended at 215 live channels with a peak of 221; busy peaked at
     215 and ended at 200.
   - supabase-js retries a refused join, and some phones got in minutes later. At 1000 open,
     `channel: join` (n = 29) had p50 318 s and max 696 s. It is measured from the phone's first
     `subscribe()` (`Phone.subscribe`).
   - Phones without a channel still made every read and write. They see other members' changes only
     on a resume: every 2–5 min in the script, on foreground in the app.
   - Nudges are counted only for subscribed members. From 300 open on, `nudges expected` therefore
     covers only the roughly 200 live phones.
4. **At one write per phone per 60 s, alerts kept up through 1,000 open.**
   - p50 went from 101 to 165 ms and p95 from 178 to 434 ms. The single slowest alert took 4.3 s,
     at 750 open.
   - 1000 open had 4 misses. Under the caveat below they could all be members of that stage's one
     failed write. This is not proven.
5. **The busy stage: REST still had 0 failures in 22,388 calls, but alerts collapsed.**
   - 11,570 writes in 120 s, which is 96/s.
   - Nudges: expected 9,491 (79/s), received 2,771 (23/s, 29%), missed 5,928. The other 792 match
     10 s × 79/s. Inferred: they were sent in the stage's last 10 s and neither arrived nor timed out
     before the run stopped.
   - The alerts that did arrive took p50 3,772 ms and p95 9,687 ms, with max 9,999. They are cut off
     at the 10 s miss threshold, so the backlog grew throughout the stage.
   - Every write fires `notify_list_members`: one broadcast per member, connected or not. That is
     about 96 × 3.5 ≈ 340 broadcasts/s, against the Free plan's documented 100 messages/s.
   - That limit is the likely cause, but it was **not measured**: no Realtime metric, log or
     dashboard report was read.
6. **Setup took 433 s with 0 failed calls.**
   - 15,166 timed calls; per-call p50 was 96–188 ms, against the local run's 7–10 ms.
   - Sign-ins: 1,000 at 5/s, taking 200 s, with 0 × 429 (token refreshes at 3000).
   - 0 `JWT issued at future` retries.
   - Drain: clear after 2 s and 3 probes. The local run needed 7 s and 4.
7. **The load generator never saturated.** Event-loop p99 was 13–19 ms in every stage, and RSS
   ≤ 359 MB.

## Measurement caveats (`scripts/load-test.mjs`)

- The local file's three caveats hold unchanged:
  - failed writes count as missed alerts;
  - misses, and receipts, can land in the next stage. Here 300 open and 750 open show more nudges
    received than expected, by 3 and 5;
  - `calls` excludes `nudge: …`, `drain: probe write → alert` and `channel: join`.
- The run stops without waiting for open 10 s timers. That is where the busy stage's 792
  unaccounted nudges went.
- Every latency includes the Mac's internet path to `eu-west-1`.
- All traffic came from one IP. Any per-IP limit would bite here and not on real phones spread over
  many IPs. GoTrue's per-IP limits were raised for the run.

## Earlier cloud attempts this step

Only their logs survive, in the session scratchpad. No results were recorded: both stopped during
setup, and cleanup left 0 test accounts and 0 lists both times.

1. **08:22:22–08:23:44 UTC: stopped at sign-in with a 429.**
   - At that point "sign-ups and sign-ins" was 2000 and "token refreshes" was 150, the default.
   - Sign-ins were unpaced: 10 concurrent.
   - The cause was GoTrue's token limiter; see the implementation log. Which sign-in was refused is
     not recorded.
2. **09:20:58–09:25:35 UTC: stopped at `set_name Loadtest 0006: 401 PGRST303 JWT issued at future`.**
   - This was the first PostgREST burst, 10 concurrent, after about 4 min of GoTrue-only traffic.
   - The token was about 200 s old.
   - Two probes afterwards did not reproduce it. Each used one `ramp9999@` account, which was then
     deleted:
     - 150 s idle, then 4 sequential calls: all 200;
     - 240 s idle, then 3 rounds of 10 concurrent calls: 30 × 200.
     - Local clock − `iat` was 0.6–0.7 s. The `Date` headers from auth and rest agreed.
   - This matches upstream PostgREST's sporadic bug: #5172 and #5196, fixed by #5208 and the v14
     backport #5233 (September 2026) by dropping the `auto-update` time cache. The cloud runs v14.5.
   - Setup now retries that refusal: `setupCall`.

## Summary

| stage | s | live channels end / peak | calls | failed | CHANNEL_ERROR | TIMED_OUT | nudges expected | received | missed | loop p99 ms | rss MB |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| setup | 433 | 0 / 0 | 15166 | 0 | 0 | 0 | 0 | 0 | 0 | 15 | 68 |
| drain | 3 | 0 / 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 53 |
| 100 open | 185 | 100 / 100 | 4557 | 0 | 0 | 0 | 1159 | 1159 | 0 | 13 | 74 |
| 200 open | 185 | 200 / 200 | 9365 | 0 | 0 | 0 | 2482 | 2474 | 0 | 14 | 83 |
| 300 open | 185 | 200 / 200 | 9639 | 0 | 100 | 0 | 2318 | 2321 | 0 | 15 | 122 |
| 500 open | 190 | 200 / 200 | 12408 | 0 | 200 | 0 | 2516 | 2513 | 0 | 17 | 188 |
| 750 open | 193 | 200 / 200 | 14597 | 0 | 255 | 0 | 2452 | 2457 | 0 | 19 | 237 |
| 1000 open | 193 | 215 / 221 | 17457 | 1 | 362 | 0 | 2627 | 2622 | 4 | 17 | 351 |
| 1000 open, busy | 120 | 200 / 215 | 22388 | 0 | 119 | 0 | 9491 | 2771 | 5928 | 18 | 359 |

## Per stage

Latencies in ms.

### setup

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| setup: accept | 713 | 1.6 | 101 | 189 | 246 | 352 | 0 |
| setup: add item | 10740 | 24.8 | 96 | 185 | 223 | 630 | 0 |
| setup: create list | 1287 | 3 | 135 | 213 | 287 | 632 | 0 |
| setup: invite | 713 | 1.6 | 101 | 188 | 201 | 354 | 0 |
| setup: read notifications | 713 | 1.6 | 102 | 192 | 210 | 357 | 0 |
| setup: set name | 1000 | 2.3 | 188 | 249 | 691 | 797 | 0 |

### drain

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| drain: probe write | 3 | 1.1 | 177 | 296 | 296 | 296 | 0 |
| drain: probe write → alert | 3 | 1.1 | 177 | 303 | 303 | 303 | 0 |

Events: channel SUBSCRIBED 1; channel CLOSED 1.

### 100 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 100 | 0.5 | 247 | 346 | 408 | 408 | 0 |
| nudge: write sent → member told | 1159 | 6.3 | 101 | 178 | 240 | 350 | 0 |
| read: items | 1255 | 6.8 | 98 | 191 | 280 | 493 | 0 |
| read: items bin | 1255 | 6.8 | 99 | 191 | 260 | 715 | 0 |
| read: list counts | 127 | 0.7 | 128 | 208 | 226 | 252 | 0 |
| read: lists | 127 | 0.7 | 128 | 213 | 271 | 281 | 0 |
| read: lists bin | 127 | 0.7 | 133 | 194 | 317 | 331 | 0 |
| read: one list | 1132 | 6.1 | 121 | 176 | 249 | 484 | 0 |
| read: profile | 100 | 0.5 | 124 | 234 | 278 | 278 | 0 |
| read: unread count | 127 | 0.7 | 126 | 209 | 269 | 385 | 0 |
| write: add item | 94 | 0.5 | 115 | 184 | 329 | 329 | 0 |
| write: tick item | 213 | 1.2 | 106 | 195 | 255 | 279 | 0 |

Events: channel SUBSCRIBED 100; resumes 27.

### 200 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 100 | 0.5 | 246 | 321 | 371 | 371 | 0 |
| nudge: write sent → member told | 2474 | 13.4 | 118 | 186 | 250 | 461 | 0 |
| read: items | 2632 | 14.2 | 105 | 191 | 239 | 982 | 0 |
| read: items bin | 2632 | 14.2 | 103 | 190 | 255 | 1002 | 0 |
| read: list counts | 237 | 1.3 | 125 | 216 | 263 | 283 | 0 |
| read: lists | 237 | 1.3 | 130 | 216 | 287 | 324 | 0 |
| read: lists bin | 237 | 1.3 | 126 | 220 | 270 | 311 | 0 |
| read: one list | 2395 | 12.9 | 127 | 223 | 294 | 677 | 0 |
| read: profile | 100 | 0.5 | 131 | 270 | 335 | 335 | 0 |
| read: unread count | 237 | 1.3 | 128 | 242 | 269 | 316 | 0 |
| write: add item | 206 | 1.1 | 126 | 196 | 254 | 469 | 0 |
| write: tick item | 452 | 2.4 | 119 | 215 | 270 | 402 | 0 |

Events: resumes 137; channel SUBSCRIBED 100.

### 300 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| nudge: write sent → member told | 2321 | 12.5 | 139 | 281 | 523 | 741 | 0 |
| read: items | 2562 | 13.8 | 106 | 230 | 376 | 688 | 0 |
| read: items bin | 2562 | 13.8 | 106 | 240 | 329 | 950 | 0 |
| read: list counts | 309 | 1.7 | 143 | 279 | 459 | 635 | 0 |
| read: lists | 309 | 1.7 | 140 | 277 | 339 | 661 | 0 |
| read: lists bin | 309 | 1.7 | 142 | 285 | 381 | 636 | 0 |
| read: one list | 2256 | 12.2 | 138 | 269 | 408 | 904 | 0 |
| read: profile | 100 | 0.5 | 136 | 261 | 286 | 286 | 0 |
| read: unread count | 309 | 1.7 | 149 | 278 | 327 | 633 | 0 |
| write: add item | 255 | 1.4 | 148 | 270 | 483 | 555 | 0 |
| write: tick item | 668 | 3.6 | 142 | 284 | 394 | 831 | 0 |

Events: resumes 209; channel CHANNEL_ERROR: channel error: transport failure 100.

### 500 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| nudge: write sent → member told | 2513 | 13.2 | 145 | 275 | 368 | 895 | 0 |
| read: items | 3014 | 15.8 | 115 | 271 | 419 | 1515 | 0 |
| read: items bin | 3014 | 15.8 | 113 | 280 | 379 | 1690 | 0 |
| read: list counts | 540 | 2.8 | 148 | 290 | 354 | 1560 | 0 |
| read: lists | 540 | 2.8 | 146 | 274 | 348 | 1566 | 0 |
| read: lists bin | 540 | 2.8 | 146 | 280 | 411 | 1561 | 0 |
| read: one list | 2463 | 12.9 | 150 | 297 | 404 | 1126 | 0 |
| read: profile | 200 | 1.1 | 141 | 286 | 348 | 475 | 0 |
| read: unread count | 540 | 2.8 | 149 | 282 | 395 | 1236 | 0 |
| write: add item | 438 | 2.3 | 154 | 279 | 400 | 1551 | 0 |
| write: tick item | 1119 | 5.9 | 148 | 291 | 426 | 1105 | 0 |

Events: resumes 341; channel CHANNEL_ERROR: channel error: transport failure 200.

### 750 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 1 | 0 | 536858 | 536858 | 536858 | 536858 | 0 |
| nudge: write sent → member told | 2457 | 12.7 | 163 | 352 | 642 | 4320 | 0 |
| read: items | 3202 | 16.6 | 134 | 374 | 764 | 2099 | 0 |
| read: items bin | 3202 | 16.6 | 133 | 361 | 643 | 2538 | 0 |
| read: list counts | 806 | 4.2 | 167 | 372 | 673 | 1464 | 0 |
| read: lists | 806 | 4.2 | 168 | 422 | 789 | 1450 | 0 |
| read: lists bin | 806 | 4.2 | 161 | 372 | 618 | 1467 | 0 |
| read: one list | 2388 | 12.4 | 166 | 365 | 805 | 1431 | 0 |
| read: profile | 250 | 1.3 | 151 | 350 | 457 | 787 | 0 |
| read: unread count | 806 | 4.2 | 166 | 370 | 627 | 1448 | 0 |
| write: add item | 729 | 3.8 | 165 | 382 | 609 | 1696 | 0 |
| write: tick item | 1602 | 8.3 | 165 | 363 | 693 | 1699 | 0 |

Events: resumes 559; channel CHANNEL_ERROR: channel error: transport failure 251; channel SUBSCRIBED 1; channel CHANNEL_ERROR: ConnectionRateLimitReached: Too many connected users 4.

### 1000 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 29 | 0.2 | 318295 | 695882 | 695985 | 695985 | 0 |
| nudge: write sent → member told | 2622 | 13.6 | 165 | 434 | 1180 | 2092 | 0 |
| read: items | 3610 | 18.7 | 145 | 480 | 1058 | 5656 | 0 |
| read: items bin | 3610 | 18.7 | 146 | 428 | 828 | 4074 | 0 |
| read: list counts | 1039 | 5.4 | 177 | 592 | 1679 | 2861 | 0 |
| read: lists | 1039 | 5.4 | 177 | 756 | 1518 | 4164 | 0 |
| read: lists bin | 1039 | 5.4 | 172 | 604 | 1581 | 2392 | 0 |
| read: one list | 2573 | 13.4 | 188 | 481 | 1183 | 2704 | 0 |
| read: profile | 250 | 1.3 | 258 | 1093 | 1926 | 3486 | 0 |
| read: unread count | 1039 | 5.4 | 182 | 669 | 1579 | 4317 | 0 |
| write: add item | 1014 | 5.3 | 173 | 465 | 1016 | 2050 | 1: 1× 0 TypeError: fetch failed |
| write: tick item | 2244 | 11.6 | 168 | 442 | 1058 | 2554 | 0 |

Events: resumes 787; channel CHANNEL_ERROR: channel error: transport failure 265; channel CHANNEL_ERROR: ConnectionRateLimitReached: Too many connected users 97; channel SUBSCRIBED 30.

### 1000 open, busy

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 1 | 0 | 304440 | 304440 | 304440 | 304440 | 0 |
| nudge: write sent → member told | 2771 | 23.1 | 3772 | 9687 | 9937 | 9999 | 0 |
| read: items | 2993 | 24.9 | 185 | 1324 | 2847 | 11616 | 0 |
| read: items bin | 2993 | 24.9 | 179 | 997 | 1878 | 7195 | 0 |
| read: list counts | 614 | 5.1 | 163 | 726 | 1893 | 12405 | 0 |
| read: lists | 614 | 5.1 | 163 | 662 | 1248 | 2288 | 0 |
| read: lists bin | 614 | 5.1 | 165 | 743 | 1599 | 3786 | 0 |
| read: one list | 2376 | 19.8 | 230 | 1622 | 2855 | 14316 | 0 |
| read: unread count | 614 | 5.1 | 167 | 667 | 1256 | 3264 | 0 |
| write: add item | 3416 | 28.5 | 168 | 809 | 1682 | 10570 | 0 |
| write: tick item | 8154 | 67.9 | 165 | 726 | 1680 | 12562 | 0 |

Events: resumes 617; channel CHANNEL_ERROR: channel error: transport failure 16; channel CHANNEL_ERROR: ConnectionRateLimitReached: Too many connected users 103; channel SUBSCRIBED 1.
