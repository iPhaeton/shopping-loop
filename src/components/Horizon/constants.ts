/** The height of the box the hill's top edge is drawn in, along the strip's bottom. */
export const HILL_H = 20;

/**
 * The first band's top edge — a start point, then cubic segments of three points each — in a
 * 0–100 × 0–{@link HILL_H} box stretched across the strip's bottom: low under the switch on the
 * left, then a broad, nearly flat crest (y ≈ 4.5–5.5) across roughly 72–88% of the width. The sun's
 * center is a fixed {@link SUN_FROM_RIGHT}pt from the right edge, which lands inside that crest on
 * every phone width, so the hill cuts it at the same height wherever it sits. List detail's
 * `Hillside` draws this same edge, so both screens share one horizon.
 */
export const HILL_EDGE: readonly number[] = [0, 18, 25, 18, 45, 14, 62, 8, 72, 4.5, 88, 3, 100, 6];

/** How far the sun's center sits from the strip's right edge. */
export const SUN_FROM_RIGHT = 75;

/** How far above the strip's bottom the sun's center sits: on the hill's crest line, so the hill
 * hides exactly its lower half. */
export const SUN_LIFT = HILL_H - 5;

/** The celestial box's inset from the strip's right edge. */
export const CEL_RIGHT = 20;
export const CEL_W = 170;
export const CEL_R = 25;
/** Tall enough for the glow (radius `CEL_R * 2.2`) above a center lifted {@link SUN_LIFT}. */
export const CEL_H = 72;
