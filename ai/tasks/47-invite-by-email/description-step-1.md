# Step 1 — Invitations by email address: the database

User requests (2026-11-21 and 2026-11-22), verbatim, in order. This whole task comes from them:

1. "I want to implement a possibility for a user to invite another user to the app by email.
   Suggest ways to do that."
2. "Explain how "Option 1's share sheet as the fallback when the address won't match" works"
3. "Create a suggestion, describe all 4 options there"
4. "Create a task to implement option 2 - invite by email"
5. Four answers, given before these descriptions were written:
   - a. mail limits: "Caps on the free plan". The offered caps were 10 addresses a day per inviter,
     3 invitation emails a week per address, and 30 invitation emails a day overall. Past the
     overall cap, the invitation is saved and claimable, with no email;
   - b. sender: "Separate invite. subdomain", `no-reply@invite.shopping-loop.com`;
   - c. language: "The inviter's language";
   - d. an address that already has an account: "In-app notification only".
6. "Yes", given after these descriptions were first written. It answered whether to add a note
   when the overall daily email cap is reached: while that cap holds, Sharing says so after every
   address invitation, whether or not the address has an account. It amended D2 and D3.
7. "Return a log id (Recommended)", given before step 1 was built. `invite_by_email` is granted to
   `authenticated`, so it can be called directly at `/rest/v1/rpc/invite_by_email`. Returning
   `send` would tell such a caller whether an address has an account, against D2. It returns
   `log_id` instead, and step 3's function reads the log row's `emailed` with the service role.

The design is Option 2 of [ai/suggestions/invite-by-email.md](../../suggestions/invite-by-email.md).
It is background, not scope. **Where it differs from these descriptions, these descriptions win.**

## Decisions — settled, not open

D1–D5 come from the requests, and D2's exception comes from request 6. D6–D10 are the suggestion's
recommendations, and the user did not confirm them one by one.

