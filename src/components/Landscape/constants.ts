/** The screen the edges below were traced on — the iPhone 17e, and every mockup — and its top inset. */
export const TRACED_W = 390;
export const TRACED_H = 844;
export const TRACED_INSET_TOP = 47;

/**
 * The land's edges, top to bottom, each separating one of `bands[0..4]` from what lies above it —
 * `[x, y]` in points on the 390×844 mockup, sampled every 20pt off `sign-in-screen-quiet-horizon`
 * and `set-name-screen-quiet-horizon` (the shorter card leaves the lower two in view). The second and
 * third run behind the card on both, so between the ends they are drawn, not traced. `fromBottom`
 * edges keep their distance from the bottom of a taller or shorter screen; the rest keep theirs from
 * the safe area's top, below which `AuthFrame` lays out the title and card.
 */
export const EDGES: readonly { fromBottom: boolean; points: readonly (readonly [number, number])[] }[] = [
  {
    fromBottom: false,
    points: [
      [0, 338], [30, 333.3], [50, 330.3], [70, 327.7], [90, 325], [110, 323], [130, 321.3],
      [150, 320.3], [170, 320], [190, 320.7], [210, 321.7], [230, 323], [250, 324.3], [270, 325.7],
      [290, 326.7], [310, 327.3], [330, 327.3], [350, 326.7], [370, 324.7], [390, 322],
    ],
  },
  {
    fromBottom: false,
    points: [[0, 464], [19, 461.3], [100, 456], [190, 455], [280, 458], [350, 457], [375, 454.3], [390, 451]],
  },
  {
    fromBottom: false,
    points: [[0, 592], [19, 594.3], [100, 598], [200, 595], [300, 589], [375, 590.7], [390, 592.7]],
  },
  {
    fromBottom: true,
    points: [
      [0, 725.7], [20, 723], [40, 720.7], [60, 718.7], [80, 717], [100, 715.3], [120, 714.3],
      [140, 713.3], [160, 712.7], [180, 712.3], [200, 712.7], [220, 713], [240, 713.7], [260, 715],
      [280, 716.7], [300, 718.3], [320, 719.3], [340, 719.7], [360, 719], [380, 716.3], [390, 714],
    ],
  },
  {
    fromBottom: true,
    points: [
      [0, 801], [20, 802.7], [40, 804], [60, 805.7], [80, 806.7], [100, 807.7], [120, 808.3],
      [140, 808.7], [180, 808.7], [200, 808.3], [220, 807.3], [240, 806.3], [260, 805], [280, 803],
      [300, 800.7], [320, 799], [340, 797.7], [360, 797.3], [380, 798.3], [390, 800],
    ],
  },
];

/** The sun's or moon's centre: mid-screen, on the first edge's crest, so it hides the lower half. */
export const CEL_Y = 318;
export const SUN_R = 54;
export const MOON_R = 46;

/** Three birds to the sun's upper left, by day — each one's left end, from the sun's centre. */
export const BIRDS: readonly [number, number][] = [[-103, -56], [-80, -68], [-68, -42]];

/**
 * How far below an edge's lowest point its light rim fades out — the faint highlight every band's
 * top edge carries on Lists (`Band`), at the same strength.
 */
export const RIM_H = 14;

/** How far down the stars reach: the sky above the first hill. */
export const STAR_FIELD_H = 320;
