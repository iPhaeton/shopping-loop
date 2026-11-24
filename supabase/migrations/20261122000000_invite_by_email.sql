-- Invitations by email address (task 47 step 1). An owner may invite an address. If an account has
-- it, the result is an ordinary invitation, in-app only. If none does, the invitation waits in
-- `email_invitations` until an account with that exact address is created, and step 3's Edge
-- Function may email the address. The design and its decisions D1–D10 are in
-- ai/tasks/47-invite-by-email/description-step-1.md.
--
-- **The database only.** The shipped app calls none of the new functions. `pending_invitations_of`
-- keeps its columns and their order, with `email` added last, so the shipped app's read still works.
--
-- **D2: the inviter can never tell whether an address has an account, or whether an email went
-- out.** Every answer `invite_by_email` gives is shaped the same either way. It never returns its
-- decision to send: it is granted to `authenticated`, so anyone signed in can call it directly at
-- /rest/v1/rpc/invite_by_email. It returns the id of the log row that records the decision, and
-- only the service role can read that row. The one exception is `daily_cap_reached`, computed
-- before the account lookup from the overall count alone.
--
-- **Normalising.** The address is `lower(trim(p_email))`, and its hash is
-- `sha256(convert_to(address, 'UTF8'))`. Every table here holds one or the other in that form, and
-- the account side is matched on `lower(email)` too.
--
-- **The tables are RPC-only**, like task 28's: RLS on, no policy, grants revoked from `anon` and
-- `authenticated` (ai/kb/entries/supabase-default-grants-defeat-revokes.md). `email_opt_outs` is
-- written by step 3's `invite-email-opt-out` function with the service role, and read only here.
--
-- **Lock order: the list, then its rows**, as in 20261008000000_invitations.sql. The claim and the
-- withdraw both lock the list `for no key update` before they touch an address invitation.

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- An invitation to an address no account has yet (D1). Claimed, that is moved into
-- `list_invitations`, when an account with this exact address is created. Purged 30 days after it
-- was sent (D7).
create table public.email_invitations (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists on delete cascade,
  inviter_id uuid not null references auth.users on delete cascade,
  email text not null check (email = lower(email)),
  role public.list_role not null,
  created_at timestamptz not null default now(),
  -- "They have already been invited", through `on conflict`. Its prefix serves `list_id`.
  unique (list_id, email)
);

-- The claim's lookup.
create index on public.email_invitations (email);

-- Set on every invitation that came from an address, whether it went straight to an existing account
-- or was claimed later. Sharing shows it in place of the name (D2).
alter table public.list_invitations add column invited_email text;

-- One row per successful `invite_by_email` call, for D3's three caps. It holds the address's hash,
-- never the address. `on delete set null`, so deleting an account does not lower the per-address or
-- overall counts. Purged at 7 days, the longest window a cap reads.
--
-- `id` is what `invite_by_email` returns, so it is random: a sequence would count every invitation
-- anyone has sent. `emailed` is whether step 3's function is to send. Only the service role reads it.
create table public.invitation_email_log (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid references auth.users on delete set null,
  email_hash bytea not null,
  emailed boolean not null,
  created_at timestamptz not null default now()
);

-- The three caps: per inviter, per address, and overall.
create index on public.invitation_email_log (inviter_id, created_at);
create index on public.invitation_email_log (email_hash, created_at) where emailed;
create index on public.invitation_email_log (created_at) where emailed;

-- D8. An address that asked never to be emailed an invitation again. Its invitations are still saved
-- and claimable. Only the hash is kept, and it is never purged, so that the opt-out keeps working.
create table public.email_opt_outs (
  email_hash bytea primary key,
  created_at timestamptz not null default now()
);

-- `invite_by_email`'s account lookup and own-address check need no new index: the unique index on
-- `public.users (lower(email))` from 20260907000000_list_sharing.sql serves both, and its uniqueness
-- means one address names at most one account.

