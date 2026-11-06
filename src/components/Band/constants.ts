export const WAVE_H = 20;

/**
 * A handful of gentle wave shapes, normalized to a 0–100 × 0–{@link WAVE_H} box, cycled by row
 * index so neighbouring rows don't repeat the exact same curve. Traced against the mockup by eye;
 * expect to retune these by overlaying a simulator screenshot.
 */
export const WAVES = [
  `M0,12 C15,4 35,4 50,10 C65,16 85,16 100,8 L100,${WAVE_H} L0,${WAVE_H} Z`,
  `M0,7 C20,15 35,17 55,11 C75,5 90,3 100,9 L100,${WAVE_H} L0,${WAVE_H} Z`,
  `M0,14 C18,6 40,4 58,9 C76,14 88,17 100,11 L100,${WAVE_H} L0,${WAVE_H} Z`,
];
