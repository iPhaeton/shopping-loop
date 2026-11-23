# Step 3 — The invitation email and its two Edge Functions

The user's requests and decisions D1–D10 are in [description-step-1.md](description-step-1.md).
Read that first. **This step needs step 1's migration** on the local stack.

**Local stack only.** Nothing goes to cloud: no `db push`, no `functions deploy`, no `secrets set`,
no `config push`. Step 5 does all of that.

## Overview

- `invite-by-email`: the app calls it instead of the RPC (step 4). It runs `invite_by_email` as the
  caller, answers the app, and then, only if the log row the RPC wrote says `emailed`, sends one
  email. The RPC never returns that decision itself (step 1, request 7).
- `invite-email-opt-out`: the email's opt-out link and its one-click `List-Unsubscribe` both reach
  it. It records the address's hash in `email_opt_outs` (D8).
- The email's text is a catalog like the sign-in email's. A generator writes it into a TypeScript
  module the functions import.

Read [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md) first:
- a new function needs a full stack restart;
- secrets come in at `supabase start`;
- local CORS proves nothing;
- `deno` is not on PATH, so functions are verified by request.

## The email's text

**Messages.** Add a new module, `supabase/templates/invite-email.messages.ts`, built as
[otp-code.messages.ts](../../../supabase/templates/otp-code.messages.ts) is:
- `msg` from `@lingui/core/macro`;
- one message per block;
- the block named by `context`, prefixed `invite-`;
- nothing imports it.

Add it to the email catalog's `include` in
[lingui.config.ts](../../../lingui.config.ts), so the app's bundle never carries it.

| context | English | rules for the comment |
|---|---|---|
| `invite-subject` | `{name} invited you to a shopping list on ShoppingLoop` | plain text. {name} is the inviter's name as they typed it: never inflect it, and their gender is unknown |
| `invite-heading` | `You're invited to a shopping list` | |
| `invite-intro` | `{name} wants to share a shopping list with you on ShoppingLoop.` | {name} as above |
| `invite-how` | `To answer, get the app and sign in with {email}. The invitation waits there for 30 days.` | {email} is the invited address, inserted as typed |
| `invite-apple` | `If you use Sign in with Apple, choose Share My Email, or the invitation won't find you.` | "Sign in with Apple" and "Share My Email" are Apple's: use the names Apple uses in this language |
| `invite-button` | `Get ShoppingLoop` | a button; fits about 20 characters |
| `invite-safety` | `If you don't know {name}, you can ignore this email.` | {name} as above |
| `invite-opt-out` | `Don't want invitation emails? <0>Stop them for this address</0>.` | `<0>…</0>` is a link: keep the tags |
| `invite-opt-out-done` | `Done. ShoppingLoop won't send invitation emails to this address again.` | plain text, the opt-out function's answer |
| `invite-opt-out-invalid` | `This link doesn't work. Open it again from the email, whole.` | plain text, the same function's refusal |

**The footer is the sign-in email's own `footer` message**, the same id, so it needs no new
translation. Follow [lingui-message-conventions](../../kb/entries/lingui-message-conventions.md) for
everything else.

**The generator.** Extend [scripts/build-email.mjs](../../../scripts/build-email.mjs) and
[scripts/email/render.mjs](../../../scripts/email/render.mjs).

- They write `supabase/functions/_shared/inviteEmail.generated.ts`, which both functions import. It
  exports the shipped locales and, per locale, each block's text.
  - Each text is ready to fill: `{name}` and `{email}` are left as placeholders, and the
    `<0>…</0>` tags are already turned into their links. The link URL is a placeholder too.
  - It also exports a pure `renderInviteEmail({ locale, name, email, optOutUrl })`, which returns
    `{ subject, html, text }`.
- **The HTML frame is the sign-in email's**, as task 27 shipped it in `otp-code.html`: the same
  fonts, colours, width and footer. The button links to D6's App Store URL. Reuse `render.mjs`'s
  pieces rather than copying them.
- **A plain-text part too**, built from the same blocks, for deliverability.
- **Filling values:**
  - truncate `name` to 40 code points (`Array.from`), adding `…` when cut;
  - HTML-escape `name` and `email` in `html`;
  - strip control characters from both everywhere, the subject included.
