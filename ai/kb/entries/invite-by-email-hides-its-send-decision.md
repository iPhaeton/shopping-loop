---
id: invite-by-email-hides-its-send-decision
title: Neither invite_by_email nor the invite-by-email function reveals whether it emails — the RPC writes the decision to invitation_email_log under a random log_id, and the function answers only dailyCapReached and sends in the background
type: decision
status: current
indexed: false
tags: [supabase, postgres, invitations, privacy, email, edge-functions]
sources: [ai/tasks/47-invite-by-email/implementation-log-step-1.md, supabase/migrations/20261122000000_invite_by_email.sql, ai/tasks/47-invite-by-email/implementation-log-step-3.md, supabase/functions/invite-by-email/index.ts, ai/tasks/47-invite-by-email/implementation-log-step-4.md, src/screens/SharingScreen/useSharingScreen.ts, src/lib/membersApi/index.ts]
last_verified: 2026-11-29
verify: F=supabase/migrations/20261122000000_invite_by_email.sql && B="$(sed -n '/^create function public.invite_by_email(/,/^\$\$;/p' $F)" && echo "$B" | grep -q '^returns table (log_id uuid, daily_cap_reached boolean, address text, address_hash text, inviter_name text)$' && echo "$B" | grep -A1 '^  return query$' | grep -q '^    select logged, capped, normalised, encode(hash, ' && ! echo "$B" | grep -A2 '^  return query$' | grep -qw send && sed -n '/^create table public.invitation_email_log/,/^);/p' $F | grep -q '^  id uuid primary key default gen_random_uuid(),$' && grep -q '^grant execute on function public.invite_by_email(uuid, text, public.list_role) to authenticated;' $F && G=supabase/functions/invite-by-email/index.ts && grep -q '^  EdgeRuntime.waitUntil($' $G && grep -q '^    sendIfEmailed({$' $G && ! grep -q 'await sendIfEmailed' $G && test "$(grep -c 'Response.json({ dailyCapReached' $G)" = 1 && grep -q '^  return Response.json({ dailyCapReached: row.daily_cap_reached === true });$' $G && grep -q 'dailyCapReached: answer?.dailyCapReached === true' src/lib/membersApi/index.ts && grep -q 'setCapNote(result.dailyCapReached);' src/screens/SharingScreen/useSharingScreen.ts
related: [list-data-scoped-by-rls, email-invitation-claim-runs-inside-sign-up, session-still-valid-guards-writes, invite-opt-out-link-is-signed]
---

**Nothing an inviter can call tells them whether an email goes out** (task 47's D2: an inviter can
never tell whether an address has an account, or whether an email went out). That holds at both
layers: the `invite_by_email` RPC
([invite_by_email.sql](../../../supabase/migrations/20261122000000_invite_by_email.sql)) and the
`invite-by-email` Edge Function the app calls instead
([index.ts](../../../supabase/functions/invite-by-email/index.ts)). The RPC is granted to
`authenticated`, so anyone signed in can call `/rest/v1/rpc/invite_by_email` directly and read
whatever it returns — the app is not the only reader.

**Why the boolean cannot be returned.** For a fresh address with no cap reached, `send` is false
exactly when an account has the address (that branch makes an in-app invitation and no email). A
returned `send` would be an account-existence oracle.

**So the RPC's answer has one shape for every address:** `log_id, daily_cap_reached, address,
address_hash, inviter_name` — measured over REST for both a fresh and an existing address. `address`
and its hash are the caller's own input, normalised; `inviter_name` is their own name.
`daily_cap_reached` is computed before the account lookup, from the overall count alone, so it does
not depend on the address either.

**The decision lives in `invitation_email_log.emailed`**, an RPC-only table only the service role
reads ([list-data-scoped-by-rls](list-data-scoped-by-rls.md)), in the row `log_id` names. That id
is `uuid default gen_random_uuid()`, not an identity, so it counts nothing — a sequential id would
leak how many invitations went out.

**The function answers the same whatever it sends, and sends in the background.** Before answering
it runs `callerOf` and the RPC only, then hands every success to
`EdgeRuntime.waitUntil(sendIfEmailed(…))` and returns `200 { dailyCapReached }` — so even the start
of the `emailed` read happens after the answer is settled. `sendIfEmailed` reads `emailed` by
`log_id` with the service client and sends nothing if that read fails. Every reason for no email —
an account, a cap, an opt-out, no transport, no `INVITE_OPT_OUT_SECRET`
([invite-opt-out-link-is-signed](invite-opt-out-link-is-signed.md)), a failed send — is silent to the
caller. Logs name an address only by `hash8` (the first 8 hex characters of its hash); a failed
send logs the transport's status and up to 500 characters of its body with the address replaced,
case-insensitively, by `<address>`. Timing was measured: medians 54 vs 59 ms with overlapping middle
halves, and the RPC alone shows no gap. Its one refusal of its own, a malformed body, is
`invalid_invitation` (400, `FAILURES`), decided before the RPC runs; every other refusal is the RPC's.

**The app half: Sharing shows the same row and the same answer for an address with or without an
account.** `inviteByEmail` (`src/lib/membersApi/index.ts`) passes on only `dailyCapReached`, and
`SharingScreen` surfaces only that, as the note where a refusal would show. *Invited* shows the
address, lowercased as typed, never the name of an account that has it. Seen end to end in step 4's
cases 4 and 8: an address whose account is named `T47 Capped` showed as `t47s3c@example.test`, and
Mailpit had nothing for it.

**What to do:** never add the decision, or anything derived from the account lookup, to the RPC's
return row, the function's answer, a refusal, or what Sharing shows; keep `log_id` random; never `await` the send
before answering. A new consumer reads `emailed` with the service role. Never log an address in
full.
