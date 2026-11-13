/** Which of the turn's two models an adapter talks to: its block's label and colour. */
export type ModelRole = 'main' | 'quarantined';

/** Where a finished block goes: `console.log` in `chat/index.ts`, a collector in the tests. */
export type Print = (block: string) => void;
