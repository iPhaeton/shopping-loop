/**
 * The statistics of the comparison report (task 41 step 5, item 6 of
 * ai/suggestions/chat-eval-comparable-runs.md): a 95% range for a rate, and whether two rates differ by more
 * than chance explains. A model isn't deterministic, so a case's k of n on one chat version against its k of n
 * on another says little alone: with 5 runs a side, even 1 of 5 against 4 of 5 is often chance.
 */

/** The two-sided 95% point of the normal distribution. */
const Z = 1.959963984540054;

/** A difference is flagged when Fisher's exact test gives a p below this. */
export const FLAG_P = 0.05;

/**
 * The Wilson 95% range of k of n, as fractions, or `null` when there is no run. Unlike the plain
 * `p ± z·√(p(1−p)/n)`, it never collapses to a point at 0 of n or n of n, where a few runs say least.
 *
 * @param {number} k
 * @param {number} n
 * @returns {{ low: number, high: number } | null}
 */
export function wilson(k, n) {
  if (n === 0) return null;
  const p = k / n;
  const z2 = Z * Z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z / (1 + z2 / n)) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

/** `ln(n!)` for every n asked so far. */
const logFactorials = [0];

function logFactorial(n) {
  while (logFactorials.length <= n) logFactorials.push(logFactorials[logFactorials.length - 1] + Math.log(logFactorials.length));
  return logFactorials[n];
}

const logChoose = (n, k) => logFactorial(n) - logFactorial(k) - logFactorial(n - k);

/**
 * The two-sided p of Fisher's exact test on k1 of n1 against k2 of n2: with the four totals fixed, the chance of
 * a table as unlikely as the one seen, or less likely. Exact, so right at a handful of runs, where a
 * chi-squared test is not.
 *
 * @param {number} k1
 * @param {number} n1
 * @param {number} k2
 * @param {number} n2
 */
export function fisher(k1, n1, k2, n2) {
  const hits = k1 + k2;
  const all = logChoose(n1 + n2, hits);
  const chance = (x) => Math.exp(logChoose(n1, x) + logChoose(n2, hits - x) - all);
  const seen = chance(k1);
  let p = 0;
  for (let x = Math.max(0, hits - n2); x <= Math.min(n1, hits); x += 1) {
    const each = chance(x);
    // A relative tolerance: two tables equally likely may differ in the last bits of a float.
    if (each <= seen * (1 + 1e-7)) p += each;
  }
  return Math.min(1, p);
}

/**
 * The smallest gap in rate that Fisher's test flags with n1 and n2 runs: `{ k1, k2, p }`, the least lopsided
 * pair it flags, or `null` when none can be, as with 3 runs a side (0 of 3 against 3 of 3 gives p = 0.1).
 *
 * @param {number} n1
 * @param {number} n2
 * @returns {{ k1: number, k2: number, p: number } | null}
 */
export function narrowestFlag(n1, n2) {
  let best = null;
  for (let k1 = 0; k1 <= n1; k1 += 1) {
    for (let k2 = 0; k2 <= n2; k2 += 1) {
      const gap = Math.abs(k1 / n1 - k2 / n2);
      if (best && gap >= best.gap) continue;
      const p = fisher(k1, n1, k2, n2);
      if (p < FLAG_P) best = { k1, k2, p, gap };
    }
  }
  return best && { k1: best.k1, k2: best.k2, p: best.p };
}
