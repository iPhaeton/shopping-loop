# Step 1 — implementation log (2026-11-23)

Done and verified on the local stack. Both migrations are applied locally. **Not pushed to cloud.**
Nothing in `src/` changed. The description files for steps 1 and 3 were edited to match what was
built, as listed below.

## Deviations from the description

The description was edited for each, so it now matches the code.

1. **`invite_by_email` returns `log_id uuid`, not `send`** (request 7, the user's answer before the
   build).
   - It is granted to `authenticated`, so anyone signed in can call it at
     `/rest/v1/rpc/invite_by_email` without the Edge Function. For a fresh address with no cap
     reached, `send` would have been false exactly when an account has the address, against D2.
   - `log_id` is the id of the `invitation_email_log` row, whose `emailed` holds the decision. Only
     the service role can read that row.
   - `invitation_email_log.id` is `uuid default gen_random_uuid()` rather than an identity, so the
     id counts nothing.
   - Step 3's description now reads `emailed` by `log_id` with `serviceClient()` inside `waitUntil`,
     and sends nothing if that read fails.
2. **No new index on `public.users (lower(email))`.** A unique one has existed since
   `20260907000000_list_sharing.sql:303` (`users_lower_idx`).
   - The description's `create index` built a duplicate, `users_lower_idx3`. It was found in the
     plan output and dropped, and the migration no longer creates it.
   - Because that index is unique, the account lookup is a plain
     `select … where lower(u.email) = normalised`, with no `order by … limit 1`.
3. **The claim locks first, then deletes, then claims.**
   - It locks every invited list `for no key update` in `id` order, as `delete_account` does. Then
     it runs `delete from email_invitations … where list_id = any(locked) returning e.*`, and claims
     only the rows that delete removed.
   - The description's loop (select, `create_invitation`, delete) had two faults:
     - **Racing a withdraw**, it claimed an invitation that O had just withdrawn. Reasoned, not
       run: the claim's insert needs only `for key share` on the list, which never waits for the
       withdraw's `for no key update`.
     - **Racing the inviter's `delete_account`**, it deadlocked. This was reproduced (see Races,
       DL-original): `40P01`, and the **account deletion** was the side aborted.
   - The deadlock's path: the address was invited to a shared list and to a list the inviter owns
     alone, the shared one first.
     1. Claiming the shared list's invitation takes `for key share` on the inviter's `auth.users`
        row, through the foreign key.
     2. The next claim waits for the sole list, which `delete_account` is deleting.
     3. `delete_account` then waits for that `auth.users` row.
4. **`purge-email-invitations` runs at `50 3 * * *`.**
   - 03:40, as the description first said, is `purge-sign-in-history`
     (`20261018000001_purge_sign_in_history_schedule.sql`).
   - 03:45 is `purge-ai-usage` on the AI-chat branches (`feat/ai-chat*`, `feat/chat-issue-14`),
     which is not on `main`.
   - So no two purges share a minute, whichever branch lands first.
5. **`npm test` fails on one test, as planned.**
   - The test is `serverMessages.test.ts` › "has every message it raises either mapped or listed
     as never shown". It reads the migrations, and it fails on exactly the two new pairs:
     `22023 that is not an email address` and `IE001 you can invite 10 people by email a day`.
   - Step 4 maps both (`description-step-4.md:37-42`).
   - They were not added to `notDisplayed`, because they are shown. Step 1's Verification now says
     this.

## Decisions beyond the description

- **`service_role` keeps EXECUTE on the internal functions** (`create_invitation`,
  `claim_email_invitations`, `purge_email_invitations`).
  - Each is revoked `from public, anon, authenticated`, the repo's form. Supabase's default
    privileges leave `service_role` on every new function, just as `purge_deleted` and
    `purge_notifications` have it today.
  - No client role can call them (measured below).
- **The claim trigger function's EXECUTE is revoked too.** A trigger needs no EXECUTE privilege to
  fire, and this way nobody can call it directly.
- **`create_invitation` has no session guard.** The claim runs inside GoTrue's insert, with no JWT.
  Every caller that has a JWT guards first. It never mentions `session_still_valid`, so the KB
  `verify:` awk does not count it.
- **`pending_invitations_of`** is a `union all` with an outer owner filter. Name invitations
  left-join `users`. `user_id` and `name` come through a `case` on `invited_email is null`.
- **Validation** treats `p_email` null, or longer than 254 characters after `lower(trim())`, as
  invalid. The regex is used as written: `\s` inside a bracket works in Postgres ARE.

