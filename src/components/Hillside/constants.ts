import { SUN_LIFT } from '../Horizon/constants';

/** The strip's height: from the add bar's foot (y 224 on the mockup) to the first row (y 306). */
export const STRIP_H = 82;

/** The sun's or moon's center, from the strip's top — on the hill's crest line, as on Lists. */
export const CEL_Y = STRIP_H - SUN_LIFT;

/** Three birds to the sun's left, by day — their left ends, from the sun's center. */
export const BIRDS: readonly [number, number][] = [[-85, -31], [-64, -37], [-51, -21]];

/** A few stars low over the land by night, from the right edge (points) and the top. */
export const LOW_STARS: readonly [number, number, number, number][] = [
  [89, 7.5, 1.1, 0.75], [45.5, 18, 1.1, 0.8], [31, 24.5, 1.1, 0.9], [388, 34, 0.6, 0.8],
];
