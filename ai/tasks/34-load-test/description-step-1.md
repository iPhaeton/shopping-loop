# Step 1 — load test: 1,000 simulated phones against cloud Supabase

User requests (2026-10-21), verbatim, in order:

1. "I want to test how the app behaves when there are 1000 active users. Is there a way to do that?"
2. "I want to use the cloud supabase"
3. Answers to the chat's four questions: project "Production (Recommended)"; load shape "Ramp up to
   1,000 at once"; sign-in limit "You raise it temporarily"; plan "Free".

## Decisions — settled

| # | decision |
|---|---|
| D1 | **Target: production, `gvosanjceygakbubjfkv`.** No other cloud project exists. Pre-launch (task 33 is still release setup), so no real users share it. Fake accounts are `ramp<NNNN>@ramp.loadtest.invalid` — a domain distinct from the local 1M seed's `@loadtest.invalid`, so cleanup can never match those. |
| D2 | **No email at all.** Accounts are made with the admin API (`email_confirm: true`, a random per-run password held in memory only) and signed in with the password grant. Resend's 100/day could not carry 1,000 OTPs. A password sign-in creates a real `auth.sessions` row, which the eighteen write RPCs' `session_still_valid()` guard requires — a forged JWT would be refused. |
| D3 | **The user raises "sign-ups and sign-ins" (per 5 min per IP, default 30) in the dashboard** before a cloud run, and sets it back after. Never through `config push` (it sends the whole root and its prompt defaults to Y). The script aborts and cleans up at the first 429. |
| D4 | **The secret key comes from the shell (`SUPABASE_SECRET_KEY`), never a file.** URL and publishable key come from `.env` (`_LOCAL`/`_CLOUD` pairs). `--target cloud` refuses to run without `--production`. |
| D5 | **Each simulated phone sends what the app sends**, read from `src/lib/listsApi.ts`, `notificationsApi.ts`, `profileApi.ts`, `useHydration.ts`, `NotificationsContext.tsx`, `listsChannel.ts`: open = profile + live/bin list page 1 + `my_list_counts` + `unread_notification_count`, then the open list's live/bin item page 1, then the private `user:<id>` channel; a nudge = 300 ms trailing debounce, then `fetchList` per named list and the open list's item pages again (`hydrateLists`); a resubscribe or a resume (every 2–5 min) = the full re-read (`hydrate`). Writes: 70% `set_item_done`, 30% `add_item`, on the household list, Poisson-spaced. |
| D6 | **Households of 2, 3, 4, 5 people, cycling** (mean 3.5), one owner, the rest writers via the real `invite_to_list` → `my_notifications` → `accept_invitation`. Each household list starts with 20 items; each person also has a 5-item personal list. Phones open household by household, so a family is online together. **Items are seeded before the invitations**: `notify_list_members` queues one alert per member per item, connected or not, so seeding while the owner is alone cuts the household items' alerts from 20 × members to 20 per list (1,000 accounts: ~20,000 → ~5,700). |
| D11 | **A drain step between setup and the first stage.** A 250-phone local run delivered no alert within 10 s at 100 phones, right after a setup that queued ~7,000; the suspicion is backlog, not load. The first phone, alone on its personal list, adds an item and waits ≤ 5 s for that list's alert; three answers ≤ 1 s in a row end it, `--drain-limit-seconds` (900) aborts it. Its duration is reported, as a measure of the backlog. |
| D7 | **Stages 100, 200, 300, 500, 750, 1,000 open, 180 s each, one write per phone per 60 s; then 120 s at 1,000 with one per 10 s** (busy). Joins at 20/s, under the Free plan's 100 joins/s. Free plan realtime (docs, 2026-10-21): 200 concurrent connections, 100 messages/s, 100 joins/s — the stages straddle the first on purpose. |
| D8 | **Measured per stage:** latency p50/p95/p99/max and errors by status+code per call; channel statuses and their reasons; live channels (end and peak); nudge delay from write sent to each subscribed member told, and nudges missed after 10 s; the load generator's own event-loop delay, so a saturated Mac is not mistaken for a slow server. |
| D9 | **Cleanup by service role, not `delete_account`:** delete `lists` whose `created_by` is a test account (cascades items, memberships, invitations, notifications; `keep_last_owner` exempts cascades), then `auth.admin.deleteUser` each. Needs no session, so it also recovers a crashed run (`cleanup` subcommand). A bare user delete would orphan their lists (`created_by` is `on delete set null`). GoTrue's audit rows for these accounts stay until the 12-month purge. |
| D10 | **Token lifetime bounds the run.** Sessions are not refreshed (the refresh limit is 150/5 min/IP); a stage that would end within 2 min of expiry is skipped and reported. |

## Files

- `scripts/load-test.mjs` — new. `run` and `cleanup`.

## Verification

1. Local dry run (`--target local`, ~20 users, short stages): setup, every call answering 2xx, nudges
   delivered, cleanup leaving zero `@ramp.loadtest.invalid` rows in `public.users` and no lists.
2. Cloud run only after the user raises the sign-in limit and says go. Afterwards: zero test rows
   left (`cleanup` reports the count), and the user resets the limit.