- **Completeness is per email.** Today a locale with any **sign-in** block untranslated is left out
  of the sign-in email. Keep that rule computed over each email's own blocks, so the new, untranslated
  `invite-*` messages never send a sign-in email back to English. A locale missing any `invite-*`
  block gets the English invitation.
- `node scripts/build-email.mjs --check`, already in `npm run i18n:check`, must also fail when the
  generated module is stale.
- **Translation is step 4's**, in one run with the app's new messages, on the owner's go-ahead. Until
  then the invitation email is English everywhere.

## `invite-by-email`

`supabase/functions/invite-by-email/index.ts`. `verify_jwt` keeps its default, `true`, so the
function needs no `[functions.…]` block. It is built like
[delete-account](../../../supabase/functions/delete-account/index.ts):
- CORS headers on every answer, because the web app calls it;
- `callerOf(request)`.

1. Body `{ listId, email, role }`. Anything malformed gets 400 `invalid_request`, a code the app
   already knows.
2. `supabase.rpc('invite_by_email', …)` with the **caller's** client. A refusal is answered with
   the RPC's HTTP status, `code` and `message` unchanged, as `delete-account` does. A revoked
   session's `42501` must still reach the app as `sessionRevoked`.
3. On success, **answer `200` with `{ "dailyCapReached": <the RPC's daily_cap_reached> }` at once**
   (D2). Everything after that runs in the background: `EdgeRuntime.waitUntil(…)`.
   - The answer's status, body and timing never depend on whether an email goes, or on whether the
     address has an account. `dailyCapReached` depends only on the overall count.
   - Check `waitUntil` works on the local runtime. If it does not, stop and ask; do not send before
     answering.
4. In the background, read `emailed` from `invitation_email_log` where `id` = the RPC's `log_id`,
   with `serviceClient()`. The RPC returns no `send`, because anyone signed in can call it directly
   (step 1, request 7). If the read fails or finds no row, log it with the first 8 hex characters
   of the hash and send nothing.
