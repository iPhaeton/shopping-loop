import type { Role } from '../../state/types';

export type Result = {
  error: string | null;
  verdict: Verdict;
  outcome?: WriteOutcome;
  /**
   * True exactly when `session_still_valid()` refused this write because the device's session was
   * revoked elsewhere — distinguished from an ordinary `42501` by message text, since both share the
   * errcode. Read from the raw text, before `serverMessage` translates it and before `writeResult`
   * calls `humanize()`, either of which would otherwise erase the distinction.
   */
  sessionRevoked?: boolean;
};

/**
 * How the outbox is meant to read a failure.
 *
 * - `applied` — the write is already in the database. A retry caught up with itself.
 * - `retryable` — nothing is wrong with the write; the network or the server is. Send it again.
 * - `permanent` — the database refused it and always will. Drop it and tell the user.
 */
export type Verdict = 'ok' | 'applied' | 'retryable' | 'permanent';

/**
 * What a successful write says about its target, from the database's `write_outcome` enum.
 *
 * `target_deleted` is **not** a failure and must not be classified as one: the request was accepted,
 * the caller was allowed to make it, and the write simply had nothing live to land on because
 * somebody put the list or the item in the bin. It arrives alongside `verdict: 'ok'` for exactly
 * that reason — the outbox is right to consider the request delivered, and it is the provider that
 * decides whether to offer a restore, from the role it already holds.
 */
export type WriteOutcome = 'applied' | 'target_deleted';

/** Structural, so this module stays the only one importing anything from supabase-js. */
export type Failure = { message: string; code?: string | null } | null;

/**
 * What `supabase.functions.invoke` hands back when a call fails — structural, since only
 * `supabase.ts` may import supabase-js's error classes at runtime.
 */
export type FunctionFailure = { name: string; message: string; context?: unknown };

export type ItemRow = {
  id: string;
  title: string;
  done_at: string | null;
  deleted_at: string | null;
  created_at: string;
  note: string | null;
};
export type ListRow = { id: string; name: string; deleted_at: string | null };
export type MembershipRow = { role: Role; created_at: string; lists: ListRow };
