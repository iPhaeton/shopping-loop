export const MAX_TOKENS = 8000;

/**
 * Adaptive thinking that shows its text (task 53 step 5). Haiku 5.5 sends each thinking block back with
 * an empty `thinking` field unless the request asks for `display: 'summarized'`, a readable summary of
 * the reasoning; the raw reasoning is never sent. Per the Claude API docs `display` changes only what
 * comes back: the model thinks, and is billed, the same.
 */
export const SUMMARIZED_THINKING = { type: 'adaptive', display: 'summarized' } as const;

/**
 * The quarantined model's room (task 36 step 7b): an answer of up to 2,000 characters and a row text of
 * up to 100 for each of 300 rows, with its thinking. Streamed, so no request timeout applies. A note's
 * row text may be 1,000 (task 49 step 4), so an answer rewriting many long notes can run out of room:
 * its `max_tokens` stop refuses the whole answer, as any stop but `done` does.
 */
export const ASK_MAX_TOKENS = 16000;
