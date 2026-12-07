/** A row as the quarantined model is shown it, with the handle it stands for. */
export type ShownRow = { handle: string; kind: 'list' | 'item' | 'note' | 'person' | 'email'; text: string };

/**
 * A stretch of the question (task 43 step 4): as the quarantined model reads it and as the main model
 * wrote it. Plain words read the same; a handle reads as `row N`, `answer K` or words saying it is not
 * shown.
 */
export type Piece = { shown: string; written: string; handle: boolean };

/** One part of an answer once checked: the main model's own words naming it, and its row numbers from 1. */
export type CheckedPart = { key: string; answer: string; rows: number[]; texts: { row: number; text: string }[] };

/** The quarantined model's answer once checked: its parts, in order, each key once. */
export type CheckedAnswer = { parts: CheckedPart[] };

/** Why an answer was refused, as the log line names it. */
export type RefusedAnswer = {
  refused:
    | 'parse'
    | 'shape'
    | 'parts'
    | 'part_missing'
    | 'part_repeated'
    | 'row_range'
    | 'text_blank'
    | 'text_length'
    | 'stop';
};

/** The rows a call shows once re-read, and the handles that could not be. */
export type Reread = { shown: ShownRow[]; missing: string[] };

/** One part as the main model reads it: the handles of its answer, its rows and its row texts. */
export type PartOut = { answer: string; rows: string[]; texts: { row: string; text: string }[] };
