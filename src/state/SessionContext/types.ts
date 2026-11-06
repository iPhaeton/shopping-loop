import type { Session } from '@supabase/supabase-js';
import type { ReactNode } from 'react';

import type { Result as ApiResult } from '../../lib/listsApi/types';

/**
 * Why this device reached `signedOut`, when it was not the user's own plain sign-out: `'revoked'` — a
 * write refused because the session was revoked elsewhere; `'deleted'` — this account was just
 * deleted from here. `SignInScreen` says which.
 */
export type SignOutReason = 'revoked' | 'deleted';

/**
 * A discriminated union rather than a `session | null` boolean, so a further state is one new case
 * switched on (`RootNavigator`) instead of an edit to every place the app asks "is there a session?".
 * `nameRequired` is exactly the extension this shape was built for.
 */
export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut'; reason?: SignOutReason }
  /**
   * `name: null` here always means "not yet known", never "confirmed empty" — a confirmed-empty
   * account is `nameRequired` instead. A returning user (a session restored at cold start) starts
   * here with `name: null` and stays here even if the profile fetch that would confirm it fails:
   * offline must never lock a returning user out of their cached lists over a name nobody has
   * actually found missing yet. It self-heals the next time the app cold-starts online.
   */
  | { status: 'signedIn'; session: Session; name: string | null }
  /**
   * The database confirmed this account has no name (`confirmed: true`), or the fetch that would
   * have confirmed one either way failed right after a live, interactive sign-in that just proved
   * this device has connectivity (`confirmed: false`) — a genuine anomaly, so the gate is shown
   * rather than assumed away. Both render `SetNameScreen`; `confirmed: false` gets one retry via
   * `retryName` before the person has to type anything.
   */
  | { status: 'nameRequired'; session: Session; confirmed: boolean };

/**
 * Mutations report failure by returning it rather than throwing, so the calling screen can render
 * the message. Every one of these can fail — this is the app's first async failure surface, and
 * nothing here may fail silently.
 */
export type Result = { error: string | null };

export type SessionContextValue = {
  state: AuthState;
  /** Emails a six-digit code, creating the account if the address is new. */
  requestCode: (email: string) => Promise<Result>;
  verifyCode: (email: string, code: string) => Promise<Result>;
  /** `reason: 'revoked'` marks a sign-out forced by a write refused for a session revoked elsewhere,
   * so `SignInScreen` can say why. Omitted for a sign-out the user chose themselves. */
  signOut: (reason?: 'revoked') => Promise<Result>;
  /** `scope: 'global'` — revokes every device the account is signed in on. */
  signOutEverywhere: () => Promise<Result>;
  /**
   * Deletes the account, and every list it is the only owner of, through the `delete_account` RPC
   * — or, for an Apple-linked account, through the `delete-account` function, which revokes Apple's
   * token first. Returns `listsApi`'s richer `Result`, as `setName` does, so `AccountScreen` can
   * tell a revoked session and an offline failure apart. A failure changes nothing on this device.
   * A success clears the account's list cache, name cache and outbox — the one path that discards
   * the outbox — and always ends `signedOut` with `reason: 'deleted'`.
   */
  deleteAccount: () => Promise<ApiResult>;
  signInWithGoogle: () => Promise<Result>;
  /** iOS only: `SignInScreen` shows Apple's button nowhere else. */
  signInWithApple: () => Promise<Result>;
  /**
   * Sets the signed-in account's name — from `SetNameScreen` (the gate) or from `AccountScreen` (an
   * edit); both land the same way. Returns `listsApi`'s richer `Result` (`verdict` +
   * `sessionRevoked`), not this module's plain one: both callers reproduce `SharingScreen.run()`'s
   * pattern themselves — a `sessionRevoked` refusal hands off to `signOut('revoked')`, and a
   * `retryable` one earns its own "you need a connection" sentence. On success, `AuthState` and the
   * on-device cache are updated together before this resolves.
   */
  setName: (name: string) => Promise<ApiResult>;
  /**
   * One retry of the profile fetch, for a `nameRequired` state that arrived `confirmed: false` — a
   * fetch failure right after a live sign-in, not a database-confirmed empty name. `SetNameScreen`
   * calls this once on mount so a person whose account already has a name (signing in on a new
   * device, offline at that exact instant) isn't asked to type one that would silently overwrite it.
   * A no-op outside that one state.
   */
  retryName: () => void;
};

export type Props = { children: ReactNode };
