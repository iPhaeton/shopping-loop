import type { CardOutcomeData } from '../CardOutcome/types';

/** A choose card's row: a real id and the name the database gave it. */
export type ChooseRow = { id: string; name: string };

export type Props = {
  /** The model's question, its handles already names: not a message, so never translated here. */
  question: string;
  rows: ChooseRow[];
  /** The id of the row tapped, `cancel`, or nothing yet. */
  answer: string | undefined;
  outcome: CardOutcomeData | undefined;
  /** A turn runs: no card can be answered until it ends. */
  busy: boolean;
  onPick: (rowId: string) => void;
  onCancel: () => void;
};
