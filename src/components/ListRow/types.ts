import type { List } from '../../state/types';

export type Props = {
  list: List;
  /** This row's position among the *visible* rows — what colors its band. Never the list count, so
   * creating a list never recolors the rows already on screen. */
  index: number;
  onOpen: (listId: string) => void;
  /** Absent for anyone but an owner, who alone may bin a list or bring one back. */
  onSetDeleted?: (listId: string, deleted: boolean) => void;
};
