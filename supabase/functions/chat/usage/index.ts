import { MILLION, PRICES } from './constants.ts';
import type { Price, Usage } from './types.ts';

/**
 * What a model call costs, and whether an account may make another today.
 *
 * Prices are per million tokens, held in millionths of a US dollar, so that a token's price in
 * micro-dollars is the per-million price in dollars and every sum stays an integer. A model is added
 * by adding its row; a model with no row cannot be held to the quota, so `adapterFor` refuses it.
 */

export function priceOf(model: string): Price | null {
  return Object.hasOwn(PRICES, model) ? PRICES[model] : null;
}

/**
 * Rounded up to the next micro-dollar, so the quota never counts less than was spent. Exact: every
 * product is an integer far below 2^53, and an integer quotient divides exactly.
 */
export function costMicros(price: Price, usage: Usage): number {
  const total =
    usage.input * price.input +
    usage.output * price.output +
    usage.cacheRead * price.cacheRead +
    usage.cacheWrite * price.cacheWrite;
  return Math.ceil(total / MILLION);
}

export function limitMicros(usd: number): number {
  return Math.round(usd * MILLION);
}

/** At the limit is over it: the call that would cross it is the one refused. */
export function overQuota(todayMicros: number, limit: number): boolean {
  return todayMicros >= limit;
}

export function usd(micros: number): number {
  return micros / MILLION;
}
