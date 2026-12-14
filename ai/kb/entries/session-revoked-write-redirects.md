---
id: session-revoked-write-redirects
title: A write refused for a revoked session redirects to sign-in instead of erroring, and stays queued
type: decision
status: current
tags: [state, auth, outbox, architecture]
sources: [ai/tasks/15-session-revocation/implementation-log-step-2.md, ai/tasks/17-user-names/implementation-log-step-1.md, ai/tasks/18-share-by-name/implementation-log-step-1.md, ai/tasks/19-remove-oneself/implementation-log-step-1.md, ai/tasks/25-account-deletion/implementation-log-step-3.md, src/lib/listsApi/index.ts, src/state/useOutbox/index.ts, src/state/ListsContext/index.tsx, src/state/SessionContext/index.tsx, src/screens/SharingScreen/index.tsx, src/screens/AccountScreen/index.tsx, src/screens/SetNameScreen/index.tsx, src/screens/SignInScreen/index.tsx, src/components/ListsForSignedInUser/index.tsx, ai/tasks/28-invitations/implementation-log-step-3.md, ai/tasks/28-invitations/implementation-log-step-4.md, src/screens/NotificationsScreen/index.tsx, src/screens/BlockedPeopleScreen/index.tsx, src/lib/notificationsApi/index.ts, d3e2d05, c639ae5, ai/tasks/29-languages/implementation-log-step-2.md, 868b797, ai/tasks/29-languages/implementation-log-step-3.md, 12b9c0d, src/lib/serverMessages/index.ts, ai/tasks/47-invite-by-email/implementation-log-step-4.md, ai/tasks/49-item-notes/implementation-log-step-1.md, 1bf030c, supabase/migrations/20261127000000_item_notes.sql]
last_verified: 2026-11-29
verify: grep -A2 'if (sessionRevoked) {' src/state/useOutbox/index.ts | grep -q 'onSessionRevoked();' && test "$(grep -n 'if (sessionRevoked) {' src/state/useOutbox/index.ts | head -1 | cut -d: -f1)" -lt "$(grep -n 'dropDependents(rest, op)' src/state/useOutbox/index.ts | head -1 | cut -d: -f1)" && grep -q 'onSessionRevoked: () => void;' src/state/useOutbox/index.ts && grep -q 'onSessionRevoked: () => void;' src/state/ListsContext/types.ts && ! grep -qE "import .*SessionContext" src/state/ListsContext/index.tsx && grep -A2 'if (sessionRevoked) {' src/screens/SharingScreen/useSharingScreen.ts | grep -q "signOut('revoked')" && test "$(grep -A1 'if (sessionRevoked) {' src/screens/AccountScreen/useAccountScreen.ts | grep -c "void signOut('revoked');")" -ge 2 && grep -A2 'if (sessionRevoked) {' src/screens/SetNameScreen/useSetNameScreen.ts | grep -q "signOut('revoked')" && test "$(grep -A1 -E 'if \((result\.)?sessionRevoked\) \{' src/screens/NotificationsScreen/useNotificationsScreen.ts | grep -c "void signOut('revoked');")" -ge 2 && grep -A1 'if (result.sessionRevoked) {' src/screens/BlockedPeopleScreen/useBlockedPeopleScreen.ts | grep -q "void signOut('revoked');" && grep -q "signOut: (reason?: 'revoked') => Promise<Result>;" src/state/SessionContext/types.ts && grep -A4 "case 'revoked':" src/screens/SignInScreen/utils.ts | grep -q "message: 'You were signed out on another device.'" && grep -q 'noticeFor(state.reason)' src/screens/SignInScreen/index.tsx && grep -q "sessionRevoked: error.code === '42501' && error.message === SESSION_REVOKED_MESSAGE" src/lib/listsApi/index.ts && grep -q "onSessionRevoked={() => void signOut('revoked')}" src/components/ListsForSignedInUser/index.tsx
related: [session-still-valid-guards-writes, writes-retry-from-an-outbox, writes-can-land-on-a-tombstone, account-deletion-forces-signed-out-and-clears-twice, server-messages-recognised-on-the-phone]
---

`session_still_valid()` raises `42501` with the exact message `'this device has been signed out'` for
a write whose device was signed out elsewhere
([session-still-valid-guards-writes](session-still-valid-guards-writes.md)). `resultFor` in
[listsApi.ts](../../../src/lib/listsApi/index.ts) matches that string — not just the errcode, which every
other permission refusal in this schema also raises — and sets `Result.sessionRevoked` *before*
`writeResult` calls `humanize()`, which would otherwise collapse it to the same generic sentence as an
ordinary role refusal. **The flag is read from the raw text**: `resultFor` computes it from
`error.message` while the `error` it returns goes through `serverMessage`, since a translated message
would never match. `SESSION_REVOKED_MESSAGE` lives in `src/lib/serverMessages/constants.ts`, listed in
`NOT_DISPLAYED`, and `listsApi.ts` imports it
([server-messages-recognised-on-the-phone](server-messages-recognised-on-the-phone.md)).

