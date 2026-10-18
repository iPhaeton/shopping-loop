-- Erasing sign-in history older than 12 months (task 30). The design is in
-- ai/tasks/30-sign-in-history-retention/implementation-log-step-1.md.
--
-- **What the sign-in history is.** GoTrue writes a row to `auth.audit_log_entries` for every sign-up,
-- code request, sign-in, sign-out, identity link and `user_metadata` change, and for every token
-- refresh — about once an hour while the app is open, with `jwt_expiry` at 3600. `payload` holds the
-- email (`actor_username`), `user_metadata.full_name` (`actor_name`, set only by Google or Apple) and,
-- for an identity link, the provider's account ID; `ip_address` and `created_at` sit beside it. GoTrue
-- never prunes the table, and it has no foreign key to `auth.users`, so `delete_account` leaves every
-- row behind. Without this function the rows would stay for ever. site/free/privacy.md describes all
-- of this to users; a new kind of row belongs there too.
--
-- **The 12 months is a public promise.** site/free/privacy.md and site/free/pl/privacy.md tell users
-- each record is erased 12 months after it is made, including after the account is gone. Changing the
-- default interval means changing both pages first.
--
-- **It depends on two privileges that are Supabase's to give.** `postgres`, which owns this function,
-- must hold DELETE on `auth.audit_log_entries` (owned by `supabase_auth_admin`) and must have
-- `rolbypassrls`, since RLS is on for the table — the same dependency `delete_account` names for
-- `auth.users`. A missing privilege does not stop this migration: plpgsql checks it only when the
-- function runs, so the failure shows up in `cron.job_run_details`, not in `db push`. Check both on
-- any new environment:
--   select has_table_privilege('postgres', 'auth.audit_log_entries', 'DELETE');
--   select rolbypassrls from pg_roles where rolname = 'postgres';
--
-- **No index on `created_at`, and none can be added.** Supabase refuses new objects in the `auth`
-- schema, and the table's two indexes are on `id` and `instance_id`. The nightly delete is a
-- sequential scan of the whole table; the 12 months bound it. `created_at` is nullable, and a row
-- without one would never be purged — GoTrue always sets it.
--
-- Modelled on `purge_deleted`, and split from its schedule (the next migration) for the same reason.

-- `<=`, not `<`: `now()` is frozen per transaction, so `<` would make the zero-interval call that
-- proves this function works a silent no-op.
create function public.purge_sign_in_history(p_older_than interval default interval '12 months')
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - p_older_than;
  n bigint;
begin
  with gone as (delete from auth.audit_log_entries where created_at <= cutoff returning 1)
  select count(*) into n from gone;

  return n;
end;
$$;

-- Nobody calls the purge from the app, so no client role keeps EXECUTE. `from public, anon` together,
-- because Supabase's default privileges put `anon` on a new function's ACL by name
-- (ai/kb/entries/supabase-default-grants-defeat-revokes.md). The scheduled job runs as `postgres`,
-- which owns the function, so this costs it nothing.
revoke execute on function public.purge_sign_in_history(interval) from public, anon, authenticated;
