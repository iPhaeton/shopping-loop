---
id: email-invitation-claim-runs-inside-sign-up
title: The email-invitation claim runs inside GoTrue's sign-up insert — it never raises, fires at code request, and locks its lists in id order first
type: constraint
status: current
indexed: false
tags: [supabase, postgres, auth, invitations, locks]
sources: [ai/tasks/47-invite-by-email/implementation-log-step-1.md, supabase/migrations/20261122000000_invite_by_email.sql]
last_verified: 2026-11-23
verify: F=supabase/migrations/20261122000000_invite_by_email.sql && B="$(sed -n '/^create function public.claim_email_invitations()/,/^\$\$;/p' $F)" && grep -A1 '^create trigger on_auth_user_created_claim_invitations$' $F | grep -q 'after insert on auth.users' && echo "$B" | grep -q '^exception when others then$' && echo "$B" | grep -q 'raise warning' && ! echo "$B" | grep -q 'raise exception' && echo "$B" | grep -B1 'for no key update' | grep -q 'order by l.id' && echo "$B" | grep -q 'delete from public.email_invitations e' && echo "$B" | grep -q 'invitation.role, invitation.email, invitation.created_at)' && grep -q '^revoke execute on function public.claim_email_invitations() from public, anon, authenticated;' $F && ! sed -n '/^create function public.create_invitation(/,/^\$\$;/p' $F | grep -q session_still_valid
related: [session-still-valid-guards-writes, list-data-scoped-by-rls, delete-account-locks-then-removes-sole-owned-lists, ownership-changes-lock-the-list-row-first, deletion-is-a-tombstone, invite-by-email-hides-its-send-decision]
---

An invitation to an address with no account waits in `email_invitations`. Trigger
`on_auth_user_created_claim_invitations` (`after insert on auth.users`) turns every one for that
exact address into an ordinary `list_invitations` row, through `public.claim_email_invitations()`
([invite_by_email.sql](../../../supabase/migrations/20261122000000_invite_by_email.sql)). Its
EXECUTE is revoked from everyone; only the trigger runs it.

**It runs inside GoTrue's insert of the account, so it must never fail a sign-up.** The body ends in
`exception when others`, which raises a warning and returns: the subtransaction rolls back every
claim of that account, the account is still created, and the invitations wait unclaimed until they
expire. Never let an error out of it, and never add a `raise exception` there.

**It has no JWT.** That is why the shared insert `create_invitation` carries no
`session_still_valid()` guard; every caller holding a JWT guards before calling it
([session-still-valid-guards-writes](session-still-valid-guards-writes.md)).

**It fires at code request, not at verification.** `requestCode` calls `signInWithOtp` with
`shouldCreateUser: true`, and locally (`enable_confirmations = false`) a code request for a new
address signs up, confirms and logs in on the server before any code is verified; the requester
gets only `200 {}`. Apple and Google fire it at the first sign-in. That is safe: answering an
invitation needs a session for the account. **Staging is not yet checked** for the same behaviour.

**It matches `lower(email)` exactly.** GoTrue lowercases addresses, and `public.users (lower(email))`
is unique, so an address names at most one account. An address change does not claim.

**It locks the lists first, in id order, then claims only what its delete removed.** Every invited
list is locked `for no key update` ordered by id, as `delete_account` locks its own; then
`delete from email_invitations … returning` decides what is claimed. Both halves were measured
failures without it:

- **Deadlock (`40P01`, reproduced).** Claiming a shared list's invitation takes `for key share` on
  the inviter's `auth.users` row through the FK; the next claim waited for a sole-owned list the
  inviter's `delete_account` was deleting; `delete_account` then waited for that `auth.users` row.
  The account deletion was the side aborted.
- **A just-withdrawn invitation was claimed**, because the claim's insert needs only `for key
  share`. `withdraw_invitation` now locks the list too, so whichever comes first wins cleanly.

**A claimed invitation keeps its original `created_at`**, so it expires on the day the address one
would have, and `purge_notifications` ends it then
([deletion-is-a-tombstone](deletion-is-a-tombstone.md)). A claim whose list is binned, or whose
inviter no longer owns it, still lands; `my_notifications` marks it unavailable.

**What to do:** a change to the claim keeps the catch-all handler, the id-ordered list lock before
the delete, and `created_at` passed through. A new caller of `create_invitation` that has a JWT
checks the session itself.
