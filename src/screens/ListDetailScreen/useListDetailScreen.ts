import { useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';

import { usePullToRefresh } from '../../components/usePullToRefresh';
import type { ListDetailScreenProps } from '../../navigation/types';
import { arrangeItems, isDefaultSort } from '../../state/arrange';
import { useLists } from '../../state/ListsContext/useLists';
import { binItems, inDeletionOrder, liveItems } from '../../state/listsReducer';
import { canEditItems, canManageList } from '../../state/roles';
import { useSorts } from '../../state/SortContext/useSorts';
import { useCompletion } from '../../state/useCompletion';
import { SEARCH_SKY_H } from './constants';

export function useListDetailScreen({ navigation, route }: ListDetailScreenProps) {
  const { t } = useLingui();
  const { listId } = route.params;
  const {
    lists,
    error,
    pending,
    blocked,
    addItem,
    renameItem,
    toggleItem,
    renameList,
    setListDeleted,
    setItemDeleted,
    restoreBlocked,
    discardBlocked,
    loadMore,
    loadListItems,
    loadAllItems,
    loadList,
    status,
    readEpoch,
    reloadAll,
  } = useLists();
  const list = lists.find((candidate) => candidate.id === listId);
  // This list's own item sort: each list keeps its own, and a list nobody re-sorted is oldest first.
  const { itemSortFor, setItemSort } = useSorts();
  const sort = useMemo(() => itemSortFor(listId), [itemSortFor, listId]);

  const [renaming, setRenaming] = useState(false);
  // The assistant opens a list's bin through `showDeleted` (task 36), and its later `open_screen`
  // comes back to this screen with new params rather than mounting another: each is followed.
  const [showDeleted, setShowDeleted] = useState(route.params.showDeleted ?? false);
  useEffect(() => {
    setShowDeleted(route.params.showDeleted ?? false);
  }, [route.params]);
  // Screen-local like `showDeleted`: it drives the footer spinner and nothing else. The provider
  // keeps its own guard against a second request for the same list.
  const [loadingMore, setLoadingMore] = useState(false);
  // Whether a list missing from state has been looked up yet. Lists are paged, so this one may
  // simply sort past the pages loaded so far — somebody else binned it — and "List not found" is
  // only said once a read by id agrees. Back to `idle` whenever the list is there, so if a later
  // hydrate drops it again, it is looked up again the same way.
  const [lookup, setLookup] = useState<'idle' | 'pending' | 'done'>('idle');
  // The search, and which of search or Add holds the slot. Never stored: both reset on leaving the
  // list, and both survive a trip into the bin and back. Switching modes keeps the query — it
  // filters in both, so an item added that does not match drops out of view as it lands (the
  // user's call) — and the sort.
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'search' | 'create' | null>(null);
  // Whether the Add bar takes the focus when it mounts: only once Plus asked for it.
  const [focusAdd, setFocusAdd] = useState(false);
  // How tall the header's sky measures, for the strip over the status bar.
  const [skyHeight, setSkyHeight] = useState(SEARCH_SKY_H);

  // A list reached from the bin. It is a real list still — restorable, and shared with the same
  // people — so it opens and reads normally; what it does not get is anything that would write to
  // it, because every one of those would come straight back as `target_deleted`.
  const binned = list !== undefined && list.deletedAt !== null;

  // Which controls exist, never whether the write is allowed — the database decides that. A reader
  // handed an Add bar that fails is a worse experience than one that was never there.
  const editable = list ? canEditItems(list.role) && !binned : false;
  const manageable = list ? canManageList(list.role) && !binned : false;

  // Nothing below the header reads from the database until this is true — the list was fetched, but
  // its items were not. `loadListItems`, triggered below, is on its way.
  const loaded = list?.itemsLoaded ?? false;

  // A binned list is a tombstone, like the bin: no search, so no query applies to it. Its rows keep
  // the list's stored sort.
  const shownQuery = binned ? '' : query;

  // Memoised so the `FlatList` is not handed a new `data` array on every render.
  //
  // One stream at a time: the live rows, searched and sorted, or — with "Show deleted" on — the bin
  // and nothing else, newest deletion first, the order it is paged in and never searched. Sorted
  // either way: `items` is two streams end to end plus whatever was added since, and a row that
  // moved between them — restored from the bin — keeps its place in the array.
  const live = useMemo(() => (list ? liveItems(list) : []), [list]);
  const bin = useMemo(() => (list ? binItems(list) : []), [list]);
  const visible = useMemo(
    () => (showDeleted ? inDeletionOrder(bin) : arrangeItems(live, { sort, query: shownQuery })),
    [showDeleted, bin, live, sort, shownQuery]
  );
  // Counted only to decide whether the toggle shows: its label carries no number.
  const inBin = bin.length;

  // Nothing to search: no live row, and none still to load.
  const emptyAndComplete = loaded && live.length === 0 && list?.nextLive === null;

  // Search is the resting state, except where there is nothing to search and something to add.
  // Decided once, on the first render with the rows known, and never switched by itself after that.
  // A reader has no create mode, so whatever was decided, a reader sees search.
  if (mode === null && loaded) setMode(editable && emptyAndComplete ? 'create' : 'search');
  const shownMode = editable ? (mode ?? 'search') : 'search';

  // A search or a non-default sort is right only over every live row, so the rest is loaded in the
  // background while they apply — the results show at once, and the line says how far it got.
  // "Complete" is never remembered: a cursor that comes back after a re-read needs it again.
  const searching = shownQuery.trim() !== '';
  const arranged = searching || !isDefaultSort(sort);
  const needsCompleting =
    list !== undefined && loaded && !showDeleted && arranged && list.nextLive !== null;
  const completeItems = useCallback(
    (signal: AbortSignal) => loadAllItems(listId, signal),
    [loadAllItems, listId]
  );
  const completion = useCompletion(needsCompleting, completeItems, readEpoch);

  // Whether a scroll to the end has anything to fetch — in the stream on screen only, so live mode
  // never asks for a page of the bin, nor the bin for a live one. With no cursor the `FlatList` gets
  // no handler at all, so nothing fires; nor while the stream is being completed, since then the
  // completion and `Try again` own paging.
  const stream = showDeleted ? 'bin' : 'live';
  const more =
    list !== undefined &&
    !needsCompleting &&
    (stream === 'live' ? list.nextLive !== null : list.nextBin !== null);

  const loadNextPage = async () => {
    setLoadingMore(true);
    try {
      await loadMore(listId, stream);
    } finally {
      setLoadingMore(false);
    }
  };

  // Once the first fetch has settled, a list that is still missing is read by id and folded in.
  useEffect(() => {
    if (list) {
      setLookup('idle');
      return;
    }
    if (status !== 'ready' || lookup !== 'idle') return;

    setLookup('pending');
    void loadList(listId).finally(() => setLookup('done'));
  }, [list, status, lookup, listId, loadList]);

  // Items are no longer part of the lists fetch — they arrive only once a list is actually
  // entered, so this asks for them the moment the screen has a list to ask about.
  useEffect(() => {
    if (list && !list.itemsLoaded) void loadListItems(listId);
  }, [list, list?.itemsLoaded, listId, loadListItems]);

  // The screen draws its own header — `RootNavigator` hides the native one on every screen — so this
  // title is read only by the browser tab on web.
  useLayoutEffect(() => {
    navigation.setOptions({
      title:
        list?.name ??
        t({ comment: "The browser tab's title on a list's screen while the list's name is not known yet.", message: 'List' }),
    });
  }, [navigation, list?.name, t]);

  // Ids in, so every row gets the same three functions and `ItemRow`'s `memo` holds across renders.
  const toggle = useCallback((itemId: string) => toggleItem(listId, itemId), [toggleItem, listId]);
  const rename = useCallback(
    (itemId: string, title: string) => renameItem(listId, itemId, title),
    [renameItem, listId]
  );
  const setDeleted = useCallback(
    (itemId: string, deleted: boolean) => setItemDeleted(listId, itemId, deleted),
    [setItemDeleted, listId]
  );

  // Pull to refresh (task 48 step 2): what coming back to the app does — every list, not only this
  // one, since nothing narrower is known to be stale. A foreground re-read that fails is silent, but
  // a pull is the user asking, so its failure takes the banner a refused write uses — until a read
  // lands, or the screen is left.
  const [pullError, setPullError] = useState<string | null>(null);
  useEffect(() => {
    setPullError(null);
  }, [readEpoch]);
  useEffect(() => navigation.addListener('blur', () => setPullError(null)), [navigation]);

  async function pull() {
    const failure = await reloadAll();
    if (failure) setPullError(failure);
  }

  const { refreshing, onRefresh } = usePullToRefresh(pull);

  // A refused write first: it is about something the user did, and the next write clears it.
  const shownError = error ?? pullError;

  // A refused write, a failed pull or a blocked write: pinned above the list, header included,
  // rather than inside the header, since the blocked banner holds up every write behind it until it
  // is answered.
  const pinned = Boolean(shownError || blocked);

  const switchMode = () => {
    if (shownMode === 'search') setFocusAdd(true);
    setMode(shownMode === 'search' ? 'create' : 'search');
  };

  function submitRename(name: string) {
    renameList(listId, name);
    setRenaming(false);
  }

  return {
    listId,
    lists,
    error: shownError,
    refreshing,
    onRefresh,
    pending,
    blocked,
    addItem,
    setListDeleted,
    restoreBlocked,
    discardBlocked,
    list,
    sort,
    setItemSort,
    renaming,
    setRenaming,
    showDeleted,
    setShowDeleted,
    loadingMore,
    lookup,
    query,
    setQuery,
    focusAdd,
    skyHeight,
    setSkyHeight,
    binned,
    editable,
    manageable,
    loaded,
    shownQuery,
    visible,
    live,
    inBin,
    emptyAndComplete,
    shownMode,
    searching,
    arranged,
    completion,
    more,
    loadNextPage,
    toggle,
    rename,
    setDeleted,
    pinned,
    switchMode,
    submitRename,
  };
}
