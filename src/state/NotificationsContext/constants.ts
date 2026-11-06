/**
 * A burst of nudges is one read: marking n notifications read sends n of them, one per row (task 28
 * step 1's log), and each would otherwise be a read of its own.
 */
export const NUDGE_DEBOUNCE_MS = 300;
