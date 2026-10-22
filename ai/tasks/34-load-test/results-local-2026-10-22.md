# Step 1 — local run, 1,000 accounts (2026-10-22)

Raw output: [results-local-2026-10-22.json](results-local-2026-10-22.json), the script's `--out` file
verbatim. Every table below is generated from it.

## Run

- `SUPABASE_SECRET_KEY=<npx supabase status> caffeinate -i node scripts/load-test.mjs run --target local`,
  all defaults: 1,000 users; stages 100, 200, 300, 500, 750, 1000 × 180 s at one write per phone per
  60 s; then 120 s at 1,000 with one per 10 s; joins 20/s; setup concurrency 10. Exit 0.
- UTC 06:52:22 → 07:14:40. Stage starts, derived from the durations: setup 06:52:22, drain 06:53:20,
  100 06:53:27, 200 06:56:32, 300 06:59:37, 500 07:02:42, 750 07:05:52, 1000 07:09:05, busy 07:12:18,
  cleanup 07:14:18.
- One host runs the load generator and the stack: MacBook, 8 GB, 8 CPUs, macOS 27.0.1, on battery
  (100% at start, `lowpowermode 0`, sleep blocked). Node v24.11.0, supabase-js 2.112.4. Docker Desktop
  VM 8 CPUs, 2.35 GiB. Images `realtime:v2.129.3`, `kong:2.8.1`. `kern.ipc.somaxconn` 128.
- The local DB held no other accounts. The 1M `@loadtest.invalid` seed is not present: `auth.users` is
  0 after cleanup, and the audit log's only `user_signedup`/`user_deleted` rows are this run's 1,000.
- Cleanup: `[cleanup] done: 0 test accounts left, 0 "Loadtest" lists left`. Checked separately with
  `psql`: 0 `auth.users` and 0 `public.users` on `@ramp.loadtest.invalid`, 0 `public.lists`. Afterwards
  `/auth/v1/health` answered 200 in 19 ms.

## Findings

1. **≤ 200 open is clean.**
   - 0 of 13,579 calls failed.
   - Alerts: 3,497 of 3,497 delivered; nudge p50 12–16 ms, max 93 ms.
   - Every read and write: p95 ≤ 26 ms, max ≤ 91 ms.
2. **The local Realtime tenant caps at 200 concurrent.**
   - From 300 on, every join past 200 gets `CHANNEL_ERROR` "transport failure". Live channels never
     exceed 200.
   - The refused clients keep reconnecting, which churns TCP connections. Host `:54321` (listener
     `com.docker.backend`): 500 ESTABLISHED and 2,748 TIME_WAIT at the end of 300 open; 606 and 4,108
     at the end of 500 open.
