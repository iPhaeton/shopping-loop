/**
 * What a model call costs, and whether an account may make another today.
 *
 * Prices are per million tokens, held in millionths of a US dollar, so that a token's price in
 * micro-dollars is the per-million price in dollars and every sum stays an integer. A model is added
 * by adding its row; a model with no row cannot be held to the quota, so `adapterFor` refuses it.
 */
export type Usage = { input: number; output: number; cacheRead: number; cacheWrite: number };

type Price = Usage;

const MILLION = 1_000_000;

/**
 * Keyed `provider:model`. Cache writes are the 5-minute kind, the only one the Anthropic adapter asks
 * for. The open-weight hosts write no cache: their `cacheRead` is the host's price for a cached
 * prompt token, or the input price when it has none (task 36 step 4).
 */
export const PRICES: Record<string, Price> = {
  // Anthropic's API price list (platform.claude.com/docs/en/about-claude/pricing), 2026-10-28: $2 in,
  // $10 out, $0.10 a cache read (0.05x the input price; it was $0.20 on 2026-10-06), $2.50 a cache
  // write.
  'anthropic:claude-sonnet-5-5': {
    input: 2_000_000,
    output: 10_000_000,
    cacheRead: 100_000,
    cacheWrite: 2_500_000,
  },
  // The same list, the same day: $0.10 in, $0.50 out, $0.01 a cache read, $0.125 a cache write. These
  // hold for prompts up to 100,000 tokens, far above a chat's cap (`CHAT_MAX_CONTEXT_TOKENS`, 60,000).
  'anthropic:claude-haiku-5-5': {
    input: 100_000,
    output: 500_000,
    cacheRead: 10_000,
    cacheWrite: 125_000,
  },
  // The same list, the same day: $4 in, $20 out, $0.20 a cache read, $5 a cache write.
  'anthropic:claude-opus-5-5': {
    input: 4_000_000,
    output: 20_000_000,
    cacheRead: 200_000,
    cacheWrite: 5_000_000,
  },
  // Mistral Small 4 (docs.mistral.ai/models/mistral-small-4-0-26-03), 2026-10-28: $0.15 in, $0.60
  // out. A cached token is billed at 10% of the input price (docs.mistral.ai/api/endpoint/chat), but
  // its usage names no cached tokens, so every prompt token counts as input.
  'mistral:mistral-small-2603': {
    input: 150_000,
    output: 600_000,
    cacheRead: 15_000,
    cacheWrite: 0,
  },
  // Scaleway Generative APIs, serverless, Paris (scaleway.com/en/pricing/model-as-a-service/),
  // 2026-10-29, in euros, converted at the ECB's reference rate of 2026-10-28, 1 EUR = 1.1133 USD
  // (exact: euro cents × 11,133 micro-dollars). None of these lists a cached price, so a cached token
  // counts at the input price. €0.60 in, €3.60 out.
  'scaleway:qwen3.5-397b-a17b': {
    input: 667_980,
    output: 4_007_880,
    cacheRead: 667_980,
    cacheWrite: 0,
  },
  // The same page, day and rate: €0.75 in, €2.25 out.
  'scaleway:qwen3-235b-a22b-instruct-2507': {
    input: 834_975,
    output: 2_504_925,
    cacheRead: 834_975,
    cacheWrite: 0,
  },
  // The same: €0.25 in, €0.50 out.
  'scaleway:gemma-4-26b-a4b-it': {
    input: 278_325,
    output: 556_650,
    cacheRead: 278_325,
    cacheWrite: 0,
  },
  // The same: €0.15 in, €0.60 out.
  'scaleway:gpt-oss-120b': {
    input: 166_995,
    output: 667_980,
    cacheRead: 166_995,
    cacheWrite: 0,
  },
  // The same: €0.15 in, €0.35 out.
  'scaleway:mistral-small-3.2-24b-instruct-2506': {
    input: 166_995,
    output: 389_655,
    cacheRead: 166_995,
    cacheWrite: 0,
  },
  // The same: €1.50 in, €7.50 out. In preview on Scaleway, so its price may change.
  'scaleway:mistral-medium-3.5-128b': {
    input: 1_669_950,
    output: 8_349_750,
    cacheRead: 1_669_950,
    cacheWrite: 0,
  },
};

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
