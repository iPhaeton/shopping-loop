/** Tall enough for the sun's glow above the hill it sinks behind. Everything is placed from here. */
export const FOOTER_H = 170;

/** Distances below are traced on the 390×844 mockups, whose bottom this footer's bottom is. */
export const TRACED_W = 390;
export const TRACED_BOTTOM = 844;

/**
 * The near hill, in `bands[0]`, and the land in front of it, in `bands[1]` — `[x, y]` on the mockup,
 * traced every 20pt off `account-screen-quiet-horizon` (the same edges in its moonlit twin). The near hill's crest sits under the sun, as on Lists.
 */
export const HILL: readonly (readonly [number, number])[] = [
  [0, 749], [20, 749], [40, 748.7], [60, 748.3], [80, 747.7], [100, 747], [120, 746], [140, 745],
  [160, 743.3], [180, 741.7], [200, 739.7], [220, 737.7], [240, 735.3], [260, 733.2], [280, 731.7],
  [300, 730.7], [320, 730.2], [340, 730], [360, 730.5], [380, 731.3], [390, 732.3],
];
export const FRONT: readonly (readonly [number, number])[] = [
  [0, 786], [20, 784.3], [40, 782.7], [60, 781.7], [80, 780.7], [100, 780], [120, 779.3], [140, 779],
  [160, 778.7], [180, 779], [200, 779.3], [220, 780], [240, 781], [260, 782.3], [280, 784],
  [300, 785.7], [340, 787], [360, 786.3], [380, 784], [390, 782],
];

/** How far below an edge's lowest point its light rim fades out, as on `Landscape`. */
export const RIM_H = 14;

/** The disc's centre, on the hill's crest line so the hill hides its lower half. */
export const CEL_Y = 730;
export const SUN_R = 30;
export const MOON_R = 27;

/** Three birds to the sun's upper left, by day — each one's left end, from the sun's centre. The
 * same flock as List detail's `Hillside`. */
export const BIRDS: readonly [number, number][] = [[-86, -31], [-64, -39], [-51, -21]];
