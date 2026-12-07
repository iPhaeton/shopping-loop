import type { Answer, NewAnswer } from '../handles/types.ts';

/** A row as the quarantined model is shown it, with the handle it stands for. */
export type ShownRow = { handle: string; kind: 'list' | 'item' | 'note' | 'person' | 'email'; text: string };

/** The quarantined model's answer once checked: row numbers from 1, each at most once. */
export type CheckedAnswer = { answer: string; rows: number[]; texts: { row: number; text: string }[] };

/** Why an answer was refused, as the log line names it. */
export type RefusedAnswer = { refused: 'parse' | 'shape' | 'row_range' | 'text_blank' | 'text_length' | 'stop' };

/** The rows a call shows once re-read, and the handles that could not be. */
export type Reread = { shown: ShownRow[]; missing: string[] };

/** One question as the main model asks it (task 43 step 3): its words, and the handles it is about. */
export type Question = { question: string; rows: string[] };

/** One question ready to ask: its rows read again, and the earlier answers it passes back. */
export type Prepared = Reread & { question: string; answers: Answer[] };

/** One question answered, before its answer is kept: the answer to keep, and the rows not shown. */
export type Asked = { kept: NewAnswer; missing: string[] };

/** What one question gets back: the answer's handles, or why it got none. */
export type AnswerSlot =
  | { answer: string; rows: string[]; texts: { row: string; text: string }[]; missing: string[] }
  | { error: 'over_quota' | 'turn_limit' | 'quarantined_model_failed'; message: string };
