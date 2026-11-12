import { t } from '@lingui/core/macro';
import type { Session } from '@supabase/supabase-js';

import { clearCachedLists } from '../../lib/listCache';
import type { Result as ApiResult } from '../../lib/listsApi/types';
import { clearCachedName } from '../../lib/nameCache';
import { clearOutbox } from '../../lib/outbox';
import { deleteAccount as deleteAccountRpc, deleteAccountWithApple } from '../../lib/profileApi';
import type { AuthState } from './types';

/**
 * Apple requires an app with Sign in with Apple to revoke Apple's token when an Apple-linked account
 * is deleted, so such an account goes through `delete-account`, on every platform: it revokes the
 * token `store-apple-token` kept at the account's last Apple sign-in, so no Apple sheet is needed.
 * Every other account is the RPC.
 */
export function deleteOnServer(session: Session): Promise<ApiResult> {
  const appleLinked = session.user.app_metadata?.providers?.includes('apple') === true;
  return appleLinked ? deleteAccountWithApple() : deleteAccountRpc();
}

/** Everything this device keeps for one account. Deletion only: signing out keeps the outbox. */
export function forgetAccount(userId: string) {
  return Promise.all([clearCachedLists(userId), clearCachedName(userId), clearOutbox(userId)]);
}

/**
 * Guards a late-resolving fetch or cache read against clobbering state that no longer belongs to it
 * — a sign-out, or a different account signing in, since the read was started.
 *
 * For the same account it keeps the session already in state, not the one `next` was built from:
 * that is whatever the read captured when it started, and `onAuthStateChange` may have replaced it
 * since — a `USER_UPDATED` carrying the name Apple sent (`appleSignIn.ts`), or a `TOKEN_REFRESHED`.
 * For one user, the session in state is never the older one.
 */
export function withSameUser(userId: string, next: AuthState) {
  return (prev: AuthState): AuthState => {
    if (prev.status !== 'signedIn' && prev.status !== 'nameRequired') return prev;
    if (prev.session.user.id !== userId) return prev;
    return next.status === 'signedIn' || next.status === 'nameRequired'
      ? { ...next, session: prev.session }
      : next;
  };
}

/**
 * The same guard, plus `loading`: the one transition that starts from `loading` rather than from an
 * already-signed-in state — `resolveRestoredSignIn` below, before anything (cache or fetch) has yet
 * said who is signed in as far as this state machine is concerned.
 */
export function withSameUserOrLoading(userId: string, next: AuthState) {
  return (prev: AuthState): AuthState => (prev.status === 'loading' ? next : withSameUser(userId, next)(prev));
}

/** A write asked for with no session to make it in. */
export function notSignedIn(): string {
  return t({ comment: 'Shown when an action needs an account and the app is signed out.', message: 'Not signed in.' });
}