| # | decision |
|---|---|
| D1 | **An owner may invite an email address.** If an account has that address, the result is an ordinary task 28 invitation, in-app only, **with no email** (request 5d). If none does, the invitation waits in `email_invitations`. It becomes an ordinary invitation when an account with that exact address is created. Nobody joins without accepting (task 28's D1 holds). |
| D2 | **The inviter can never tell whether an address has an account, or whether an email went out.** The *Invited* row shows the typed address in every case, until the invitee answers. Every reason for no email looks the same to the inviter: an existing account, the per-address cap, an opt-out, a failed send. **The one exception is the overall daily cap** (request 6). While it holds, Sharing says so after every address invitation, whether or not the address has an account. It depends only on the overall count, so it tells the inviter nothing about the address. A failed send stays silent: the function has already answered by then, and only addresses with no account are ever sent to. |
| D3 | **Caps** (request 5a), each over a rolling window: **10 addresses per inviter in any 24 hours**, refused with `IE001`. **3 invitation emails per address in any 7 days** and **30 invitation emails overall in any 24 hours**: past either, the invitation is saved with no email, and past the overall one the inviter is told (D2). Concurrent overshoot is accepted, as with task 23's limits. |
| D4 | **The email comes from `no-reply@invite.shopping-loop.com`** (request 5b): a new Resend domain with its own API key, restricted to that domain. The owner sets both up (step 5). |
| D5 | **The email is in the inviter's saved language**, `user_metadata.locale` (request 5c). It falls back to English when the locale is unset, unknown or not yet translated. |
| D6 | **The email carries the inviter's name, truncated to 40 characters, and never the list's name.** It names the address to sign in with, and tells Sign in with Apple users to choose Share My Email. Its link is the App Store's, `https://apps.apple.com/app/id6818991409`. |
| D7 | **An invitation by address expires 30 days after it was sent**, claimed or not. A claimed invitation keeps the original `created_at`, so task 28's purge ends it on the same day. |
| D8 | **An address can opt out of invitation emails**, through a link in each email and a one-click `List-Unsubscribe` header. Invitations to it are still saved and claimable, just never mailed. An opt-out is stored only as the address's SHA-256 and is never purged. |
| D9 | **A mismatched address is never detected.** The app cannot tell it from "not signed up yet". The mitigations are D6's wording, and a hint under an address row on *Invited* once it is 3 days old, pointing to the name search. The suggestion's Option 1, a "Send app link" button, is **out of this task**. |
| D10 | **Accepted residuals:** (a) A deliberate probe can link an address to a name. Once an address's invitation is claimed, its owner drops out of that list's name search, and inviting their name answers "they have already been invited". (b) The inviter's name in the email is user-typed and may carry a URL; the caps bound the harm. (c) A link scanner that opens every link in an email opts that address out. The cost is a missed email, never a missed invitation. |

## The steps

| step | delivers |
|---|---|
| 1 (this) | the migrations: three tables and a column, `invite_by_email`, the claim at account creation, `withdraw_invitation` and `pending_invitations_of` widened, a purge. Local only. No app change, and the shipped app keeps working |
| 2 | mockups of Sharing's address row, address *Invited* rows and the hint, signed off by the user. No app code |
| 3 | the invitation email (catalog, generator, translation) and two Edge Functions: `invite-by-email` and `invite-email-opt-out`. Local, delivering into Mailpit |
| 4 | the app: inviting by address on Sharing, address rows on *Invited*, the new refusals and messages |
| 5 | the privacy pages, and staging: the owner's Resend domain and secrets, then the migration and functions on staging, checked with a real email |

- Steps 1 and 2 are independent, and either may land first.
- Step 3 needs step 1. Step 4 needs steps 2 and 3. Step 5 needs step 4.
- **Production is not part of this task.** It goes out with the release that carries step 4, and
  step 5's log ends with that checklist.

**Scope change.** [scope-boundaries](../../kb/entries/scope-boundaries.md) keeps "inviting someone
with no account (`list_invites`)" out. This task brings it in, as D1–D10 shape it. Its table is
named `email_invitations`. Step 4 lands the change, because that is when users can reach it.

**Every step ends** with its implementation log, then `/librarian deposit 47`, as CLAUDE.md's
working rules say. Each log ends with a **KB candidates** section: its step's table, corrected to
what was actually done.

## The migrations

Two files, dated the day they are written, sorting after `20261018000001`:

- `<yyyymmdd>000000_invite_by_email.sql`: everything below except the cron schedule.
- `<yyyymmdd>000001_purge_email_invitations_schedule.sql`: only the `cron.schedule` call. It is
  split for the reason
  [20260910000001_purge_schedule.sql](../../../supabase/migrations/20260910000001_purge_schedule.sql)
  gives: a refused statement rolls back only its own file.

Apply with `npx supabase migration up --local`. **Never run `db reset`**: it wipes the 1M load-test
users and the screenshot accounts ([supabase-local-stack](../../kb/entries/supabase-local-stack.md)).
**Local only.** Do not push to cloud; step 5 does.

Every function below follows the conventions of
[20261008000000_invitations.sql](../../../supabase/migrations/20261008000000_invitations.sql), where
every function this step replaces was last defined:
- `security definer`, `set search_path = ''`, and every name schema-qualified;
- refusals raised in the order written, the first that applies;
- "already" refusals reached through `on conflict do nothing` and raised as `22023`, never `23505`;
- grants: revoke from `public, anon`, then grant to `authenticated`, or to nobody.

### Normalising an address

One rule everywhere. **The address** is `lower(trim(p_email))`. **Its hash** is
`sha256(convert_to(address, 'UTF8'))`: built-in since Postgres 11, so no `pgcrypto` is needed. An
address is valid when it matches `^[^@\s]+@[^@\s]+\.[^@\s]+$` and is at most 254 characters. Step
4's client check must accept exactly the same set.

Whether GoTrue stores `auth.users.email` lowercased is unchecked. So match on `lower(…)` on the
account side too, and record in the log which it does.

### Tables

```sql
-- An invitation to an address no account has yet (D1). Claimed — moved into list_invitations — when
-- an account with this exact address is created; purged 30 days after it was sent (D7).
create table public.email_invitations (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists on delete cascade,
  inviter_id uuid not null references auth.users on delete cascade,
  email text not null check (email = lower(email)),
  role public.list_role not null,
  created_at timestamptz not null default now(),
  unique (list_id, email)          -- "already invited", through on conflict; its prefix serves list_id
);
create index on public.email_invitations (email);   -- the claim

-- Set on every invitation that came from an address, whether it went straight to an existing account
-- or was claimed later. Sharing shows it in place of the name (D2).
alter table public.list_invitations add column invited_email text;

-- One row per successful invite_by_email call, for D3's three caps. No address, only its hash.
-- `on delete set null`, so deleting an account does not lower the per-address or overall counts.
-- `id` is what invite_by_email returns, so it is random: a sequence would count every invitation.
create table public.invitation_email_log (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid references auth.users on delete set null,
  email_hash bytea not null,
  emailed boolean not null,         -- whether the function is to send; read only by the service role
  created_at timestamptz not null default now()
);
create index on public.invitation_email_log (inviter_id, created_at);
create index on public.invitation_email_log (email_hash, created_at) where emailed;
create index on public.invitation_email_log (created_at) where emailed;

-- D8. Written only by the invite-email-opt-out function, with the service role. Never purged.
create table public.email_opt_outs (
  email_hash bytea primary key,
  created_at timestamptz not null default now()
);

-- No new index on public.users: the unique index on (lower(email)) from
-- 20260907000000_list_sharing.sql already serves the lookup and the self check, and its uniqueness
-- means one address names at most one account. (First written as a new index; step 1 found it.)
```

RLS is on for all three new tables, and every grant is revoked from `anon` and `authenticated`, as
for `list_invitations`. `email_opt_outs` is reached only by the service role.

**Realtime:** `notify_list_members` goes on `email_invitations` exactly as on `list_invitations`
(`after insert or update or delete … for each row`). It reads `list_id` and needs no change. An
address invitation and its withdrawal or claim then refresh *Invited* on every owner's Sharing
screen, as a name invitation does.

### The shared insert

`create_invitation(p_list_id, p_inviter_id, p_invitee_id, p_role, p_invited_email text, p_created_at timestamptz)`
returns the new id, or null when an open invitation already exists. Execute is revoked from
`public, anon, authenticated`; it is internal.

The body is `invite_to_list`'s from the `blocked :=` line on: the block check, the insert with
`on conflict (list_id, invitee_id) where status = 'pending' do nothing`, and the notification
unless suppressed. It adds `invited_email` and dates both the invitation and its notification at
`p_created_at`. That follows the precedent of task 28 step 4's unblock, which restores a
notification dated when it was sent.

Replace `invite_to_list` so that it calls this with `null` and `now()`. Its behaviour, refusals and
order are unchanged.

### `invite_by_email(p_list_id uuid, p_email text, p_role public.list_role)` — write, guarded

Returns `table (log_id uuid, daily_cap_reached boolean, address text, address_hash text, inviter_name text)`,
one row:
- `log_id` is the id of the log row written at step 11. **It never returns `send`** (request 7): a
  direct call would learn from it whether the address has an account. Step 3's function reads
  `emailed` from that row with the service role;
- `daily_cap_reached` is D2's exception;
- `address_hash` is hex;
- `inviter_name` is the caller's `public.users.name`.

Granted to `authenticated`. In order:

1. `session_still_valid()`, or `42501` `this device has been signed out`.
2. The caller owns the list, or `42501` `only an owner can invite people to this list`.
3. The list is not in the bin, or `P0002` `this list is in the bin`.
4. Normalise. If the address is invalid, `22023` `that is not an email address`.
5. The address is the caller's own (`lower(public.users.email)`), so `22023`
   `you already have this list`.
6. **Inviter cap:** with 10 or more log rows for the caller in the last 24 hours, raise `IE001`
   `you can invite 10 people by email a day`. **No log row and no invitation is written.**
7. **Overall cap (D2, D3):** `daily_cap_reached` is true when 30 or more `emailed` log rows exist
   in the last 24 hours. Compute it **here, before the account lookup, for both branches**, so its
   value never depends on whether the address has an account.
8. Look the account up: `public.users` where `lower(email) = address`.
9. **The address has an account** (D1, request 5d):
   - if it is a member, `22023` `they already have this list`;
   - otherwise `create_invitation(…, address, now())`. Null means `22023`
     `they have already been invited`;
   - `send := false`.
10. **No account has it:**
    - insert into `email_invitations` with `on conflict (list_id, email) do nothing`. Nothing
      inserted means `22023` `they have already been invited`;
    - `send` is true only if all three hold: the hash is not in `email_opt_outs`; fewer than 3
      `emailed` log rows carry this hash in the last 7 days; `daily_cap_reached` is false.
11. Insert the log row (caller, hash, `emailed` = `send`), then return its id as `log_id`.

The refusals at 6, 9 and 10 never depend on whether the address has an account, except
`they already have this list`. That one tells the owner only what their co-members' emails, which
`list_members_of` returns, already tell them. A probe through
`they have already been invited` is D10a.

The `raise` uses `errcode = 'IE001'`, as the list limits use `LM001`. The client's half is step 4's:
the code beside `LIMIT_CODES` in `src/lib/limits.ts`, and its message.

### The claim — `claim_email_invitations()`, an `after insert` trigger on `auth.users`

```sql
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

  -- The list, then its rows, in id order, as delete_account locks them.
  select array_agg(l.id) into locked from (
    select l.id from public.lists l
     where l.id in (select e.list_id from public.email_invitations e where e.email = lower(new.email))
     order by l.id
     for no key update
  ) l;

  -- Claim only what this delete removed: a row withdrawn meanwhile is not claimed.
  for invitation in
    delete from public.email_invitations e
     where e.email = lower(new.email) and e.list_id = any(locked)
    returning e.*
  loop
    perform public.create_invitation(invitation.list_id, invitation.inviter_id, new.id,
                                     invitation.role, invitation.email, invitation.created_at);
  end loop;
  return null;
-- A claim must never fail a sign-up: this runs inside GoTrue's insert of the account. On any error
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
```

- **It fires when the first sign-in code is requested, before the code is verified.** `requestCode`
  in `SessionContext` calls `signInWithOtp` with `shouldCreateUser: true`. Apple and Google fire it
  at the first sign-in. That is safe: answering an invitation needs a session for that account,
  which only the address's owner can get.
- Same-event triggers fire in name order, so this fires after `on_auth_user_created`, which mints
  `public.users`. Nothing here depends on that order, but keep it.
- A claimed invitation whose list is in the bin, or whose inviter no longer owns the list, is still
  claimed. `my_notifications`' `available` is then false, as for any such invitation.
- An address change does not claim. The app offers no way to change an address, so `update of email`
  is left out.
- **The lock order is the invitations migration's rule, the list and then its rows.** Selecting,
  claiming and then deleting, as first written, has two faults. Racing a withdraw, it claims an
  invitation that O has just withdrawn. Racing the inviter's `delete_account`, it deadlocks when the
  address was invited both to a shared list and to one the inviter owns alone. Claiming the first
  takes `for key share` on the inviter's `auth.users` row. The second then waits for the sole list,
  which `delete_account` is deleting, and `delete_account` waits for that `auth.users` row. Step 1
  reproduced it: `40P01`, and the account deletion failed.

### `withdraw_invitation(p_invitation_id uuid)` — replaced

- If the id is in `list_invitations`, it behaves exactly as today: the list row lock, the owner
  check and the delete.
- Otherwise it does the same against `email_invitations`: lock the list row
  (`for no key update`), check the caller owns the list, delete.
- Neither found and deleted: `P0002` `this invitation is no longer open`, as today. The client calls
  one function for both kinds.

### `pending_invitations_of(p_list_id uuid)` — replaced

Drop it, then create it, because its return type changes. **The columns keep their order, and
`email text` is added last**, so the shipped app's read is unchanged. It is the union of:

- `list_invitations` with `invited_email` null: as today, `email` null;
- `list_invitations` with `invited_email` set: `user_id` and `name` **null**, and `email` =
  `invited_email`. D2: the owner must never see which account an address belongs to;
- `email_invitations`: `user_id` and `name` null, `email` set.

The owner-only filter and `order by created_at, id` are unchanged. Re-grant it as before.

### Expiry (D7)

`purge_email_invitations(p_invitations_older_than interval default '30 days', p_log_older_than interval default '7 days')`
returns `table (invitations_purged bigint, log_rows_purged bigint)`.

- It deletes `email_invitations` and `invitation_email_log` rows older than their interval, using
  `<=` for the reason `purge_notifications` gives.
- Execute is revoked from `public, anon, authenticated`.
- The second file schedules it as `purge-email-invitations` at `50 3 * * *`, ten minutes after
  `purge-sign-in-history` (03:40). 03:45 is `purge-ai-usage` on the AI-chat branches, so no two
  purges share a minute.
- Claimed invitations need nothing new: `purge_notifications` takes them at their original
  `created_at`.

### Account deletion

`delete_account` needs no change:
- `email_invitations` cascades from both `lists` and `auth.users`;
- the log's `inviter_id` becomes null;
- `email_opt_outs` has no account in it.

The tests below prove it.

## Tests

Run against the local stack with `psql`, as task 28 step 1 did. Accounts O (owner), P (co-owner),
X (not on the list), I (an existing account), and a fresh address `new@example.test` that has no
account. Each row is a case to show, with what was seen.

| case | expected |
|---|---|
| O invites I's address, in upper case | a `list_invitations` row with `invited_email` set; I's notification; the `log_id` row's `emailed` false; `pending_invitations_of` for O and P shows it with `user_id` and `name` null and the address; one log row, `emailed` false |
| I blocks O, then O invites I's address | suppressed, no notification, `emailed` false; still listed for O |
| O invites `new@example.test` | an `email_invitations` row; the `log_id` row's `emailed` true; `address_hash` = the hex SHA-256 of the lowercased address; one log row, `emailed` true; a `list/changed` broadcast to L's members |
| the same address again, to the same list | `22023` `they have already been invited`; no new log row |
| a member's address | `22023` `they already have this list` |
| O's own address, mixed case | `22023` `you already have this list` |
| `a@b`, `no-at-sign`, 255 characters | `22023` `that is not an email address` |
| X invites; O invites to a binned list | `42501`; `P0002` |
| O's 11th address within 24 hours | `IE001`; nothing written, the log included |
| a 4th invitation to one address within 7 days, across lists and inviters | saved, `emailed` false |
| 30 `emailed` log rows in the last 24 hours | the next invitation is saved with `emailed` false and `daily_cap_reached` true, **for a fresh address and for an existing account's alike**. With 29 rows, `daily_cap_reached` is false for both |
| the address's hash in `email_opt_outs` | saved, `emailed` false |
| **a direct call** (request 7): O invites I's address and a fresh one, both lower case, no cap reached | both answers have the same columns, a uuid `log_id` and `daily_cap_reached` false; nothing in either says which address has an account |
| **the claim**: request a code for `new@example.test` through GoTrue (`POST /auth/v1/otp`) | an account exists before any code is verified; its `list_invitations` row has `invited_email` set and the original `created_at`; its notification has the same date; the `email_invitations` row is gone; after sign-in, `my_notifications` shows the invitation and `accept_invitation` makes a member, and O gets `invitation_accepted` |
| the claim, with the address invited in mixed case and requested in another case | claimed |
| the claim, the list binned or O demoted first | claimed; `available` false |
| **a claim that fails**: inside one transaction, add `check (false) not valid` to `list_invitations`, insert an `auth.users` row for an invited address, inspect, roll back | the account row exists, the `email_invitations` row is still there, and a warning was raised |
| O withdraws an address invitation; P withdraws one; X tries | gone, with a broadcast; gone; `P0002` |
| O withdraws a claimed invitation | as today: the row and the invitee's notification are gone |
| `delete_account` of O | O's `email_invitations` are gone, and O's log rows have a null `inviter_id` |
| `purge_email_invitations('0 seconds', '0 seconds')` | both tables are empty, and the counts match |
| `anon` | cannot execute `invite_by_email`; nobody but `postgres` can execute `create_invitation`, `claim_email_invitations` or `purge_email_invitations` |
| a revoked `session_id` | `invite_by_email` raises `42501` `this device has been signed out` and writes nothing |
| `invite_to_list` | every task 28 case still passes; it now goes through `create_invitation` |

**Races.** Use two `psql` sessions with transactions held open. Each must wait, not deadlock
(`40P01`), and end consistent. Record what each saw:

- an account is created for an invited address while O withdraws that invitation;
- the same while O runs `delete_account`. If the claim fails, the account is still created;
- two `invite_by_email` calls for the same list and address at once: one invites and one refuses.

**Plan.** `explain (analyze, buffers)` the account lookup (`lower(email) = …`) against the 1M local
users: it must use the existing unique index on `lower(email)`. Also the claim's `email_invitations` lookup and the three cap
counts, each with a few thousand seeded log rows. Delete the seed afterwards.

**Through `/rest/v1/rpc/invite_by_email`** with a real access token: record the HTTP status of a
success and of each refusal code (`22023`, `P0002`, `42501`, `IE001`). Step 3's function passes
them through unchanged.

## Verification

- `npm run kb:audit` is **expected to fail on `session-still-valid-guards-writes`**: its `verify:`
  counts eighteen guarded RPCs, and `invite_by_email` makes nineteen. The fact changed and the
  check is not broken. This step's deposit updates it. Investigate any other failure.
- `npm run typecheck` passes. `npm test` passes except the drift test in `serverMessages.test.ts`,
  which reads the migrations and **fails on exactly this step's two new pairs**: `22023` `that is not
  an email address` and `IE001` `you can invite 10 people by email a day`. Step 4 maps them and
  makes it pass. Do not list them as never shown to quiet it: they are shown.
- The shipped app still invites by name, lists *Invited* and withdraws on the local stack.

## After this step

- Write `implementation-log-step-1.md`, ending in **KB candidates**. Then run
  `/librarian deposit 47`.
- Never edit `ai/kb/` yourself. Never change code to make a check pass.

## KB impact

| entry | change |
|---|---|
| session-still-valid-guards-writes | `invite_by_email` is guarded, nineteen in all. `withdraw_invitation` was replaced and is still guarded. Update the list and the `verify:` |
| realtime-is-a-nudge-to-a-per-user-inbox | `notify_list_members` on a fifth table, `email_invitations` |
| list-data-scoped-by-rls | three more RPC-only tables with no policy and no client grant; `email_opt_outs` is reached by the service role only |
| deletion-is-a-tombstone | a fourth nightly hard delete, `purge_email_invitations` (03:50): address invitations at 30 days, the cap log at 7; opt-outs are never purged |
| new candidate | the claim fires at **code request**, inside GoTrue's insert, so it swallows its own errors and a sign-up never fails on it; it matches `lower(email)` exactly; whether GoTrue lowercases, as the log found |
| scope-boundaries | nothing yet; step 4 brings the scope change |
