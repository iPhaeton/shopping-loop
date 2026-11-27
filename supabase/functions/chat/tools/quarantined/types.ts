/** A row as the quarantined model is shown it, with the handle it stands for. */
export type ShownRow = { handle: string; kind: 'list' | 'item' | 'note' | 'person' | 'email'; text: string };

/** The quarantined model's answer once checked: row numbers from 1, each at most once. */
export type CheckedAnswer = { answer: string; rows: number[]; texts: { row: number; text: string }[] };

/** Why an answer was refused, as the log line names it. */
export type RefusedAnswer = { refused: 'parse' | 'shape' | 'row_range' | 'text_blank' | 'text_length' | 'stop' };

/** The rows a call shows once re-read, and the handles that could not be. */
export type Reread = { shown: ShownRow[]; missing: string[] };
