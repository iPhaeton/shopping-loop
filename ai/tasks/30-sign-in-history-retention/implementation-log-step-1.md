# Step 1 — implementation log (2026-10-18)

No description file. The request came straight from chat, as task 15's did: "Erase entries older than 12
months with a nightly job." It followed a privacy-policy review in the same session. That review found
`auth.audit_log_entries` (GoTrue's sign-in history) is never pruned and survives account deletion, and
`site/free/privacy.md` had just been made to say "with no time limit". The user chose to keep the table
and bound it at 12 months rather than stop GoTrue writing it.

## What changed

| File | Content |
|---|---|
| `supabase/migrations/20261018000000_purge_sign_in_history.sql` | `public.purge_sign_in_history(p_older_than interval default '12 months') returns bigint`: `security definer`, `search_path = ''`, deletes `auth.audit_log_entries where created_at <= now() - p_older_than` and returns the count. `revoke execute … from public, anon, authenticated` |
| `supabase/migrations/20261018000001_purge_sign_in_history_schedule.sql` | `cron.schedule('purge-sign-in-history', '40 3 * * *', 'select public.purge_sign_in_history()')` only |
| `site/free/privacy.md`, `site/free/pl/privacy.md` | "Sign-in history" description corrected to what the rows hold (below). Retention bullet: "with no time limit" → 12 months, each record erased 12 months after it's made, kept past account deletion until then |

## Decisions

- **Modelled on `purge_deleted` / `purge_notifications`.** Interval parameter (so `'0 seconds'` tests it),
  `<=` (frozen `now()`), count returned, owned by `postgres`, no client grant, schedule in its own file (a
  refused `cron.schedule` rolls back only that file).
- **03:40 GMT**, five minutes after `purge-notifications` (03:35) and ten after `purge-deleted` (03:30).
- **Function in `public`, not raw SQL in the cron command.** It's testable, runnable by hand, and follows
  the existing pair. It isn't reachable through PostgREST: no `anon` or `authenticated` EXECUTE.
- **No `created_at` index.** Supabase refuses new objects in `auth`. Existing indexes: `audit_log_entries_pkey
  (id)`, `audit_logs_instance_id_idx (instance_id)`. The delete is a sequential scan, bounded by the 12 months.
- **A missing DELETE privilege on cloud would not wedge `db push`.** plpgsql resolves the table at run time,
  so the failure would land in `cron.job_run_details`. Only the schedule file could be refused at push
  (pg_cron), as with the earlier schedules.
- **Account deletion still leaves the rows.** Not asked for; the policy says so explicitly.

## What the rows hold (local stack, measured)

21,510 rows, oldest 2026-09-23, so nothing local is near 12 months. One `payload` per action:

| `payload->>'action'` | rows | notes |
|---|---|---|
| `user_signedup` | 10,166 | `traits.provider` |
| `user_deleted` | 10,000 | actor `service_role`, `traits.user_email` — the 1M-seed cleanup through the admin API. `delete_account()` deletes by SQL, so GoTrue logs nothing for it |
| `login` | 446 | |
| `user_recovery_requested` | 312 | OTP code request for an existing user |
| `token_refreshed` / `token_revoked` | 205 / 204 | hourly with `jwt_expiry` 3600 |
| `logout` | 102 | |
| `user_modified` | 68 | every `updateUser` (`saveUserMetadata`: `locale`, Apple's `full_name`) |
| `user_confirmation_requested` | 4 | |
| `identity_linked` | 3 | `traits.provider`, `traits.provider_id` (the Google/Apple account ID) |

- `actor_username` is the email.
- `actor_name` is `user_metadata.full_name`, which only Google (GoTrue's claim) or Apple
  (`appleSignIn.ts` → `saveUserMetadata({ full_name })`) sets.
- `created_at` is never null (0 of 21,510).
- **`ip_address` is filled on 3 of 21,510 rows locally**, all `identity_linked` (`192.168.65.1`, the Docker
  host). Locally GoTrue sits behind Kong and mostly gets no client IP. Cloud is unmeasured. The policy keeps
  claiming the IP, since saying too much is the safe direction.

The privacy pages' "Sign-in history" paragraph had said sign-up, sign-in, sign-out and refresh, with email,
IP and time. It now adds code requests, connecting Google/Apple, changes to the details stored with the
account (e.g. app language), the Google/Apple name, and the provider account ID.

## Apply and read-back (local)

`npx supabase migration up --local` applied both files. Docker had been down and was started first.

- `has_table_privilege('postgres','auth.audit_log_entries','DELETE')` t. `rolbypassrls` t. RLS is on for the
  table, and its owner is `supabase_auth_admin`.
- `proacl` = `{postgres=X/postgres,service_role=X/postgres}`, owner `postgres`, `prosecdef` t.
- `cron.job`: `purge-deleted 30 3`, `purge-notifications 35 3`, `purge-sign-in-history 40 3`, all user `postgres`.
- Inside `begin … rollback`:
  - inserted synthetic rows aged 13, exactly 12 and 11 months;
  - the default call returned 2, leaving only the 11-month row, and the total went 21,510 + 3 → 21,511, so
    no real row was touched;
  - `interval '0 seconds'` returned 21,511 and emptied the table;
  - after rollback the total was 21,510.
- `set role anon` and `set role authenticated`: `permission denied for function purge_sign_in_history`.
- No app code changed, so jest and typecheck were not run.

## Not done / state left

- **Not pushed to cloud.** It's the user's call, and cloud is already behind by several migrations. Before
  pushing, run in the dashboard SQL editor:
  `select has_table_privilege('postgres','auth.audit_log_entries','DELETE'), (select rolbypassrls from pg_roles
  where rolname='postgres'), count(*), count(*) filter (where ip_address <> ''), min(created_at) from
  auth.audit_log_entries;`
  The day after the push, check `cron.job_run_details` for `purge-sign-in-history`.
- The local stack is left running with both migrations applied.
- `site/` (the paid set) is untouched. `site/free` "Last updated" is still `[[TODO: publication date]]`, and
  the pages are not live yet.

## KB candidates

| Entry | Fact |
|---|---|
| deletion-is-a-tombstone | A third nightly hard delete: `purge_sign_in_history(interval default 12 months)` at 03:40 GMT (`purge-sign-in-history`), deleting `auth.audit_log_entries` by `created_at <=` cutoff. Those rows are GoTrue's, never tombstoned, and outlive `delete_account` (no FK to `auth.users`); they go only by age |
| (new or existing site/privacy entry) | The 12 months, and what a sign-in history row holds, are public promises in `site/free/privacy.md` + `pl/privacy.md`. Changing the interval, or a GoTrue change that adds kinds of row, means changing both pages |
| supabase-local-stack or delete_account's | `postgres` holds DELETE on `auth.audit_log_entries` and bypasses its RLS (local, measured 2026-10-18; cloud unverified). Local rows mostly carry no `ip_address` because of Kong |
