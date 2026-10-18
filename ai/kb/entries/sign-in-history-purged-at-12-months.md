---
id: sign-in-history-purged-at-12-months
title: GoTrue's sign-in history (`auth.audit_log_entries`) outlives account deletion and goes only by age — a nightly purge at 12 months, a period and a row content the privacy pages promise
type: decision
status: current
tags: [supabase, postgres, auth, privacy, deletion, site]
sources: [ai/tasks/30-sign-in-history-retention/implementation-log-step-1.md, supabase/migrations/20261018000000_purge_sign_in_history.sql, supabase/migrations/20261018000001_purge_sign_in_history_schedule.sql, site/free/privacy.md, site/free/pl/privacy.md]
last_verified: 2026-10-18
verify: m=supabase/migrations/20261018000000_purge_sign_in_history.sql && grep -q "purge_sign_in_history(p_older_than interval default interval '12 months')" $m && grep -q 'where created_at <= cutoff' $m && ! grep -q 'cron.schedule' $m && grep -q 'revoke execute on function public.purge_sign_in_history(interval) from public, anon, authenticated' $m && grep -q "cron.schedule('purge-sign-in-history', '40 3 \* \* \*'" supabase/migrations/20261018000001_purge_sign_in_history_schedule.sql && test "$(grep -rl 'audit_log_entries' supabase/migrations | grep -v _purge_sign_in_history)" = '' && grep -q 'Sign-in history:\*\* 12 months' site/free/privacy.md && grep -q 'Historia logowania:\*\* 12 miesięcy' site/free/pl/privacy.md
indexed: false
related: [deletion-is-a-tombstone, delete-account-locks-then-removes-sole-owned-lists, supabase-default-grants-defeat-revokes, supabase-local-stack]
---

**GoTrue never prunes its sign-in history, and deleting an account leaves it.** GoTrue writes a row
to `auth.audit_log_entries` for every sign-up, code request, sign-in, sign-out, identity link,
`updateUser` and hourly token refresh, carrying the email, the Google/Apple name and, on an identity
link, the provider's account ID. The table has no foreign key to `auth.users`, and `delete_account()`
deletes by SQL, so GoTrue logs nothing for it and every earlier row of the departed account stays.

**The user chose to keep the table and bound it, not to stop GoTrue writing it.**
`purge_sign_in_history(interval default '12 months')`, job `purge-sign-in-history` at **03:40 GMT**
([the migration](../../../supabase/migrations/20261018000000_purge_sign_in_history.sql), its schedule
[split off](../../../supabase/migrations/20261018000001_purge_sign_in_history_schedule.sql)), is built
exactly like `purge_deleted` ([deletion-is-a-tombstone](deletion-is-a-tombstone.md)): `<=` cutoff,
interval parameter so `'0 seconds'` tests it, count returned, owned by `postgres` with no client
EXECUTE. It goes by age only — do not add these rows to `delete_account`, and do not read "the
account is deleted" as "every trace of it is gone"; the privacy pages say so explicitly.

**The 12 months, and what a row holds, are public promises.** `site/free/privacy.md` and
`site/free/pl/privacy.md` state the period and list the row's contents. Changing the default
interval, or a GoTrue upgrade that logs a new kind of row, means changing both pages first; the
`verify:` ties the pages to the default. `site/`'s paid-app set was not touched by task 30.

**It rests on two privileges only Supabase can give.** `postgres` must hold DELETE on
`auth.audit_log_entries` (owned by `supabase_auth_admin`) and bypass its RLS — both true locally,
measured 2026-10-18, and unverified on cloud, where neither migration was pushed then. A refusal
does not fail `db push`, because plpgsql resolves the table only when it runs: it lands silently in
`cron.job_run_details`, so check that the day after a push. No `created_at` index can be added —
Supabase refuses new objects in `auth` — so the delete is a sequential scan, bounded by the 12 months.

**A local count says nothing about cloud's IPs.** Locally GoTrue sits behind Kong and almost never
sees a client IP (3 of 21,510 rows had one); cloud is unmeasured, so the privacy pages keep claiming
the IP address — saying too much is the safe direction.
