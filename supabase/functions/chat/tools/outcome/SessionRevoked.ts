import { SESSION_REVOKED_MESSAGE } from './constants.ts';

/** The caller's session was revoked mid-turn. The loop stops at once and the app signs out. */
export class SessionRevoked extends Error {
  constructor() {
    super(SESSION_REVOKED_MESSAGE);
  }
}
