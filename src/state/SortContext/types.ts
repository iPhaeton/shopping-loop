import type { ReactNode } from 'react';

import type { ItemSort, ListSort } from '../arrange/types';

export type SortContextValue = {
  /** The Lists screen's sort. */
  listSort: ListSort;
  setListSort: (sort: ListSort) => void;
  /** One list's item sort: each list keeps its own. */
  itemSortFor: (listId: string) => ItemSort;
  setItemSort: (listId: string, sort: ItemSort) => void;
};

export type Props = { children: ReactNode };
