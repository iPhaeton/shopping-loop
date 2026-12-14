---
id: server-messages-recognised-on-the-phone
title: Server error text is translated on the phone by recognising it in serverMessages.ts — SQLSTATE plus exact text, Edge Function code, GoTrue code — and a reworded raise fails its test; unrecognised text stays English
type: decision
status: current
tags: [i18n, lingui, errors, supabase, auth]
sources: [ai/tasks/29-languages/implementation-log-step-3.md, 12b9c0d, src/lib/serverMessages/index.ts, src/lib/serverMessages/index.test.ts, ai/tasks/47-invite-by-email/implementation-log-step-4.md, src/lib/limits/constants.ts, supabase/functions/invite-by-email/index.ts, supabase/functions/invite-by-email/constants.ts]
last_verified: 2026-11-06
verify: grep -q 'return recognise(failure) ?? failure.message;' src/lib/serverMessages/index.ts && grep -q "^export const SESSION_REVOKED_MESSAGE = 'this device has been signed out';" src/lib/serverMessages/constants.ts && grep -q 'has every message it raises either mapped or listed as never shown, and nothing else' src/lib/serverMessages/index.test.ts && grep -q "has every code they answer with mapped" src/lib/serverMessages/index.test.ts && grep -q "import { SESSION_REVOKED_MESSAGE } from '../serverMessages/constants';" src/lib/listsApi/index.ts && grep -q "import { serverMessage } from '../serverMessages';" src/lib/listsApi/index.ts && grep -q 'serverMessage(error)' src/state/SessionContext/index.tsx && grep -q "failuresIn(join(shared, 'apple', 'constants.ts'))" src/lib/serverMessages/index.test.ts && grep -q "failuresIn(join(functions, 'invite-by-email', 'constants.ts'))" src/lib/serverMessages/index.test.ts && grep -q 'invalid_invitation: { status: 400' supabase/functions/invite-by-email/constants.ts && ! grep -q "'invalid_request'" supabase/functions/invite-by-email/*.ts && grep -q "^export const EMAIL_INVITES_CODE = 'IE001';" src/lib/limits/constants.ts && ! sed -n '/^export const LIMIT_CODES/,/as const/p' src/lib/limits/constants.ts | grep -q 'IE001' && grep -q '\[EMAIL_INVITES_CODE\]: {' src/lib/serverMessages/constants.ts && grep -q "'that is not an email address': () =>" src/lib/serverMessages/constants.ts
related: [session-revoked-write-redirects, session-still-valid-guards-writes]
indexed: false
---

The server answers in English, and nothing it sends carries a stable message id. So
[src/lib/serverMessages/index.ts](../../../src/lib/serverMessages/index.ts) recognises a failure and swaps in the
catalog's text for the active language:

- **The database** by SQLSTATE **plus exact text.** Every permission refusal is `42501`, so the code
  alone says nothing; the text is what tells the refusals apart.
- **An Edge Function** by its `code` alone. Each code has one message, written in this repo, so a
  code belongs to one function: `invite-by-email` refuses a bad body with its own `invalid_invitation`,
  because `apple.ts`'s `invalid_request` would show Apple's sentence. Never reuse another's code.
- **GoTrue** by its `code`, plus the text's shape where the text carries a number (the seconds left
  before another code may be requested, which becomes a plural) or where one code covers unrelated
  texts.

`serverMessage(failure)` is `recognise(failure) ?? failure.message`: **text it does not recognise
stays English, as it arrived (D11)**, never a generic fallback. Every `error.message` passthrough in
`src/lib/*Api/index.ts`, `SessionContext` and the sign-in modules calls `serverMessage`.

**Numbers come from the code, never parsed out of the database's text.** The limits in a limit
message come from `limits.ts`, so the English output equals the raw text exactly, `1,000` included.
Only GoTrue's seconds are read from its text, because that number exists nowhere else.

**A mapped database message's English is the database's own words**, lowercase and unpunctuated
(`you can invite 10 people by email a day`, `that is not an email address`), because the drift test
requires `recognise(failure) === failure.message`; the catalog comment tells translators to write a
proper sentence. Task 47's daily cap `IE001` sits in `limits.ts` beside `LIMIT_CODES`, **not in it**
(`EMAIL_INVITES_CODE`, `MAX_EMAIL_INVITES_PER_DAY`): `LIMIT_CODES` are the list limits a queued
write can meet, so `isLimitCode` and `humanize` are unchanged; Sharing meets the cap synchronously,
as a 400, `permanent` by its status alone.

**A reworded or new `raise`, or a new Edge Function `FAILURES` code, fails
`serverMessages.test.ts`.** Its drift test reads the migrations and, through `failuresIn`, the
`FAILURES` block of `_shared/apple.ts` and of `invite-by-email/index.ts` — a new function's block must
be added there — and needs every pair either mapped or listed in `NOT_DISPLAYED`, which holds what is
raised but never shown.
`SESSION_REVOKED_MESSAGE` lives here and is in `NOT_DISPLAYED`: `resultFor` compares the **raw**
text with it before anything is translated, because a translated message would never match
([session-revoked-write-redirects](session-revoked-write-redirects.md)). The fix for a red test is to
add or update the mapping, then extract and compile the catalogs. Never loosen the test.

**The chat's codes are a table of their own, `CHAT`.** `chatMessage(code, { resetsAt })` and `CHAT_CODES` in `serverMessages.ts` stay out of `EDGE_FUNCTIONS`/`fromEdgeFunction`: `invalid_request` is already Apple's code there with different English, and that table matches by code alone. The drift test's `answeredByTheChat` reads `supabase/functions/chat/protocol/constants.ts`'s `const FAILURES = {` … `} as const;` slice (both quote styles; `status: null` for the stream-only codes) and checks every code against `chatMessage`. `over_quota`'s app English has `{time}` (midnight UTC in the device's clock, `clockTime`); with `resetsAt: 'midnight UTC'` it equals the server's sentence, which the test asserts.

**GoTrue v2.196.0, as provoked locally (2026-10-13)** — `AUTH_SAMPLES` in the module lists them:

- `otp_expired` / "Token has expired or is invalid" covers a wrong code, a malformed code and an
  expired one alike.
- `validation_failed` / "Unable to validate email address: invalid format" for an address that is
  not one (`a@b` passes).
- `over_email_send_rate_limit` / "For security purposes, you can only request this after N
  seconds." The same code also answers "Email rate limit exceeded", which has no number and stays
  English.
- `over_request_rate_limit` and the hourly email limit **cannot be provoked locally** (no
  rate-limit header, 360,000 emails an hour), so both are unmapped and show as they arrive.
- Concurrent OTP requests slip past `max_frequency`. Do not expect the rate-limit message from a
  race.

**A failed fetch shows raw library text.** It has no code, so `serverMessage` returns it unchanged:
web shows `Failed to fetch`, and iOS says `Network request failed`, both in English in every
language.
