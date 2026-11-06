/**
 * How long a nudge from another device waits for company. Somebody adding five items sends five
 * nudges; this collapses them into one fetch, and is short enough that the screen still reads as
 * live.
 */
export const NUDGE_DEBOUNCE_MS = 300;
