import { FLAG_P, fisher, narrowestFlag, wilson } from './stats.mjs';

describe("Fisher's exact test, two-sided", () => {
  // Worked by hand from the hypergeometric probabilities, e.g. 0 of 3 against 3 of 3: 2 tables of 20.
  it.each([
    [0, 3, 3, 3, 2 / 20],
    [0, 5, 5, 5, 2 / 252],
    [1, 5, 5, 5, 10 / 210],
    [1, 5, 4, 5, 52 / 252],
    [0, 5, 4, 5, 10 / 210],
  ])('gives %i of %i against %i of %i p = %f', (k1, n1, k2, n2, p) => {
    expect(fisher(k1, n1, k2, n2)).toBeCloseTo(p, 10);
    expect(fisher(k2, n2, k1, n1)).toBeCloseTo(p, 10);
  });

  it('gives 1 for two sides alike, and never more', () => {
    expect(fisher(3, 3, 3, 3)).toBe(1);
    expect(fisher(2, 4, 2, 4)).toBeLessThanOrEqual(1);
    expect(fisher(2, 4, 2, 4)).toBeCloseTo(1, 10);
  });
});

describe('the Wilson 95% range', () => {
  it('never collapses at none or all, where a few runs say least', () => {
    expect(wilson(0, 3)).toEqual({ low: 0, high: expect.closeTo(0.5615, 4) });
    expect(wilson(3, 3)).toEqual({ low: expect.closeTo(0.4385, 4), high: 1 });
  });

  it('narrows with more runs, and is null with none', () => {
    const range = wilson(134, 144) as { low: number; high: number };
    expect(range.low).toBeCloseTo(0.8769, 4);
    expect(range.high).toBeCloseTo(0.9618, 4);
    expect(wilson(0, 0)).toBeNull();
  });
});

describe('the narrowest gap that can be flagged', () => {
  it('is none at 3 runs a side, and 0 of 5 against 4 of 5 at 5', () => {
    expect(narrowestFlag(3, 3)).toBeNull();
    expect(narrowestFlag(5, 5)).toEqual({ k1: 0, k2: 4, p: expect.closeTo(10 / 210, 10) });
    expect((narrowestFlag(5, 5) as { p: number }).p).toBeLessThan(FLAG_P);
  });
});
