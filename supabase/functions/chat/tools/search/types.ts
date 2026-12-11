import type { DbResult, Part } from '../db/types.ts';

/** A read the database refused or could not answer, for `readFailed`. */
export type Failed = { failed: DbResult };

/** One page of a search: its rows, and the half of the search the next page goes on from, or `null` when none is left. */
export type SearchPage<Row> = { rows: Row[]; more: Part | null };

/** A page's rows as the model gets them: those whose whole name is the query, and the others, marked. */
export type Matches<Shown> = { exactMatches: Shown[]; otherMatches: Shown[] };
