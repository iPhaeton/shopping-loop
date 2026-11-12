import type { ChooseRow as Row } from '../types';

export type Props = {
  row: Row;
  /** The id of the row the user picked, as long as that pick stands. */
  picked: string | undefined;
  /** The card has its answer: every other row fades. */
  answered: boolean;
  /** No answer can be given: the card is answered, or a turn runs. */
  disabled: boolean;
  hint: string;
  onPick: (rowId: string) => void;
};
