export const MAX_TOKENS = 8000;

/**
 * The quarantined model's room (task 36 step 7b): an answer of up to 2,000 characters and a row text of
 * up to 100 for each of 300 rows, with its thinking. Streamed, so no request timeout applies.
 */
export const ASK_MAX_TOKENS = 16000;
