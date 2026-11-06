/** Backoff floor and ceiling. Doubling from one second gets to the cap in six attempts. */
export const FIRST_RETRY_MS = 1_000;
export const MAX_RETRY_MS = 30_000;
