---
id: invite-opt-out-link-is-signed
title: The invitation email's opt-out link is HMAC-signed under INVITE_OPT_OUT_SECRET — rotating it breaks every sent link, no secret means no email, and only GET and POST opt out
type: decision
status: current
indexed: false
tags: [supabase, edge-functions, invitations, email, privacy, security]
sources: [ai/tasks/47-invite-by-email/implementation-log-step-3.md, ai/tasks/47-invite-by-email/implementation-log-step-5.md, supabase/functions/_shared/optOut.ts, supabase/functions/invite-email-opt-out/index.ts]
last_verified: 2026-11-23
verify: O=supabase/functions/_shared/optOut.ts && grep -q "{ name: 'HMAC', hash: 'SHA-256' }" $O && grep -q 'difference |= expected\[i\] ^ actual\[i\]' $O && ! grep -qE 'given (===|==) ' $O && F=supabase/functions/invite-email-opt-out/index.ts && grep -q "if (request.method !== 'GET' && request.method !== 'POST') {" $F && grep -q "status: 405, headers: { Allow: 'GET, POST' }" $F && grep -q "'Cache-Control': 'no-store'" $F && test "$(awk '/^\[/{s=$0} /^verify_jwt = false$/{print s}' supabase/config.toml | grep -c '^\[functions.invite-email-opt-out\]$')" = 1 && grep -q '^    if (!secret) {$' supabase/functions/invite-by-email/index.ts
related: [invite-by-email-hides-its-send-decision, edge-functions-local-dev-loop, supabase-local-stack]
---

**The invitation email's opt-out link is signed**
([_shared/optOut.ts](../../../supabase/functions/_shared/optOut.ts)). It carries `a`, the address's
SHA-256 in hex (never the address), `s`, HMAC-SHA256 of that hex string under
`INVITE_OPT_OUT_SECRET`, base64url without padding, and `l`, the email's language.
[invite-email-opt-out](../../../supabase/functions/invite-email-opt-out/index.ts) recomputes the
signature and compares it in constant time, then upserts the hash into `email_opt_outs`. Without the
signature anyone could opt out an address from its hash alone.

**The function runs with `verify_jwt = false`** (`[functions.invite-email-opt-out]` in
`supabase/config.toml`): the recipient has no account, so the call carries no token — the signature
is the only check. `invite-by-email` keeps the default `verify_jwt = true`.

**Changing the secret breaks every link already sent.** Cloud's value is set by the owner with
`npx supabase secrets set INVITE_OPT_OUT_SECRET=…` (staging first, then `--project-ref` for
production, each its own value; `.env.example` explains). Locally a fixed non-secret value sits in
[_shared/inviteSettings/](../../../supabase/functions/_shared/inviteSettings/index.ts) — never in
`config.toml`'s `[edge_runtime.secrets]`, which `secrets set` also uploads, so that public value
once reached staging (2026-11-23) and would have let anyone forge a link had the owner's not won
([edge-functions-local-dev-loop](edge-functions-local-dev-loop.md)). Never rotate it casually.

**No secret means no email.** `invite-by-email` checks the secret before it sends and sends nothing
when it is unset — an email whose opt-out cannot work never goes (silently to the inviter;
[invite-by-email-hides-its-send-decision](invite-by-email-hides-its-send-decision.md)). The opt-out
function answers 500 when it is unset.

**GET and POST do the same, idempotently.** GET is the link in a browser; POST is RFC 8058's
one-click `List-Unsubscribe` from the mail client. Doing it twice changes nothing. Every other
method, **HEAD included**, gets `405` with `Allow: GET, POST`, so a scanner's HEAD opts nobody out (a
scanner's GET does — D10c accepts that: the cost is a missed email, never a missed invitation).
Every answer carries `Cache-Control: no-store`.

**The link's base is `SUPABASE_URL` on cloud** — the https address is what one-click needs.
Locally `SUPABASE_URL` inside the edge runtime is `http://kong:8000`, which a browser cannot open,
so `inviteSettings` uses `http://127.0.0.1:54321` there. Both functions take the secret and the
base from `inviteSettings` alone.

**What to do:** keep the method guard, the constant-time compare and `verify_jwt = false` together;
never send an invitation email without a signed link.