3. **Past 200, the ceiling is the local Kong.**
   - Configuration: `KONG_NGINX_WORKER_PROCESSES=1` and 512 `worker_connections`.
   - Kong log timeline:
     - first `[warn] 512 worker_connections are not enough, reusing connections` at 06:59:39, 2 s into
       the 300 ramp;
     - `[alert]` bursts at 06:59;
     - `[alert]` continuously from 07:02 (the start of 500) to 07:14;
     - ~105,800 such lines in all.
   - 300 open:
     - 76 calls fail, all status 0 `TypeError: fetch failed`.
     - Successful calls' latencies cluster at ~1,009, 3,009 and 7,017 ms. That pattern fits TCP SYN
       retransmission at 1 s, +2 s, +4 s, but it is inferred, not measured: `netstat -s` counters
       read 0 from the sandbox.
   - 500 open:
     - 3,798 of 5,189 calls fail (73%): status 0 `fetch failed`, plus Kong's own 500 `An unexpected
       error occurred`.
     - Reads p50 ~7 s, p99 ~47 s.
   - 750 open and after: 100% of calls fail, including those of the 200 phones that hold live channels.
   - Behind Kong, the stack is idle (`docker stats`):
     - end of 300 open: db 7.3% CPU / 260 MiB, rest 4.9%, realtime 4.6%, kong 4.3%;
     - end of 500 open: db 1.3%, rest 0.07%, realtime 3.5%, kong 3.4%, auth 0%.
   - So local numbers past 200 measure Kong 2.8.1's connection table, not Postgres, PostgREST or
     Realtime. Whether cloud's gateway has a comparable per-project connection cap is unverified.
4. **The load generator never saturated.** Event-loop p99 is 12–14 ms in every stage, RSS ≤ 260 MB.
5. **Setup at 1,000 took 58 s, with 0 failures.**
   - 15,166 timed calls. Account creation and sign-in are not timed.
   - Drain: 7 s and 4 probes. Seeding items before invitations (D6) left little backlog.
   - 1,000 password sign-ins from one IP got no 429: the local GoTrue does not enforce
     `sign_in_sign_ups = 30`.

## Measurement caveats (`scripts/load-test.mjs`)

- **Failed writes count as missed alerts.** `Phone.write` calls `deliveries.sent` before the RPC and
  never withdraws it on failure, so the members of a failed write count as `nudges missed`.
  - From 500 on, the misses are mostly failed writes, not lost alerts.
  - The 22 misses at 300 open are fewer than 10 failed writes × their members. They may be entirely
    failed writes.
- **Misses can land in the next stage.** A miss is counted when its 10 s timer fires, into the stage
  current at that moment (`stage` is module-global). So 1000 open counts 2,396 missed against 2,373
  expected.
- **What `calls` counts.** `calls` in the summary excludes `nudge: …`, `drain: probe write → alert` and
  `channel: join`. `failed` is calls only.

## Earlier local runs this step

These are summary numbers only; their raw output was not kept.

- **20 phones:** clean.
- **100 phones, 60 s stages:** 0 failed of ~9,800 calls; 2,264 of 2,264 alerts; alert p50 10 ms,
  p95 43 ms; cleanup left 0 rows.
- **250 phones:** void. The Mac slept mid-run (`fetch failed`, one stage took 468 s), which led to
  `caffeinate -i`. The same run delivered no alert within 10 s at 100 open, which led to D11.
  - Given finding 3, Kong may also have contributed to its failures. Not re-checked.

## Summary

| stage | s | live channels end / peak | calls | failed | CHANNEL_ERROR | TIMED_OUT | nudges expected | received | missed | loop p99 ms | rss MB |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| setup | 58 | 0 / 0 | 15166 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 115 |
| drain | 7 | 0 / 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 58 |
| 100 open | 185 | 100 / 100 | 4509 | 0 | 0 | 0 | 1119 | 1119 | 0 | 12 | 85 |
| 200 open | 185 | 200 / 200 | 9070 | 0 | 0 | 0 | 2378 | 2378 | 0 | 13 | 61 |
| 300 open | 185 | 200 / 200 | 9478 | 76 | 100 | 0 | 2291 | 2269 | 22 | 13 | 132 |
| 500 open | 190 | 200 / 200 | 5189 | 3798 | 181 | 19 | 2238 | 134 | 1974 | 13 | 116 |
| 750 open | 193 | 200 / 200 | 7182 | 7182 | 246 | 4 | 2608 | 0 | 2584 | 14 | 153 |
| 1000 open | 193 | 200 / 200 | 9252 | 9252 | 250 | 0 | 2373 | 0 | 2396 | 13 | 180 |
| 1000 open, busy | 120 | 200 / 200 | 14993 | 14993 | 0 | 0 | 8615 | 0 | 8067 | 13 | 260 |

## Per stage

Latencies in ms.

### setup

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| setup: accept | 713 | 12.3 | 10 | 28 | 76 | 122 | 0 |
| setup: add item | 10740 | 184.7 | 7 | 21 | 41 | 404 | 0 |
| setup: create list | 1287 | 22.1 | 7 | 23 | 129 | 478 | 0 |
| setup: invite | 713 | 12.3 | 9 | 25 | 60 | 118 | 0 |
| setup: read notifications | 713 | 12.3 | 7 | 19 | 26 | 65 | 0 |
| setup: set name | 1000 | 17.2 | 9 | 44 | 183 | 620 | 0 |

### drain

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| drain: probe write | 4 | 0.6 | 26 | 53 | 53 | 53 | 0 |
| drain: probe write → alert | 3 | 0.4 | 27 | 76 | 76 | 76 | 0 |

Events: channel SUBSCRIBED 1; channel CLOSED 1.

### 100 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 100 | 0.5 | 7 | 11 | 31 | 31 | 0 |
| nudge: write sent → member told | 1119 | 6 | 16 | 29 | 38 | 49 | 0 |
| read: items | 1236 | 6.7 | 8 | 18 | 27 | 61 | 0 |
| read: items bin | 1236 | 6.7 | 8 | 18 | 27 | 34 | 0 |
| read: list counts | 133 | 0.7 | 6 | 16 | 39 | 77 | 0 |
| read: lists | 133 | 0.7 | 6 | 16 | 39 | 76 | 0 |
| read: lists bin | 133 | 0.7 | 5 | 15 | 22 | 73 | 0 |
| read: one list | 1103 | 6 | 11 | 20 | 33 | 56 | 0 |
| read: profile | 100 | 0.5 | 5 | 8 | 23 | 23 | 0 |
| read: unread count | 133 | 0.7 | 5 | 15 | 38 | 76 | 0 |
| write: add item | 92 | 0.5 | 15 | 26 | 35 | 35 | 0 |
| write: tick item | 210 | 1.1 | 14 | 24 | 31 | 38 | 0 |

Events: channel SUBSCRIBED 100; resumes 34.

### 200 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| channel: join | 100 | 0.5 | 7 | 14 | 27 | 27 | 0 |
| nudge: write sent → member told | 2378 | 12.8 | 12 | 21 | 33 | 93 | 0 |
| read: items | 2559 | 13.8 | 7 | 16 | 30 | 39 | 0 |
| read: items bin | 2559 | 13.8 | 7 | 16 | 30 | 39 | 0 |
| read: list counts | 226 | 1.2 | 7 | 16 | 28 | 76 | 0 |
| read: lists | 226 | 1.2 | 7 | 16 | 31 | 83 | 0 |
| read: lists bin | 226 | 1.2 | 6 | 15 | 28 | 75 | 0 |
| read: one list | 2333 | 12.6 | 9 | 16 | 23 | 64 | 0 |
| read: profile | 100 | 0.5 | 4 | 15 | 75 | 75 | 0 |
| read: unread count | 226 | 1.2 | 7 | 16 | 30 | 75 | 0 |
| write: add item | 176 | 1 | 11 | 18 | 29 | 29 | 0 |
| write: tick item | 439 | 2.4 | 10 | 18 | 29 | 91 | 0 |

Events: channel SUBSCRIBED 100; resumes 126.

### 300 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| nudge: write sent → member told | 2269 | 12.2 | 10 | 20 | 81 | 4706 | 0 |
| read: items | 2524 | 13.6 | 7 | 1009 | 3009 | 7017 | 3: 3× 0 TypeError: fetch failed |
| read: items bin | 2523 | 13.6 | 7 | 1007 | 1023 | 7016 | 1: 1× 0 TypeError: fetch failed |
| read: list counts | 310 | 1.7 | 7 | 14 | 24 | 163 | 35: 35× 0 TypeError: fetch failed |
| read: lists | 310 | 1.7 | 7 | 1014 | 3017 | 3095 | 0 |
| read: lists bin | 310 | 1.7 | 7 | 1014 | 3026 | 7021 | 0 |
| read: one list | 2214 | 12 | 8 | 26 | 1016 | 7017 | 1: 1× 0 TypeError: fetch failed |
| read: profile | 100 | 0.5 | 5 | 3009 | 3181 | 3181 | 0 |
| read: unread count | 310 | 1.7 | 6 | 14 | 23 | 190 | 26: 26× 0 TypeError: fetch failed |
| write: add item | 269 | 1.5 | 9 | 16 | 31 | 85 | 3: 3× 0 TypeError: fetch failed |
| write: tick item | 608 | 3.3 | 9 | 16 | 29 | 142 | 7: 7× 0 TypeError: fetch failed |

Events: resumes 210; channel CHANNEL_ERROR: channel error: transport failure 100.

### 500 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| nudge: write sent → member told | 134 | 0.7 | 8 | 2354 | 6090 | 6090 | 0 |
| read: items | 615 | 3.2 | 7011 | 40009 | 47018 | 47034 | 369: 46× 500 An unexpected error occurred; 323× 0 TypeError: fetch failed |
| read: items bin | 613 | 3.2 | 7011 | 40011 | 47014 | 47021 | 364: 54× 500 An unexpected error occurred; 310× 0 TypeError: fetch failed |
| read: list counts | 543 | 2.9 | 4 | 9 | 36 | 40010 | 468: 461× 0 TypeError: fetch failed; 7× 500 An unexpected error occurred |
| read: lists | 517 | 2.7 | 7013 | 7029 | 47025 | 47064 | 320: 299× 0 TypeError: fetch failed; 21× 500 An unexpected error occurred |
| read: lists bin | 516 | 2.7 | 7013 | 7034 | 47024 | 47038 | 325: 22× 500 An unexpected error occurred; 303× 0 TypeError: fetch failed |
| read: one list | 128 | 0.7 | 1008 | 7024 | 40008 | 41014 | 38: 33× 0 TypeError: fetch failed; 5× 500 An unexpected error occurred |
| read: profile | 200 | 1.1 | 1007 | 7016 | 47014 | 47022 | 19: 3× 500 An unexpected error occurred; 16× 0 TypeError: fetch failed |
| read: unread count | 543 | 2.9 | 5 | 10 | 40007 | 40013 | 445: 439× 0 TypeError: fetch failed; 6× 500 An unexpected error occurred |
| write: add item | 543 | 2.9 | 3 | 10 | 40012 | 40023 | 518: 496× 0 TypeError: fetch failed; 22× 500 An unexpected error occurred |
| write: tick item | 971 | 5.1 | 3 | 8 | 40010 | 40018 | 932: 903× 0 TypeError: fetch failed; 29× 500 An unexpected error occurred |

Events: channel CHANNEL_ERROR: channel error: transport failure 181; resumes 346; channel TIMED_OUT 19.

### 750 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| read: items | 750 | 3.9 | 7011 | 40005 | 47012 | 47080 | 750: 709× 0 TypeError: fetch failed; 41× 500 An unexpected error occurred |
| read: items bin | 749 | 3.9 | 7011 | 40007 | 43049 | 47080 | 749: 698× 0 TypeError: fetch failed; 51× 500 An unexpected error occurred |
| read: list counts | 786 | 4.1 | 4 | 8 | 51 | 40033 | 786: 781× 0 TypeError: fetch failed; 5× 500 An unexpected error occurred |
| read: lists | 745 | 3.9 | 7013 | 7043 | 43023 | 47068 | 745: 725× 0 TypeError: fetch failed; 20× 500 An unexpected error occurred |
| read: lists bin | 745 | 3.9 | 7013 | 7047 | 47017 | 47046 | 745: 720× 0 TypeError: fetch failed; 25× 500 An unexpected error occurred |
| read: profile | 250 | 1.3 | 7011 | 7020 | 7037 | 7043 | 250: 250× 0 TypeError: fetch failed |
| read: unread count | 784 | 4.1 | 4 | 9 | 40003 | 40035 | 784: 776× 0 TypeError: fetch failed; 8× 500 An unexpected error occurred |
| write: add item | 1301 | 6.8 | 2 | 12 | 40010 | 40025 | 1301: 1263× 0 TypeError: fetch failed; 38× 500 An unexpected error occurred |
| write: tick item | 1072 | 5.6 | 2 | 8 | 40008 | 40092 | 1072: 1047× 0 TypeError: fetch failed; 25× 500 An unexpected error occurred |

Events: resumes 534; channel CHANNEL_ERROR: channel error: transport failure 246; channel TIMED_OUT 4.

### 1000 open

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| read: items | 971 | 5 | 7009 | 7021 | 41012 | 47018 | 971: 939× 0 TypeError: fetch failed; 32× 500 An unexpected error occurred |
| read: items bin | 964 | 5 | 7009 | 7022 | 41006 | 47014 | 964: 929× 0 TypeError: fetch failed; 35× 500 An unexpected error occurred |
| read: list counts | 1021 | 5.3 | 3 | 6 | 13 | 40015 | 1021: 1019× 0 TypeError: fetch failed; 2× 500 An unexpected error occurred |
| read: lists | 974 | 5.1 | 7010 | 7020 | 41014 | 47048 | 974: 958× 0 TypeError: fetch failed; 16× 500 An unexpected error occurred |
| read: lists bin | 976 | 5.1 | 7010 | 7021 | 43013 | 47044 | 976: 956× 0 TypeError: fetch failed; 20× 500 An unexpected error occurred |
| read: profile | 250 | 1.3 | 7009 | 7017 | 7026 | 7031 | 250: 250× 0 TypeError: fetch failed |
| read: unread count | 1023 | 5.3 | 3 | 7 | 22 | 40015 | 1023: 1016× 0 TypeError: fetch failed; 7× 500 An unexpected error occurred |
| write: add item | 2133 | 11.1 | 2 | 4 | 40003 | 40017 | 2133: 2108× 0 TypeError: fetch failed; 25× 500 An unexpected error occurred |
| write: tick item | 940 | 4.9 | 2 | 4 | 40003 | 40017 | 940: 929× 0 TypeError: fetch failed; 11× 500 An unexpected error occurred |

Events: resumes 773; channel CHANNEL_ERROR: channel error: transport failure 250.

### 1000 open, busy

| op | n | /s | p50 | p95 | p99 | max | failed |
|---|--:|--:|--:|--:|--:|--:|---|
| read: items | 588 | 4.9 | 7007 | 7019 | 41008 | 47013 | 588: 579× 0 TypeError: fetch failed; 9× 500 An unexpected error occurred |
| read: items bin | 587 | 4.9 | 7008 | 7020 | 43008 | 47017 | 587: 572× 0 TypeError: fetch failed; 15× 500 An unexpected error occurred |
| read: list counts | 624 | 5.2 | 3 | 6 | 12 | 40004 | 624: 623× 0 TypeError: fetch failed; 1× 500 An unexpected error occurred |
| read: lists | 580 | 4.8 | 7009 | 7017 | 7088 | 41019 | 580: 577× 0 TypeError: fetch failed; 3× 500 An unexpected error occurred |
| read: lists bin | 582 | 4.8 | 7009 | 7017 | 7061 | 47013 | 582: 580× 0 TypeError: fetch failed; 2× 500 An unexpected error occurred |
| read: unread count | 622 | 5.2 | 3 | 6 | 13 | 40007 | 622: 620× 0 TypeError: fetch failed; 2× 500 An unexpected error occurred |
| write: add item | 7748 | 64.6 | 1 | 4 | 20 | 40019 | 7748: 7693× 0 TypeError: fetch failed; 55× 500 An unexpected error occurred |
| write: tick item | 3662 | 30.5 | 1 | 3 | 17 | 40013 | 3662: 3643× 0 TypeError: fetch failed; 19× 500 An unexpected error occurred |

Events: resumes 628.