alter table public.email_invitations enable row level security;
alter table public.invitation_email_log enable row level security;
alter table public.email_opt_outs enable row level security;
revoke all on public.email_invitations, public.invitation_email_log, public.email_opt_outs
  from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- The shared insert
-- ---------------------------------------------------------------------------------------------

-- The tail of `invite_to_list`, shared by it, by `invite_by_email`'s existing-account branch and by
-- the claim. Returns the new invitation's id, or null when an open invitation already exists. The
-- caller raises that refusal; the claim cannot meet it, since its account is new.
--
-- `p_created_at` dates the invitation and its notification. A claim passes the address invitation's
-- own date, so it expires on the day it would have, and its card shows a true age. The unblock's
-- restored notifications set that precedent (20261009100000_unblock_restores_invitations.sql).
--
-- No session check: the claim runs inside GoTrue's insert of the account, with no JWT. Every caller
-- with a JWT has checked the session first. It is internal, and nobody may call it directly.
create function public.create_invitation(
  p_list_id uuid,
  p_inviter_id uuid,
  p_invitee_id uuid,
  p_role public.list_role,
  p_invited_email text,
  p_created_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  blocked boolean;
  invitation uuid;
begin
  blocked := exists (
    select 1 from public.user_blocks b
     where b.blocker_id = p_invitee_id and b.blocked_id = p_inviter_id
  );

  insert into public.list_invitations (list_id, inviter_id, invitee_id, role, suppressed, invited_email, created_at)
  values (p_list_id, p_inviter_id, p_invitee_id, p_role, blocked, p_invited_email, p_created_at)
  on conflict (list_id, invitee_id) where status = 'pending' do nothing
  returning id into invitation;

  if invitation is not null and not blocked then
    insert into public.notifications (recipient_id, kind, actor_id, list_id, invitation_id, created_at)
    values (p_invitee_id, 'list_invitation', p_inviter_id, p_list_id, invitation, p_created_at);
  end if;

  return invitation;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Writes
-- ---------------------------------------------------------------------------------------------

-- Unchanged in behaviour, refusals and their order. Its tail is now `create_invitation`.
create or replace function public.invite_to_list(p_list_id uuid, p_user_id uuid, p_role public.list_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.session_still_valid() then
    raise exception using errcode = '42501', message = 'this device has been signed out';
  end if;

  if not exists (
    select 1 from public.list_members m
     where m.list_id = p_list_id and m.user_id = (select auth.uid()) and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'only an owner can invite people to this list';
  end if;

  if exists (select 1 from public.lists l where l.id = p_list_id and l.deleted_at is not null) then
    raise exception using errcode = 'P0002', message = 'this list is in the bin';
  end if;

  if p_user_id = (select auth.uid()) then
    raise exception using errcode = '22023', message = 'you already have this list';
  end if;

  if not exists (select 1 from public.users u where u.id = p_user_id) then
    raise exception using errcode = 'P0002', message = 'that account no longer exists';
  end if;

  if exists (
    select 1 from public.list_members m where m.list_id = p_list_id and m.user_id = p_user_id
  ) then
    raise exception using errcode = '22023', message = 'they already have this list';
  end if;

  if public.create_invitation(p_list_id, (select auth.uid()), p_user_id, p_role, null, now()) is null then
    raise exception using errcode = '22023', message = 'they have already been invited';
  end if;
end;
$$;

-- Invites an address (D1). Raises its refusals in the order written, the first that applies.
--
-- **Every refusal is independent of whether the address has an account**, except
-- `they already have this list`. That one tells an owner only what their co-members' addresses, which
-- `list_members_of` returns, already tell them. A probe through `they have already been invited` is
-- D10a, accepted.
--
-- **The caps (D3), each over a rolling window.** 10 addresses per inviter in 24 hours is refused with
-- `IE001` and writes nothing, the log included, so a refused call does not use up the quota. 3 emails
-- per address in 7 days, and 30 emails overall in 24 hours, only stop the email: the invitation is
-- saved. Concurrent calls can overshoot each cap by the number in flight, as task 23's list limits
-- can. `IE001` is this table's `LM001`.
--
-- **No list lock**, as for `invite_to_list`: inviting changes no ownership. Two calls for one address
-- and list are settled by the unique key: the second waits for the first, then finds the conflict.
--
-- **The answer is shaped the same in both branches.** `log_id` is the decision's row, not the
-- decision. `address` and `address_hash` are the caller's own input, normalised, and `inviter_name`
-- is their own name. Step 3's function needs all four to send.
create function public.invite_by_email(p_list_id uuid, p_email text, p_role public.list_role)
returns table (log_id uuid, daily_cap_reached boolean, address text, address_hash text, inviter_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  normalised text := lower(trim(p_email));
  hash bytea;
  capped boolean;
  invitee uuid;
  send boolean := false;
  inserted uuid;
  logged uuid;
begin
  if not public.session_still_valid() then
    raise exception using errcode = '42501', message = 'this device has been signed out';
  end if;

  if not exists (
    select 1 from public.list_members m
     where m.list_id = p_list_id and m.user_id = caller and m.role = 'owner'
  ) then
    raise exception using errcode = '42501', message = 'only an owner can invite people to this list';
  end if;

  if exists (select 1 from public.lists l where l.id = p_list_id and l.deleted_at is not null) then
    raise exception using errcode = 'P0002', message = 'this list is in the bin';
  end if;

  -- The one validity rule. Step 4's client check accepts exactly this set.
  if normalised is null
     or length(normalised) > 254
     or normalised !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception using errcode = '22023', message = 'that is not an email address';
  end if;

  hash := sha256(convert_to(normalised, 'UTF8'));

  if exists (select 1 from public.users u where u.id = caller and lower(u.email) = normalised) then
    raise exception using errcode = '22023', message = 'you already have this list';
  end if;

  if (select count(*) from public.invitation_email_log g
       where g.inviter_id = caller and g.created_at > now() - interval '24 hours') >= 10 then
    raise exception using errcode = 'IE001', message = 'you can invite 10 people by email a day';
  end if;

  -- Before the account lookup, for both branches, so its value never depends on the account (D2).
  capped := (select count(*) from public.invitation_email_log g
              where g.emailed and g.created_at > now() - interval '24 hours') >= 30;

  -- At most one row: `public.users (lower(email))` is unique.
  select u.id into invitee from public.users u where lower(u.email) = normalised;

  if invitee is not null then
    -- Request 5d: an existing account gets an ordinary invitation, in-app only, and no email.
    if exists (
      select 1 from public.list_members m where m.list_id = p_list_id and m.user_id = invitee
    ) then
      raise exception using errcode = '22023', message = 'they already have this list';
    end if;

    if public.create_invitation(p_list_id, caller, invitee, p_role, normalised, now()) is null then
      raise exception using errcode = '22023', message = 'they have already been invited';
    end if;
  else
    insert into public.email_invitations (list_id, inviter_id, email, role)
    values (p_list_id, caller, normalised, p_role)
    on conflict (list_id, email) do nothing
    returning id into inserted;

    if inserted is null then
      raise exception using errcode = '22023', message = 'they have already been invited';
    end if;

    send := not capped
      and not exists (select 1 from public.email_opt_outs o where o.email_hash = hash)
      and (select count(*) from public.invitation_email_log g
            where g.email_hash = hash and g.emailed and g.created_at > now() - interval '7 days') < 3;
  end if;

  insert into public.invitation_email_log (inviter_id, email_hash, emailed)
  values (caller, hash, send)
  returning id into logged;

  return query
    select logged, capped, normalised, encode(hash, 'hex'),
           (select u.name from public.users u where u.id = caller);
end;
$$;

-- Any owner may withdraw, not only the inviter, either kind. The client calls this one function for
-- both: an id is looked for among name invitations first, then among address invitations. An
-- address invitation's invitee has no notification, so only the row goes.
create or replace function public.withdraw_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_list uuid;
begin
  if not public.session_still_valid() then
    raise exception using errcode = '42501', message = 'this device has been signed out';
  end if;

  select i.list_id into target_list from public.list_invitations i where i.id = p_invitation_id;

  if target_list is not null then
    perform 1 from public.lists l where l.id = target_list for no key update;

    delete from public.list_invitations i
     where i.id = p_invitation_id
       and i.status = 'pending'
       and exists (
         select 1 from public.list_members m
          where m.list_id = i.list_id and m.user_id = (select auth.uid()) and m.role = 'owner'
       );
  else
    select e.list_id into target_list from public.email_invitations e where e.id = p_invitation_id;
    perform 1 from public.lists l where l.id = target_list for no key update;

    delete from public.email_invitations e
     where e.id = p_invitation_id
       and exists (
         select 1 from public.list_members m
          where m.list_id = e.list_id and m.user_id = (select auth.uid()) and m.role = 'owner'
       );
  end if;

  if not found then
    raise exception using errcode = 'P0002', message = 'this invitation is no longer open';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- The claim
-- ---------------------------------------------------------------------------------------------

-- Moves every address invitation for a new account's address into `list_invitations`, with its
-- notification, dated when it was sent.
--
-- **It fires when the first sign-in code is requested, before the code is verified:** `requestCode`
-- in SessionContext calls `signInWithOtp` with `shouldCreateUser: true`. Apple and Google fire it at
-- the first sign-in. That is safe: answering an invitation needs a session for that account, which
-- only the address's owner can get.
--
-- **The list, then its rows.** Every invited list is locked `for no key update` in id order, as
-- `delete_account` locks its own, and only the rows the delete actually removes are claimed. A withdraw
-- that got there first leaves nothing to claim. An inviter's `delete_account` either finishes first,
-- taking the rows by cascade, or waits for the claim; it never deadlocks with it. Claiming list by
-- list without the lock did: having claimed a shared list's invitation, the claim held the inviter's
-- `auth.users` row for its foreign key and waited for a sole-owned list that `delete_account` was
-- deleting, which then waited for that row. Reproduced in
-- ai/tasks/47-invite-by-email/implementation-log-step-1.md.
--
-- A claimed invitation whose list is in the bin, or whose inviter no longer owns the list, is still
-- claimed; `my_notifications`' `available` is then false, as for any such invitation. An address change
-- does not claim: the app offers no way to change one, so `update of email` is left out.
--
-- Same-event triggers fire in name order, so this runs after `on_auth_user_created`, which mints
-- `public.users`. Nothing here depends on that order, but keep it.
create function public.claim_email_invitations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked uuid[];
  invitation record;
begin
  if new.email is null then return null; end if;

  select array_agg(l.id) into locked from (
    select l.id from public.lists l
     where l.id in (select e.list_id from public.email_invitations e where e.email = lower(new.email))
     order by l.id
     for no key update
  ) l;

  if locked is null then return null; end if;

  for invitation in
    delete from public.email_invitations e
     where e.email = lower(new.email) and e.list_id = any(locked)
    returning e.*
  loop
    perform public.create_invitation(invitation.list_id, invitation.inviter_id, new.id,
                                     invitation.role, invitation.email, invitation.created_at);
  end loop;

  return null;
-- A claim must never fail a sign-up: this runs inside GoTrue's insert of the account. On any error,
-- the block's subtransaction rolls back every claim of this account, the account is still created,
-- and the invitations stay unclaimed until they expire.
exception when others then
  raise warning 'claim_email_invitations: % %', sqlstate, sqlerrm;
  return null;
end;
$$;

create trigger on_auth_user_created_claim_invitations
  after insert on auth.users
  for each row execute function public.claim_email_invitations();

-- ---------------------------------------------------------------------------------------------
-- Reads
-- ---------------------------------------------------------------------------------------------

-- Dropped and recreated, because its return type changes. The columns keep their order, and `email`
-- is added last, so the shipped app's read is unchanged.
--
-- An invitation that came from an address shows that address and never the account it reached: its
-- `user_id` and `name` are null (D2). That holds after a claim too, until the invitee answers.
drop function public.pending_invitations_of(uuid);

create function public.pending_invitations_of(p_list_id uuid)
returns table (
  invitation_id uuid,
  user_id uuid,
  name text,
  role public.list_role,
  created_at timestamptz,
  email text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.* from (
    select i.id,
           case when i.invited_email is null then i.invitee_id end,
           case when i.invited_email is null then u.name end,
           i.role, i.created_at, i.invited_email
      from public.list_invitations i
      join public.users u on u.id = i.invitee_id
     where i.list_id = p_list_id
       and i.status = 'pending'
    union all
    select e.id, null::uuid, null::text, e.role, e.created_at, e.email
      from public.email_invitations e
     where e.list_id = p_list_id
  ) p (invitation_id, user_id, name, role, created_at, email)
   where exists (
     select 1 from public.list_members m
      where m.list_id = p_list_id and m.user_id = (select auth.uid()) and m.role = 'owner'
   )
   order by p.created_at, p.invitation_id
$$;

-- ---------------------------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------------------------

-- `notify_list_members` is reused unchanged: its last branch reads `list_id`. An address invitation,
-- its withdrawal and its claim refresh *Invited* on every owner's Sharing screen, as a name
-- invitation does.
create trigger notify_on_email_invitation_change
  after insert or update or delete on public.email_invitations
  for each row execute function public.notify_list_members();

-- ---------------------------------------------------------------------------------------------
-- Expiry (D7)
-- ---------------------------------------------------------------------------------------------

-- Address invitations go 30 days after they were sent, and the cap log after 7, the longest window a
-- cap reads. A claimed invitation needs nothing here: it kept its `created_at`, so
-- `purge_notifications` takes it on the same day. Opt-outs are never purged (D8).
--
-- `<=`, not `<`, for the reason `purge_notifications` gives: `now()` is frozen per transaction, so `<`
-- would make the zero-interval call that proves this function works a silent no-op.
create function public.purge_email_invitations(
  p_invitations_older_than interval default interval '30 days',
  p_log_older_than interval default interval '7 days'
)
returns table (invitations_purged bigint, log_rows_purged bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_invitations bigint;
  n_log bigint;
begin
  with gone as (
    delete from public.email_invitations where created_at <= now() - p_invitations_older_than returning 1
  )
  select count(*) into n_invitations from gone;

  with gone as (
    delete from public.invitation_email_log where created_at <= now() - p_log_older_than returning 1
  )
  select count(*) into n_log from gone;

  return query select n_invitations, n_log;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------------------------

-- `from public, anon`, then a grant to `authenticated`, as 20261008000000_invitations.sql explains.
-- `create or replace` keeps a function's existing grants, so `invite_to_list` and
-- `withdraw_invitation` need none here.

revoke execute on function public.invite_by_email(uuid, text, public.list_role) from public, anon;
grant execute on function public.invite_by_email(uuid, text, public.list_role) to authenticated;

-- Re-issued: the drop above took the previous pair with it.
revoke execute on function public.pending_invitations_of(uuid) from public, anon;
grant execute on function public.pending_invitations_of(uuid) to authenticated;

-- Internal. The definer functions that call it run as `postgres`, which owns it.
revoke execute on function public.create_invitation(uuid, uuid, uuid, public.list_role, text, timestamptz) from public, anon, authenticated;

-- A trigger function needs no EXECUTE privilege to fire. Revoked anyway, so nobody can call it.
revoke execute on function public.claim_email_invitations() from public, anon, authenticated;

-- Nobody calls the purge from the app. The scheduled job runs as `postgres`, which owns it.
revoke execute on function public.purge_email_invitations(interval, interval) from public, anon, authenticated;

notify pgrst, 'reload schema';
