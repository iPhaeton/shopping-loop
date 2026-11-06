import type { DbResult } from '../db/types.ts';
import { LIMIT_CODES, SESSION_REVOKED_MESSAGE } from './constants.ts';
import type { WriteStatus } from './types.ts';

/** The caller's session was revoked mid-turn. The loop stops at once and the app signs out. */
export class SessionRevoked extends Error {
  constructor() {
    super(SESSION_REVOKED_MESSAGE);
  }
}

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