## Apply

- `npx supabase migration up --local` refused with `LegacyMigrationMissingLocalError`. The local
  database carries three migrations from the AI-chat branches that `main` lacks:
  `20261027000000 ai_usage`, `20261027000001 purge_ai_usage_schedule` and
  `20261109000000 name_length`.
- **The user chose** to run each file through `psql` (`docker exec -i supabase_db_shopping-list
  psql`), in one transaction, and to insert its row into `supabase_migrations.schema_migrations`
  (`version`, `name`, `statements = '{}'`).
  - The chat rows were left as they are, so `migration up` on those branches still works.
  - `migration repair` was not used.
- The file was edited after it was applied: the duplicate index came out, the lookup lost its
  `limit 1`, a revoke went onto one line, and comments changed. The live database was brought in
  line by `drop index users_lower_idx3` and by reloading `invite_by_email`.
- **The final file was then run from scratch inside one transaction:** drop what it creates, run
  it, check, roll back. All 7 functions were created, and the `users` indexes were the 4 from
  before.

## Fixture

- Accounts `t47o`, `t47p`, `t47x` and `t47i` (`@example.test`) were made with GoTrue's admin API:
  `POST /auth/v1/admin/users`, `generate_link` type `magiclink`, then `POST /auth/v1/verify` with
  `email_otp`. That avoids the local `email_sent = 2/h` limit. The session's `session_id` came from
  the access token.
  - Their names are `T47 Owner`, `T47 Coowner`, `T47 Stranger` and `T47 Invitee`.
- Lists:
  - L `47000000-…000a`: O and P are owners;
  - L2 `47000000-…000b`: O alone.
- `delete_account` races used throwaway owners `t47d1` through `t47d4`, each with a list co-owned
  by P and a list of their own.
- The harness was task 28's:
  - a psql variable per account runs a `DO` block that sets `request.jwt.claims`
    (`sub`, `role`, `session_id`), then `set local role authenticated`;
  - `ON_ERROR_ROLLBACK on`;
  - every case ran in `begin … rollback` unless it is marked otherwise.
- **The local database holds 44 users, not 1M.** The load-test users are gone, so the plan check
  seeded its own (Plans).

## Cases

`emailed` means the `invitation_email_log` row for the returned `log_id`.

