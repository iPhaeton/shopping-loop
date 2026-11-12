/**
 * What a write did, as the model is told: copied from `resultFor`, `verdictFor` and `writeResult` in
 * `src/lib/listsApi/index.ts` rather than re-derived, and read from the status and the SQLSTATE, never the
 * message text — except for the one message that means the session is gone.
 *
 * - `applied`: the write is in the database.
 * - `in_bin`: the database's `write_outcome` `target_deleted`. Nothing changed, because the list or
 *   the item is in the bin. Not a success: the model can offer a restore.
 * - `refused`: the database said no, with its SQLSTATE and its own `raise` text (`42501`, `P0002`,
 *   `22023`, `LM001`–`LM003`, …).
 * - `failed`: the network or the server; nothing is known to have changed.
 */
export type WriteStatus = {
  status: 'applied' | 'in_bin' | 'refused' | 'failed';
  code: string | null;
  message: string | null;
};

/**
 * What a decided card's call did, as its `outcome` event tells the app (task 36 step 6; step 7c for a
 * batch): a single write's `status`, `code` and `message`, or `cancelled`, `chosen` or `failed`. A
 * batch partly done is `partly_applied`, with `counts`: how many of its rows were applied, of how many.
 */
export type CardOutcome = {
  status: string;
  code: string | null;
  message: string | null;
  counts?: { done: number; total: number };
};
