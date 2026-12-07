export const MAX_WAIT_MS = 20_000;

/**
 * The fake quarantined model's directive (task 36 step 7b): a question that parses as
 * `{ "fakeQuarantinedModel": { answer, rows, texts } }`, or a row whose text holds
 * `fakeQuarantinedModel:` followed by that JSON, gets that answer. The answer may be `{ parts }` too
 * (task 43 step 4).
 */
export const FAKE_QUARANTINED = 'fakeQuarantinedModel';