| case | seen |
|---|---|
| O invites `  T47I@EXAMPLE.TEST ` (I exists) | `list_invitations` row to I, `invited_email` = `t47i@example.test`, not suppressed. I gets a `list_invitation` from O. One log row, `emailed` f. `pending_invitations_of` gives `user_id` and `name` null with the address for O and for P, and 0 rows for X |
| I blocks O, then O invites I's address | suppressed, 0 notifications, `emailed` f; still listed for O with the address |
| O invites `New47@Example.TEST` | `email_invitations` row `new47@example.test`, writer. `address_hash` `3e0515df…5bdeff` = `shasum -a 256` of the lowercased address. One log row, `emailed` t, same hash. `list/changed` with `source` `email_invitations`, op `INSERT`, to O and to P |
| the same address again (other case), same list | `22023 they have already been invited`; log rows still 1. The same for I's address invited twice (log 2, from the first call only) |
| P's address | `22023 they already have this list` |
| `T47o@Example.Test` | `22023 you already have this list` |
| `a@b`, `no-at-sign`, 255 characters, `two words@…`, `a@@…`, null, `''` | each `22023 that is not an email address`; 254 characters accepted |
| X invites; O invites to a binned L2 | `42501 only an owner…`; `P0002 this list is in the bin` |
| O's 11th address within 24 h | `IE001 you can invite 10 people by email a day`. Log 10→10 and invitations 10→10, so nothing was written. With one row moved back to 24 h 1 s, the 11th succeeds |
| 4th to one address in 7 days, across lists and inviters | Seeded log rows for the hash: X at 6 d 23 h and P at 2 d (emailed), one at 8 d, and one not emailed. The 3rd invite has `emailed` t; the 4th, to another list, is saved with `emailed` f |
| overall cap | With 29 emailed rows in 24 h (plus 50 at 25 h and 50 not emailed): fresh address `daily_cap_reached` f and `emailed` t; I's address `daily_cap_reached` f and `emailed` f. With 30: both `daily_cap_reached` t, both saved, `emailed` f |
| the hash in `email_opt_outs` | saved, `emailed` f |
| **a direct call** (request 7): I's address and `fresh47@…` | both rows have exactly `log_id` (uuid), `daily_cap_reached` f, `address`, `address_hash` and `inviter_name` `T47 Owner`; nothing differs in kind |
| **the claim through GoTrue** (committed) | O invited `ClaimNew47@Example.Test` to L, and the row was backdated 2 days. `POST /auth/v1/otp` `{create_user: true}` gave 200. The account existed at once. Its `list_invitations` row has `invited_email` set and the original `created_at`; the notification's `created_at` is the same; the `email_invitations` row is gone. After verifying the Mailpit code, `my_notifications` over REST shows `list_invitation` from `T47 Owner`, `available` true, dated 2 days ago. `accept_invitation` gave 200 and the account became a writer. O got `invitation_accepted` with the new account as actor |
| the claim, mixed case | `Mixed47@Example.Test` was invited; a code was requested for `mIXED47@example.TEST`. Claimed, with the original date |
| the claim, L2 binned / O demoted on L first (`auth.users` insert, rolled back) | both claimed; `my_notifications` `available` f for each |
| **a claim that fails** | `check (false) not valid` on `list_invitations`, then an `auth.users` insert. `WARNING: claim_email_invitations: 23514 …`. The account and its `public.users` row exist, the `email_invitations` row is still there, and 0 rows were claimed |
| withdraw | O withdraws one: gone, with a `DELETE` broadcast to O and to P. P withdraws one: gone. X tries: `P0002`, row kept. Twice, or an unknown id: `P0002` |
| O withdraws a claimed invitation | the `list_invitations` row and its notification are gone (1/1 → 0/0) |
| `delete_account` of O | before: 2 address invitations and 3 log rows from O, plus an address invitation to I. After: 0, the 3 log rows have a null `inviter_id`, I's invitation is gone by cascade, and L stays (P owns it) |
| purge | Rows dated at exactly 30 days and 29 d 23 h, and a log row at exactly 7 days. The defaults purged 1 and 1 (`<=` takes the exact boundary); `('0 seconds','0 seconds')` purged 3 and 3, leaving both tables empty |
| grants | `anon`: `permission denied for function invite_by_email`. `authenticated`: denied on `create_invitation`, `purge_email_invitations` and `claim_email_invitations`, and on selecting each of the three tables. `has_table_privilege` select/insert is f for anon and authenticated on all three. RLS is on for all three |
| a revoked `session_id` | `42501 this device has been signed out`; nothing written |
| `invite_to_list` | Success: `invited_email` null, dated `now()`, notification sent, the name listed with `email` null. Then: `22023 already invited` (also by address after a name invitation), `22023 you already have this list`, `22023 they already have`, `P0002 that account no longer exists`, `42501` for X, `P0002` binned, suppressed with 0 notifications when blocked, `42501` for a revoked session. `accept_invitation` still works, and O gets `invitation_accepted` |

## Races

Two `psql` sessions. A holds its transaction for 3 s, and B starts 1 s later (0.5 s for DL). Each
claim is an `auth.users` insert, which fires the same trigger as GoTrue's.

| race | seen |
|---|---|
| R1a: O withdraws, then the account is created | B waited until A committed (ending 3 ms after A). Account created, nothing claimed, `email_invitations` row gone |
| R1b: account created, then O withdraws | B waited, then `P0002 this invitation is no longer open`. The claimed invitation stands, on L |
| R2a: D1 `delete_account`, then the account is created | B waited. Account created, nothing claimed or left over |
| R2b: account created, then D2 `delete_account` | B waited for A's list locks, then succeeded; the cascade took the claimed invitations. No `40P01` |
| R3: two `invite_by_email` calls for one address and list | B waited on the unique key, then `22023 they have already been invited`. One log row |
| **DL-original**: the description's claim body, and a test-only `after delete` trigger on `lists` sleeping 2 s on the sole list, which pauses `delete_account` between deleting lists and deleting the account | **`40P01 deadlock detected`, with `delete_account` (A) aborted**. The claim then claimed both invitations, and the inviter's account still exists |
| **DL-new**: the same with the migration's claim | B waited (ending 3 ms after A). `delete_account` succeeded, the account was created, and nothing was claimed or left over |

The test trigger and its function were dropped, and the migration's claim was restored and checked
(`prosrc` locks lists). The R1a claim behaviour of the description's body was reasoned (deviation 3)
and not run.

## Plans

