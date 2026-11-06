import type { DbResult } from '../db/index.ts';

/**
 * What a write did, as the model is told: copied from `resultFor`, `verdictFor` and `writeResult` in
 * `src/lib/listsApi/index.ts` rather than re-derived, and read from the status and the SQLSTATE, never the
 * message text — except for the one message that means the session is gone.
 *
 * - `applied`: the write is in the database.
 * - `in_bin`: the database's `write_outcome` `target_deleted`. Nothing changed, because the list or
 *   the item is in the bin. Not a success: the model can offer a restore.
 * - `refused`: the database said no, with its SQLSTATE and its own `raise` text (`42501`, `P0002`,
 *   `22023`, `LM001`–`LM003`, …).
 * - `failed`: the network or the server; nothing is known to have changed.
 */
export type WriteStatus = {
  status: 'applied' | 'in_bin' | 'refused' | 'failed';
  code: string | null;
  message: string | null;
};

/** `session_still_valid()`'s words, and the ones `callerOf` answers a revoked session with. */
export const SESSION_REVOKED_MESSAGE = 'this device has been signed out';

/** The caller's session was revoked mid-turn. The loop stops at once and the app signs out. */
export class SessionRevoked extends Error {
  constructor() {
    super(SESSION_REVOKED_MESSAGE);
  }
}

/** `src/lib/limits/constants.ts`'s `LIMIT_CODES`. */
const LIMIT_CODES: readonly string[] = ['LM001', 'LM002', 'LM003'];

export function writeStatus({ data, error, status }: DbResult): WriteStatus {
  if (!error) {
    return { status: data === 'target_deleted' ? 'in_bin' : 'applied', code: null, message: null };
  }

  const code = error.code ?? '';
  if (code === '42501' && error.message === SESSION_REVOKED_MESSAGE) throw new SessionRevoked();

  // A duplicate key is this caller's own insert already in place.
  if (code === '23505') return { status: 'applied', code: null, message: null };

  // PostgREST answers `P0002` with 500, and the limits are named for the same reason `verdictFor`
  // names them: the code decides, not the status.
  if (code === 'P0002' || LIMIT_CODES.includes(code)) return refused(code, error.message);

  // Status 0 is a failed fetch. 401 is an expired token, which the app would refresh and resend.
  if (status === 0 || status >= 500 || status === 401) {
    return { status: 'failed', code: null, message: error.message };
  }
  if (status >= 400) return refused(code, error.message);
  return { status: 'failed', code: null, message: error.message };
}

function refused(code: string, message: string): WriteStatus {
  return { status: 'refused', code, message };
}
