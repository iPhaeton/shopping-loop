import type { Item } from '../../state/types';

export type Props = {
  item: Item;
  /** This row's position among the *visible* rows — what colors its band, as on Lists. Items run
   * oldest first, so adding one never recolors the rows already on screen. */
  index: number;
  /** A `reader` still sees whether an item is done; they just cannot change it. */
  editable?: boolean;
  /** Whether the note shows in full rather than folded to two lines. The screen holds it, for one
   * visit (task 49, D3). Meaningless on a row with no note. */
  expanded: boolean;
  onToggle: (itemId: string) => void;
  /** Folds or unfolds the note. One function for every row, so a toggle re-renders one row. */
  onToggleNote: (itemId: string) => void;
  /** Absent for a `reader`, who may not rename an item. Called with the new title, untrimmed. */
  onRename?: (itemId: string, title: string) => void;
  /** Absent for a `reader`, who may not change a note. Called with the trimmed note, `null` for
   * none, and only when it changed. */
  onSetNote?: (itemId: string, note: string | null) => void;
  /** Absent for a `reader`, who may neither bin an item nor bring one back. */
  onSetDeleted?: (itemId: string, deleted: boolean) => void;
  /** Told when this row's editor opens (`true`) and closes (`false`), so the screen can rest the
   * row under its header once the keyboard is up. */
  onEditing?: (itemId: string, open: boolean) => void;
  /** Where the rename field stops: the database's limit on a title. A prop because a component
   * imports nothing from `lib/`, where the screen reads it (`MAX_NAME_LENGTH`). */
  titleMaxLength: number;
  /** Where the note field stops, for the same reason (`MAX_NOTE_LENGTH`). */
  noteMaxLength: number;
};

/** What `useItemRow` reads from the row's props. */
export type ItemRowInput = Pick<Props, 'item' | 'onEditing'>;
