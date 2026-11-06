/**
 * A write that lands within one normal online round trip should never paint at all — only one
 * still unacknowledged after this long is worth interrupting the screen for. Without the delay,
 * `pending` ticking 0 → 1 → 0 across a fast, healthy request flashes this banner on every write.
 */
export const SHOW_AFTER_MS = 400;
