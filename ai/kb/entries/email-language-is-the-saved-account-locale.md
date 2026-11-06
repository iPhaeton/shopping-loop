---
id: email-language-is-the-saved-account-locale
title: The sign-in code email's language is the account's saved user_metadata.locale — sent with a new address's code request, kept current by useAccountLocale, which App.tsx mounts, so a signed-out user gets their last session's language
type: decision
status: current
tags: [i18n, auth, email, otp, supabase]
sources: [ai/tasks/29-languages/implementation-log-step-6.md, 1b1ded3, src/state/SessionContext/index.tsx, src/state/useAccountLocale.ts, App.tsx, src/components/AccountLocale/index.tsx]
last_verified: 2026-11-06
verify: grep -q '^  useAccountLocale();' src/components/AccountLocale/index.tsx && grep -q '<AccountLocale />' App.tsx && ! grep -qE '^import .*useAccountLocale|^ *useAccountLocale\(\)' src/state/SessionContext/index.tsx && grep -q 'isAppLocale(locale) && { data: { locale } }' src/state/SessionContext/index.tsx && grep -q 'isAppLocale(active)' src/state/useAccountLocale.ts && grep -q 'saveUserMetadata({ locale: active })' src/state/useAccountLocale.ts
related: [user-metadata-writes-are-serialized, otp-email-templates-carry-the-code]
indexed: false
---

GoTrue renders the sign-in code email before anyone is signed in, and the only per-user data its
template sees is the account's `user_metadata` (`.Data`). So the email is written in
`user_metadata.locale` ([otp-email-templates-carry-the-code](otp-email-templates-carry-the-code.md)),
and the app keeps that value at the language it shows:

- **A new address:** `SessionContext`'s `requestCode` sends `signInWithOtp({ options: { data: {
  locale } } })` from `i18n.locale`. GoTrue applies `data` **only when it creates the user**.
- **Signed in:** `useAccountLocale` writes `locale` when it differs from the saved value, at
  session start and on a language change. A failed write is **not retried** within the session;
  the next session start tries again. A miss costs one email in the previous language.
- **Pseudo is never saved.** Both paths go through `isAppLocale`, which excludes `pseudo`.

**Accepted limit:** `/otp`'s `data` is ignored for an existing account, so a signed-out user's next
email is in the language of their last session. The first email after they change the device's
language arrives in the old one. Apple and Google sign-ins never send this email.

**The hook is mounted from `App.tsx`, through `AccountLocale`, not inside `SessionProvider`.** Seven
test suites render `SessionProvider` with a session and an `auth` mock that has no `updateUser`, and a
write from inside the provider would break them all. Keep it outside.

Every write goes through `saveUserMetadata`, never a bare `updateUser`, because it can race Apple's
name save ([user-metadata-writes-are-serialized](user-metadata-writes-are-serialized.md)).