Seeded under `session_replication_role = replica`, then `analyze`d: 1,000,000 `public.users` rows,
5,000 log rows over 7 days (1,679 emailed) and 3,000 `email_invitations`. Inner plans came from
auto_explain (`log_nested_statements`, `log_level = notice`, `log_analyze`, `log_buffers`,
`log_min_duration = 0`).

| lookup | plan |
|---|---|
| own address, `id = caller and lower(email) = …` | Index Scan `users_lower_idx` (the existing unique one), 0.10 ms |
| account lookup, `lower(email) = …` | Index Scan `users_lower_idx`, 0.004–0.013 ms |
| inviter cap | Index Only Scan `(inviter_id, created_at)`, 0.09 ms |
| overall cap | Index Only Scan `(created_at) where emailed`, 492 rows, 0.30 ms |
| per-address cap | Index Only Scan `(email_hash, created_at) where emailed`, 0.05 ms |
| opt-out | Index Only Scan `email_opt_outs_pkey`, 0.05 ms |
| the claim's lock query and its delete | Index Scan `email_invitations_email_idx` in both |
| `invite_by_email`, whole call | 2.5 ms |

- In the call measured, the `send :=` expression short-circuited, because the seed put the
  overall count past 30. That is why the per-address and opt-out rows above were explained
  directly.
- The seed was deleted under `replica` and re-analyzed.

## Through `/rest/v1/rpc/invite_by_email` (real access tokens)

| call | HTTP | body |
|---|---|---|
| success, fresh address | 200 | `[{"log_id":"…","daily_cap_reached":false,"address":"rest47@example.test","address_hash":"bc50…","inviter_name":"T47 Owner"}]` |
| success, I's address | 200 | the same shape |
| `22023` | 400 | `{"code":"22023",…,"message":"they have already been invited"}` |
| `42501` (X) | 403 | `only an owner can invite people to this list` |
| `P0002` (binned) | **500** | `this list is in the bin`, as task 28's `P0002`s answer |
| `IE001` | 400 | `you can invite 10 people by email a day` |
| anon key only | 401 | `permission denied for function invite_by_email` |
| `GET /rest/v1/invitation_email_log` as O | 403 | `permission denied for table invitation_email_log` |

## GoTrue, as found

- **GoTrue lowercases `auth.users.email`.** A code requested for `mIXED47@example.TEST` stored
  `mixed47@example.test`. With the unique `lower(email)` index, one address can never name two
  accounts.
- **Locally, a code request for a new address signs up, confirms and logs in on the server before
  any code is verified.**
  - The audit rows are `user_signedup`, then `login`, then `user_recovery_requested`.
    `email_confirmed_at` and an `auth.sessions` row exist straight away.
  - This is `[auth.email] enable_confirmations = false`. The requester gets only `200 {}`, so
    the claim's safety argument holds.
  - Staging was not checked.

## The shipped app (web, local stack)

- `.env` leaves `EXPO_PUBLIC_SUPABASE_TARGET` commented out, so the browser used local. Nothing was
  on 8081. The run was `npm run web` at 390×844, and the simulator was not used.
- Signed in as `t47o` (code from Mailpit) on a new list `T47 Web` holding only name invitations:
  1. Searching `T47 Inv` suggested `T47 Invitee`.
  2. **Invite** listed it under *Invited*: "T47 Invitee · Invited just now · Writer".
  3. **Withdraw**, then confirm, removed it.
- Screenshots: `.playwright-mcp/t47-web-invited.png`, `t47-web-withdrawn.png` (the confirm) and
  `t47-web-after-withdraw.png`.
- Metro is stopped.

## Repo checks

- `npm run typecheck` passes.
- `npm test`: 52 of 53 suites, 1228 of 1229 tests. The one failure is deviation 5.
  - A first run showed 12 failing suites. A rerun showed only the drift test, so the 12 were
    flaky.
- `npm run kb:audit`: 2 errors.
  - **`session-still-valid-guards-writes`**: expected, since there are now nineteen guarded RPCs.
  - **`native-build-toolchain`**: its `command -v pod` fails in this shell, where `pod` is not on
    PATH. That is environment only, not this step.
  - **`supabase-default-grants-defeat-revokes`** failed first, because the `create_invitation`
    revoke was split over two lines and its check wants `from public, anon` on the
    `revoke execute` line. Joining it onto one line fixed it.

## Problems hit (harness only)

- `npx` is on PATH only after `source ~/.nvm/nvm.sh && nvm use 24`, and `psql` is not installed:
  use `docker exec -i supabase_db_shopping-list psql -U postgres`.
