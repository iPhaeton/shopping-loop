import { costMicros, limitMicros, overQuota, priceOf, usd } from './usage.ts';

describe('costMicros', () => {
  const sonnet = priceOf('anthropic:claude-sonnet-5-5')!;

  it('prices Sonnet 5.5 exactly: $2 in, $10 out, $0.10 cache read, $2.50 cache write per million', () => {
    // 10,000 × 2 + 500 × 10 + 20,000 × 0.1 + 3,000 × 2.5 = 20,000 + 5,000 + 2,000 + 7,500
    expect(costMicros(sonnet, { input: 10_000, output: 500, cacheRead: 20_000, cacheWrite: 3_000 })).toBe(34_500);
  });

  it('prices an open-weight model, which writes no cache', () => {
    // 10,000 × 0.15 + 500 × 0.6 = 1,500 + 300
    const mistral = priceOf('mistral:mistral-small-2603')!;
    expect(costMicros(mistral, { input: 10_000, output: 500, cacheRead: 0, cacheWrite: 0 })).toBe(1_800);
  });

  it('rounds a fraction of a micro-dollar up, so the quota never counts less than was spent', () => {
    expect(costMicros(sonnet, { input: 0, output: 0, cacheRead: 1, cacheWrite: 0 })).toBe(1);
    expect(costMicros(sonnet, { input: 0, output: 0, cacheRead: 10, cacheWrite: 0 })).toBe(1);
    expect(costMicros(sonnet, { input: 0, output: 0, cacheRead: 11, cacheWrite: 0 })).toBe(2);
  });

  it('stays exact for a call at the context cap', () => {
    expect(costMicros(sonnet, { input: 60_000, output: 8_000, cacheRead: 0, cacheWrite: 0 })).toBe(200_000);
  });
});

describe('priceOf', () => {
  it('refuses a model with no price, which could not be held to the quota', () => {
    expect(priceOf('anthropic:claude-opus-4-8')).toBeNull();
    expect(priceOf('fake:scripted')).toBeNull();
    expect(priceOf('toString')).toBeNull();
  });
});

describe('the quota', () => {
  it('is over at the limit, not only past it', () => {
    const limit = limitMicros(0.02);
    expect(limit).toBe(20_000);
    expect(overQuota(19_999, limit)).toBe(false);
    expect(overQuota(20_000, limit)).toBe(true);
  });

  it('reads micro-dollars back as dollars', () => {
    expect(usd(250_000)).toBe(0.25);
  });
});
