---
id: invite-by-email-hides-its-send-decision
title: invite_by_email never returns whether it will email — the decision sits in invitation_email_log, read only by the service role, under a random log_id
type: decision
status: current
indexed: false
tags: [supabase, postgres, invitations, privacy, email]
sources: [ai/tasks/47-invite-by-email/implementation-log-step-1.md, supabase/migrations/20261122000000_invite_by_email.sql]
last_verified: 2026-11-23
verify: F=supabase/migrations/20261122000000_invite_by_email.sql && B="$(sed -n '/^create function public.invite_by_email(/,/^\$\$;/p' $F)" && echo "$B" | grep -q '^returns table (log_id uuid, daily_cap_reached boolean, address text, address_hash text, inviter_name text)$' && echo "$B" | grep -A1 '^  return query$' | grep -q '^    select logged, capped, normalised, encode(hash, ' && ! echo "$B" | grep -A2 '^  return query$' | grep -qw send && sed -n '/^create table public.invitation_email_log/,/^);/p' $F | grep -q '^  id uuid primary key default gen_random_uuid(),$' && grep -q '^grant execute on function public.invite_by_email(uuid, text, public.list_role) to authenticated;' $F
related: [list-data-scoped-by-rls, email-invitation-claim-runs-inside-sign-up, session-still-valid-guards-writes]
---

**`invite_by_email` never returns its send decision** (task 47's D2: an inviter can never tell
whether an address has an account, or whether an email went out)
([invite_by_email.sql](../../../supabase/migrations/20261122000000_invite_by_email.sql)). It is
granted to `authenticated`, so anyone signed in can call `/rest/v1/rpc/invite_by_email` directly
and read whatever it returns — the app is not the only reader.

**Why the boolean cannot be returned.** For a fresh address with no cap reached, `send` is false
exactly when an account has the address (that branch makes an in-app invitation and no email). A
returned `send` would be an account-existence oracle.

**So the answer has one shape for every address:** `log_id, daily_cap_reached, address,
address_hash, inviter_name` — measured over REST for both a fresh and an existing address. `address`
and its hash are the caller's own input, normalised; `inviter_name` is their own name.
`daily_cap_reached` is computed before the account lookup, from the overall count alone, so it does
not depend on the address either.

**The decision lives in `invitation_email_log.emailed`**, an RPC-only table only the service role
reads ([list-data-scoped-by-rls](list-data-scoped-by-rls.md)), in the row `log_id` names. That id
is `uuid default gen_random_uuid()`, not an identity, so it counts nothing — a sequential id would
leak how many invitations went out. Step 3's Edge Function is to read `emailed` by `log_id` with the
service client and send nothing if that read fails.

**What to do:** never add the decision, or anything derived from the account lookup, to the return
row or to a refusal; keep `log_id` random. A new consumer reads `emailed` with the service role.