- Docker Desktop was down, and `open -a Docker` brought it up in about 6 s. The stack's
  `edge_runtime`, `pooler` and `imgproxy` were stopped, and step 1 needs none of them.
- In a definer function's auto_explain output, a short-circuited `and` shows no subplans. Explain
  the arms directly.
- Playwright may only write screenshots under the repo, so they went to `.playwright-mcp/` (git
  ignored).

## State left

- **Local database:**
  - both migrations applied and recorded;
  - accounts `t47o`/`p`/`x`/`i`, `claimnew47` (now a writer on L), `mixed47` (an invitation
    pending on L2), `race-*` and `dl-*`; `t47d1`, `t47d2` and `t47d4` were deleted, and `t47d3`
    survived DL-original;
  - lists `T47 L`, `T47 L2`, `T47 Web` and the D lists that remain;
  - address invitations `race-dup` and `rest47` on L, and I's address invitation on L2;
  - 13 log rows;
  - a 03:50 cron job.
- The chat branches' three migration rows are untouched.
- Mailpit keeps the sign-in mails.

## For step 3

- Read `emailed` by `log_id` with `serviceClient()`; the RPC never says whether to send.
- `P0002` arrives as HTTP 500 and `IE001` as 400. Pass them through unchanged, as described.

## For step 5 (staging)

- `on_auth_user_created_claim_invitations` is a new trigger on `auth.users`. Supabase restricts new
  objects in `auth` (see `20261018000000_purge_sign_in_history.sql`). Triggers on `auth.users` are
  the documented exception, and `on_auth_user_created` is one, but confirm the push accepts it.
- Check whether staging's GoTrue also confirms and opens a session at code request (local does,
  under `enable_confirmations = false`).

## KB candidates

| entry | change |
|---|---|
| session-still-valid-guards-writes | `invite_by_email` is guarded: **nineteen** in all. `invite_to_list` and `withdraw_invitation` were replaced and are still guarded. `create_invitation` has no guard on purpose (the claim runs with no JWT) and never mentions `session_still_valid`. Add `public.invite_by_email` to the `verify:` set; the `= 3` line count still holds |
| realtime-is-a-nudge-to-a-per-user-inbox | `notify_list_members` runs on a fifth table, `email_invitations` (`notify_on_email_invitation_change`), unchanged. An address invitation's insert, withdraw and claim nudge every member with `source` `email_invitations` |
| list-data-scoped-by-rls | Three more RPC-only tables: `email_invitations`, `invitation_email_log` and `email_opt_outs`. Each has RLS on, no policy, and no `anon`/`authenticated` grant (measured). `email_opt_outs` is written only by the service role. The claim and `withdraw_invitation` lock the list `for no key update` first, and the claim locks all its lists in id order, like `delete_account` |
| deletion-is-a-tombstone | A fourth nightly hard delete, `purge_email_invitations` at **03:50**: address invitations at 30 days, the cap log at 7. Opt-outs are never purged. A claimed invitation keeps its original `created_at`, so `purge_notifications` ends it on the same day |
| supabase-local-stack | The local database may carry migration rows from other branches (now the three AI-chat ones), and then `migration up --local` refuses with `LegacyMigrationMissingLocalError`. Apply a file with `psql` in one transaction and insert its `schema_migrations` row, leaving the other rows alone. The 1M load-test users are gone (44 users on 2026-11-23). `psql` is not installed; use `docker exec`. Locally, a code request for a new address signs up, confirms and logs in on the server (`enable_confirmations = false`) |
| new candidate | **The claim fires at code request**, inside GoTrue's insert into `auth.users`. So it swallows its own errors (`exception when others`, a warning), and a sign-up never fails on it. It matches `lower(email)` exactly; GoTrue lowercases addresses, and `public.users (lower(email))` is unique. It locks lists first, because claiming without that lock deadlocked with the inviter's `delete_account` (`40P01`, reproduced) |
| new candidate | **`invite_by_email` never returns its send decision** (D2, request 7). Its grant to `authenticated` makes it callable directly over REST, so the answer has the same shape for every address. The decision sits in `invitation_email_log.emailed`, which only the service role reads, under a random uuid `log_id` |
| server-messages-recognised-on-the-phone (or wherever the drift test is described) | Between task 47 steps 1 and 4, the drift test in `serverMessages.test.ts` fails on exactly `22023 that is not an email address` and `IE001 you can invite 10 people by email a day`; step 4 maps them |
| scope-boundaries | nothing yet; step 4 brings the scope change |
