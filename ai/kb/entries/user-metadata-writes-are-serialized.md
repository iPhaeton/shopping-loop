---
id: user-metadata-writes-are-serialized
title: Two concurrent updateUser calls lose a user_metadata key — GoTrue merges without a lock and auth-js does not queue, so every metadata write goes through saveUserMetadata
type: gotcha
status: current
tags: [auth, supabase, apple, i18n, concurrency]
sources: [ai/tasks/29-languages/implementation-log-step-6.md, 79e15a6, src/lib/userMetadata.ts, src/lib/appleSignIn/index.ts]
last_verified: 2026-11-06
verify: grep -q 'queue.then(() => supabase.auth.updateUser({ data }))' src/lib/userMetadata.ts && test -z "$(grep -rl 'updateUser(' src | grep -v '\.test\.' | grep -vx 'src/lib/userMetadata.ts')" && grep -q 'saveUserMetadata({ full_name: name })' src/lib/appleSignIn/index.ts
related: [email-language-is-the-saved-account-locale]
indexed: false
---

GoTrue's `PUT /user` merges `data` into `user_metadata` read-modify-write, **with no lock**. Two
writes in flight at once lose one key: against the local stack (GoTrue v2.196.0, 2026-10-14), 20 of
20 concurrent pairs lost a key, and sequential pairs never did. auth-js 2.112.4 is lockless by
default, so it does not queue `updateUser` calls either.

**The two writers do meet.** Apple's first sign-in saves the only copy of the name Apple ever sends
(`saveSuggestedName` in `appleSignIn.ts`, as `full_name`) at the moment the session start saves the
app's language (`useAccountLocale`,
[email-language-is-the-saved-account-locale](email-language-is-the-saved-account-locale.md)). A lost
`full_name` cannot be asked for again.

**What to do:** every metadata write goes through `saveUserMetadata` in
[src/lib/userMetadata.ts](../../../src/lib/userMetadata.ts). It chains each call after the previous
one, so a new writer must use it too, never a bare `supabase.auth.updateUser`. The `verify:` fails
on any `updateUser(` call in non-test `src/` outside that module. Retire this entry if GoTrue gains
a locked merge or auth-js queues `updateUser` again.

**A `null` value deletes the key.** GoTrue removes a `user_metadata` key sent as `null` rather than storing `null` (local stack, 2026-10-30: after `saveUserMetadata({ ai_chat_consent: null })`, `raw_user_meta_data ? 'ai_chat_consent'` was false). The assistant's consent (D9) is `user_metadata.ai_chat_consent = { version: 1, at }`, written and withdrawn only through `saveUserMetadata`; read "withdrawn" as the key being absent.
