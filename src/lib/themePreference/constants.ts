import type { ThemePreference } from './types';

export const VERSION = 1;

/**
 * One key per device, not per account: the choice applies on the signed-out screens too, and
 * survives an account switch. Never sent to the server.
 */
export const KEY = 'theme-preference';

/**
 * For anyone who never chose. `'auto'` joined the stored values without a version bump: a `'day'`
 * or `'night'` stored before it existed is still read as chosen.
 */
export const DEFAULT: ThemePreference = 'auto';
