import type { ItemSort, ListSort, SortKey } from '../../../state/arrange/types';

export type Props = {
  sortKey: SortKey;
  sort: ListSort | ItemSort;
  onPress: (key: SortKey) => void;
};
