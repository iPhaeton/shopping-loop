import type { ItemSort, ListSort, SortKey } from '../../state/arrange/types';

export type Props = {
  sort: ListSort | ItemSort;
  keys: readonly SortKey[];
  onPress: (key: SortKey) => void;
};