**One detection point, and every caller reacts to the flag instead of rendering anything — but not
through a shared funnel.** Seven of the twenty guarded RPCs are outbox writes, reached through
`useOutbox.flush`. The other thirteen are called synchronously, and each *call site* checks
`sessionRevoked` for itself, inline — there is no second shared helper the way `useOutbox.flush` is
for the outbox side. `SharingScreen`'s `run()` covers `invite_to_list`, `invite_by_email` (reached
through the `invite-by-email` Edge Function, whose failure `functionResult` hands to `resultFor`
with the database's status and words intact), `withdraw_invitation`,
`set_member_role`, `remove_member` and `leave_list`; `set_name` has **two** — `AccountScreen`'s
`saveName()` and `SetNameScreen`'s `submit()` — and `delete_account` one, `AccountScreen`'s
`pressConfirmDelete()`, so `AccountScreen` holds two inline checks. `NotificationsScreen` holds two
too: `answer()` (accept, decline, block) and its read-marking (`mark_notifications_read`); and
`BlockedPeopleScreen`'s `unblock()` one (`unblock_user`). None is routed through another. All paths ultimately call `resultFor` (`writeResult` spreads its return before
rewriting `.error`), so `sessionRevoked` is computed once, but the reaction to it — `if
(sessionRevoked) { void signOut('revoked'); return; }` — is copied at each synchronous call site
rather than factored out; a new synchronous call site would repeat it again. None of
them ever render `humanize()`'s generic sentence or the raw database message for this case; the
device redirects before either would paint.

**The chat is a seventh caller.** `ChatProvider` ([src/state/ChatContext/index.tsx](../../../src/state/ChatContext/index.tsx)) checks `sessionRevoked` inline and calls `signOut('revoked')` for a chat refused before its stream, for an in-stream `error` 42501 with no `done` (outcome `failed`), and for the `delete_account` device action's result. The flag comes from `failure()` in `chatApi.ts`, which compares the raw code and message with `SESSION_REVOKED_MESSAGE` before any translation.

**The outbox write is not dropped — it is the one `permanent`-verdict case that is not.**
[writes-retry-from-an-outbox](writes-retry-from-an-outbox.md)'s rule is "only a refusal removes a
write"; a `sessionRevoked` refusal is `verdict: 'permanent'` too (`403` → `permanent` in
`verdictFor`), but `flush` intercepts it before reaching that branch, calls `onSessionRevoked()`, and
returns — skipping `setError`, `persist`, `dropDependents`, and `hydrate()` entirely. The write itself
was never wrong, only this device's credentials were, so the op is left exactly as it was persisted at
the head of the queue on disk and replays once the user signs back in — the same "unsent writes flush
at the next sign-in" behavior `SessionContext` already gives an ordinary local sign-out (the outbox is
deliberately not cleared on one). Skipping `hydrate()`/`setError` also avoids doing pointless work on a
provider about to unmount: `RootNavigator` swaps its stack to `SignInScreen` the instant
`SessionContext.state` flips to `signedOut`.

**`ListsProvider` learns about this without ever importing `useSession()`.** It takes a new required
`onSessionRevoked: () => void` prop, threaded straight into `useOutbox`; the callback is opaque, so the
provider's existing "nothing here consults the session" invariant holds (see
[writes-retry-from-an-outbox](writes-retry-from-an-outbox.md): do not reach for `useSession()` inside
`ListsContext`). `ListsForSignedInUser` — already the seam between `SessionContext` and
`ListsProvider` — supplies `() => void signOut('revoked')`.

**The reason crosses a ref, not a new event.** `supabase.auth.onAuthStateChange`'s callback only ever
sees the resulting session, never why it changed. `SignOutReason` is `'revoked' | 'deleted'`; a plain
`useRef<SignOutReason | undefined>` is set immediately before `supabase.auth.signOut` is called and
read-then-cleared the next time the listener fires, landing on `AuthState`'s `signedOut` case as
`reason`. `SessionContext.signOut` still takes only `reason?: 'revoked'`; `'deleted'` is set by
`deleteAccount` alone, and a `deleted` state is sticky — `enterSignedOut` keeps it against any later
sign-out event, this redirect's `signOut('revoked')` included
([account-deletion-forces-signed-out-and-clears-twice](account-deletion-forces-signed-out-and-clears-twice.md)).
`signOutEverywhere` and the initial `getSession()` restore stay reason-less. `SignInScreen` renders
one notice per reason from `noticeFor`, a `switch` over `SignOutReason` returning a translated
string — `revoked` is `"You were signed out on another device."` — so a new reason does not compile
until it has copy (a missing case leaves the function without a return).

**What to do:** a new write path that should redirect rather than drop on this refusal reads
`sessionRevoked` off the `Result` its caller already gets back and calls `signOut('revoked')` (or,
inside the outbox, the `onSessionRevoked` callback) — do not add a second detection point;
`resultFor` is already shared by every caller. A synchronous call site copies the three-line check
rather than reaching for a helper that does not exist yet; five screens now copy it, so introducing
one is fair game, but nothing here forces it. The `verify:` command asserts the outbox's interception
happens before the write is ever dropped (`dropDependents`), that `ListsContext.tsx` still never
imports `SessionContext`, that every synchronous call site reacts to the flag (both of
`AccountScreen`'s and of `NotificationsScreen`'s), that the `revoked` reason reaches `SignInScreen`'s `noticeFor`, and that `resultFor` compares the raw
text with `SESSION_REVOKED_MESSAGE`.