5. If `emailed` is true, send:
   - **Language:** `user.user_metadata.locale` if the generated module ships it, else English (D5).
   - **Opt-out URL:** `${INVITE_LINK_BASE ?? SUPABASE_URL}/functions/v1/invite-email-opt-out?a=<address_hash>&s=<sig>&l=<locale>`.
     `sig` is base64url HMAC-SHA256 of `address_hash`, keyed by `INVITE_OPT_OUT_SECRET` (WebCrypto).
     **With no `INVITE_OPT_OUT_SECRET`, send nothing** and warn: an email whose opt-out cannot work
     never goes.
   - **Transport,** first match wins:
     - `MAILPIT_URL` set: Mailpit's HTTP send API, `POST ${MAILPIT_URL}/api/v1/send`. Check that the
       stack's Mailpit has this API, and that the edge-runtime container reaches it by container
       name. If either fails, **stop and ask**. No faked delivery, and no other transport chosen
       unasked.
     - `RESEND_INVITE_API_KEY` set: `POST https://api.resend.com/emails` with:
       - From `ShoppingLoop <no-reply@invite.shopping-loop.com>`, then `to`, `subject`, `html` and
         `text`;
       - headers `List-Unsubscribe: <opt-out URL>` and
         `List-Unsubscribe-Post: List-Unsubscribe=One-Click`;
       - no Reply-To (the inviter's address is never shown).
     - Neither: warn `invite mail not configured`, and send nothing.
   - **A failed send** is logged with the transport's status and body and the first 8 hex
     characters of the hash. **Never log the address.** Nothing is retried, and the invitation stands.

## `invite-email-opt-out`

`supabase/functions/invite-email-opt-out/index.ts`. Add `[functions.invite-email-opt-out]` with
`verify_jwt = false` to `config.toml`, with a comment saying why: the recipient has no account, so
the call carries no token.

- **GET** (the link) and **POST** (one-click, body `List-Unsubscribe=One-Click`) do the same thing.
  It is idempotent. D10c accepts that a link scanner's GET opts the address out.
- `a` must be 64 hex characters, and `s` must match, compared in constant time. Otherwise answer 400
  with `invite-opt-out-invalid`.
- Upsert `a` into `email_opt_outs` with `serviceClient()`, ignoring duplicates. `bytea` goes through
  PostgREST as `\x…` hex: check that.
- Update `serviceClient`'s comment in
  [_shared/supabase.ts](../../../supabase/functions/_shared/supabase.ts): it is no longer for
  `apple_tokens` only. `invite-by-email` reads `invitation_email_log` with it too.
- Answer 200, `text/plain; charset=utf-8`, with `invite-opt-out-done` in `l`, falling back to
  English. No HTML, and no CORS: it is a navigation, not a fetch.

## Local configuration

- In `[edge_runtime.secrets]`, add literal values. They are not secret locally, and `.env` stays
  untouched:
  - `MAILPIT_URL`: the Mailpit container's address on the Docker network. The CLI names it like
    `supabase_inbucket_shopping-list`, with its web port. Check both with `docker ps`.
  - `INVITE_LINK_BASE = "http://127.0.0.1:54321"`, because inside the edge runtime `SUPABASE_URL`
    is a container-network address a browser cannot open (check).
  - `INVITE_OPT_OUT_SECRET`: any fixed local value.
- **Check, and record in the log, whether `npx supabase config push` sends `[edge_runtime.secrets]`
  to cloud.** If it does, `MAILPIT_URL` there would break cloud sending. Say so in the log, and tell
  the user before step 5.
- `.env.example`: comment lines naming the two cloud secrets, `RESEND_INVITE_API_KEY` and
  `INVITE_OPT_OUT_SECRET`, and saying the owner sets them with `supabase secrets set`. No `KEY=`
  lines, as for the Apple ones.
- Restart the stack after the config change: `npx supabase stop && npx supabase start`.

## Verification

Use real access tokens from local sign-ins (codes from Mailpit at http://127.0.0.1:54324), and call
the function as the app will. Record each case.

| case | expected |
|---|---|
| invite `new1@example.test` | `200` `{"dailyCapReached":false}`. One email in Mailpit: From `no-reply@invite.shopping-loop.com`, subject with the inviter's name, both parts, the App Store link, both `List-Unsubscribe` headers |
| the opt-out link, opened in a browser | the `done` line as plain text; the hash in `email_opt_outs`; a second invitation to that address is `200` with no email |
| the one-click POST, and a tampered `s` | the same as the link; 400 with the `invalid` line |
| an existing account's address | `200` `{"dailyCapReached":false}`, no email: status, body and timing match the case above (D2) |
| an inviter named `<b>Ann & "Co"</b>`, 60 characters | escaped in HTML, truncated with `…` in subject and body, no tag rendered |
| the inviter's `locale` set to `pl`, and to `xx` | English for both until step 4's translation; the sign-in email for `pl` is unchanged |
| the 11th address in 24 hours | the RPC's status with `IE001` and its message |
| the per-address cap reached | `200` `{"dailyCapReached":false}`, no email |
| the overall cap reached (30 seeded `emailed` log rows) | `200` `{"dailyCapReached":true}` for a fresh address and an existing account's alike, no email |
| a revoked session | 403 `42501` `this device has been signed out` |
| `MAILPIT_URL` unset, no key | `200`, a warning in the runtime log, nothing sent |
| CORS | the function's own headers, tested by bypassing Kong as the KB entry describes |

Also:
- `npm run i18n:check`, `npm test` and `npm run typecheck` pass;
- `git diff supabase/templates/otp-code.html` is empty.

## After this step

Write `implementation-log-step-3.md`, ending in **KB candidates**. Then run `/librarian deposit 47`.

## KB impact

| entry | change |
|---|---|
| edge-functions-local-dev-loop | two more functions; the first with `verify_jwt = false` reached from email; literal local values in `[edge_runtime.secrets]`; Mailpit as the local transport; `EdgeRuntime.waitUntil`; the service role now also for `email_opt_outs`; whether `config push` carries the local secrets |
| otp-email-templates-carry-the-code, or a new entry | the email catalog carries two emails; completeness is per email; the invitation email is rendered in a function from a generated module, not by GoTrue |
| new candidate | `invite-by-email` gives the same answer whatever it sends, and sends in the background. The one thing it reports is `dailyCapReached`, which depends only on the overall count (D2). It never logs an address |
