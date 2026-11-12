import type { DbResult } from '../db/types.ts';
import { LIMIT_CODES, SESSION_REVOKED_MESSAGE } from './constants.ts';
import { SessionRevoked } from './SessionRevoked.ts';
import type { CardOutcome, WriteStatus } from './types.ts';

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

/**
 * A decided call's result as its card shows it (step 7c). A single result gives its own `status`, or
 * `failed` when it is an error. **A batch** (`add_items`, `set_items_deleted`, the batch `rename_item`)
 * returns one row per write, so its card gets one answer for them all:
 *
 * - every row applied: `applied`;
 * - some applied: `partly_applied`, with `counts`;
 * - none applied: the rows' own status, and their code and message when every row has the same status
 *   and code, else the first row's status alone, since one row's reason would not hold for the rest.
 */
export function cardOutcome(content: unknown, isError: boolean): CardOutcome {
  if (Array.isArray(content)) {
    const rows = content.map((row) => (row ?? {}) as { status?: unknown; code?: unknown; message?: unknown });
    const done = rows.filter(({ status }) => status === 'applied').length;
    if (done === rows.length) return { status: 'applied', code: null, message: null };
    if (done > 0) return { status: 'partly_applied', code: null, message: null, counts: { done, total: rows.length } };
    const [first] = rows;
    const agree = rows.every(({ status, code }) => status === first.status && code === first.code);
    return {
      status: text(first.status) ?? 'failed',
      code: agree ? text(first.code) : null,
      message: agree ? text(first.message) : null,
    };
  }
  const said = (content ?? {}) as { status?: unknown; code?: unknown; message?: unknown };
  const status = !isError && typeof said.status === 'string' ? said.status : 'failed';
  return { status, code: text(said.code), message: text(said.message) };
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}
