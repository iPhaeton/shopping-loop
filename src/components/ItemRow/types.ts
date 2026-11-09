import type { Item } from '../../state/types';

export type Props = {
  item: Item;
  /** This row's position among the *visible* rows — what colors its band, as on Lists. Items run
   * oldest first, so adding one never recolors the rows already on screen. */
  index: number;
  /** A `reader` still sees whether an item is done; they just cannot change it. */
  editable?: boolean;
  onToggle: (itemId: string) => void;
  /** Absent for a `reader`, who may not rename an item. Called with the new title, untrimmed. */
  onRename?: (itemId: string, title: string) => void;
  /** Absent for a `reader`, who may neither bin an item nor bring one back. */
  onSetDeleted?: (itemId: string, deleted: boolean) => void;
  /** Where the rename field stops: the database's limit on a title. A prop because a component
   * imports nothing from `lib/`, where the screen reads it (`MAX_NAME_LENGTH`). */
  titleMaxLength: number;
};

/** What `useItemRow` reads from the row's props. */
export type ItemRowInput = Pick<Props, 'item' | 'onRename'>;
