import { useCallback, useEffect, useMemo, useState } from 'react';

import { usePullToRefresh } from '../../components/usePullToRefresh';
import { listLimitSentence } from '../../lib/limits';
import type { ListsScreenProps } from '../../navigation/types';
import { arrangeLists, isDefaultSort } from '../../state/arrange';
import { useLists } from '../../state/ListsContext/useLists';
import { useNotifications } from '../../state/NotificationsContext/useNotifications';
import { binLists, inDeletionOrder, liveLists } from '../../state/listsReducer';
import { useSorts } from '../../state/SortContext/useSorts';
import { useCompletion } from '../../state/useCompletion';
import { NONE } from './constants';

export function useListsScreen({ navigation, route }: ListsScreenProps) {
  const {
    lists,
    listCursors,
    listCounts,
    status,
    error,
    pending,
    blocked,
    createList,
    setListDeleted,
    restoreBlocked,
    discardBlocked,
    loadMoreLists,
    loadAllLists,
    readEpoch,
    reloadAll,
  } = useLists();
  const { listSort, setListSort } = useSorts();
  const { unread } = useNotifications();

  // Local, and deliberately not remembered: the bin is somewhere you go on purpose, so arriving
  // here should always show the live lists — unless the assistant opened the bin (`showDeleted`,
  // task 36). Its `open_screen` comes back to this screen with new params rather than mounting
  // another, so a later navigate is followed too: every one is a new `params` object.
  const [showDeleted, setShowDeleted] = useState(route.params?.showDeleted ?? false);
  useEffect(() => {
    setShowDeleted(route.params?.showDeleted ?? false);
  }, [route.params]);
  // Screen-local like `showDeleted`: it drives the footer spinner and nothing else. The provider
  // keeps its own guard against a second request.
  const [loadingMore, setLoadingMore] = useState(false);
  // The search, and which of search or Create holds the slot. Never stored: both reset on leaving
  // the screen, and both survive a trip into the bin and back. Switching modes keeps the query —
  // it filters in both — and the sort, which is stored (`useSorts`).
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'search' | 'create' | null>(null);
  // Whether the Create bar takes the focus when it mounts: only once Plus asked for it.
  const [focusCreate, setFocusCreate] = useState(false);

  const loading = status === 'loading';

  // Memoised because the filters and sorts return a fresh array every call, which would give the
  // `FlatList` a new `data` prop on every render.
  //
  // One stream at a time: the live lists, searched and sorted, or — with "Show deleted" on — the bin
  // and nothing else, newest deletion first, the order it is paged in and never searched. Sorted
  // either way, as List detail sorts its items: `lists` is two paged streams end to end plus lists
  // fetched one at a time, and a list that moves between streams keeps its place in the array.
  const live = useMemo(() => liveLists(lists), [lists]);
  const bin = useMemo(() => binLists(lists), [lists]);
  const ordered = useMemo(
    () => (showDeleted ? inDeletionOrder(bin) : arrangeLists(live, { sort: listSort, query })),
    [showDeleted, bin, live, listSort, query]
  );
  const visible = loading ? NONE : ordered;
  // Counted only to decide whether the toggle shows: its label carries no number.
  const binned = bin.length;

  // Nothing to search: no live list, and none still to load. A new account's first screen.
  const emptyAndComplete = live.length === 0 && listCursors.live === null;

  // Search is the resting state, except where there is nothing to search. Decided once, on the
  // first render with the lists known, and never switched by itself after that — the first list
  // created here must not swap the Create bar out from under the person creating it.
  if (mode === null && !loading) setMode(emptyAndComplete ? 'create' : 'search');
  const shownMode = mode ?? 'search';

  // A search or a non-default sort is right only over every live list, so the rest is loaded in
  // the background while they apply — the results show at once, and the line says how far it got.
  // "Complete" is never remembered: a cursor that comes back after a re-read needs it again.
  const searching = query.trim() !== '';
  const arranged = searching || !isDefaultSort(listSort);
  const needsCompleting = !loading && !showDeleted && arranged && listCursors.live !== null;
  const completion = useCompletion(needsCompleting, loadAllLists, readEpoch);

  // At either list limit the Create bar gives way to the sentence saying so, rather than letting a
  // list appear and vanish a moment later when the database refuses it. The counts are approximate
  // — another member's removal, or an invitation accepted on another device, moves them unseen — so
  // this is a warning, never the enforcement.
  const full = listLimitSentence(listCounts);

  // Whether a scroll to the end has anything to fetch — in the stream on screen only, so live mode
  // never asks for a page of the bin, nor the bin for a live one. With no cursor the `FlatList` gets
  // no handler at all, so nothing fires; nor while the stream is being completed, since then the
  // completion and `Try again` own paging.
  const stream = showDeleted ? 'bin' : 'live';
  const more = listCursors[stream] !== null && !needsCompleting;

  const loadNextPage = async () => {
    setLoadingMore(true);
    try {
      await loadMoreLists(stream);
    } finally {
      setLoadingMore(false);
    }
  };

  const openList = useCallback(
    (listId: string) => navigation.navigate('ListDetail', { listId }),
    [navigation]
  );
  const openAccount = useCallback(() => navigation.navigate('Account'), [navigation]);
  const openNotifications = useCallback(() => navigation.navigate('Notifications'), [navigation]);
  // `null` until the count is first read: no dot and no value, rather than a guess.
  const anyUnread = unread !== null && unread > 0;
  const unreadCount = unread ?? 0;

  const switchMode = () => {
    if (shownMode === 'search') setFocusCreate(true);
    setMode(shownMode === 'search' ? 'create' : 'search');
  };

  // Pull to refresh (task 48 step 2): what coming back to the app does, the lists and every list's
  // loaded rows. A foreground re-read that fails is silent, but a pull is the user asking, so its
  // failure takes the banner a refused write uses — until a read lands, or the screen is left.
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

  return {
    lists,
    listCursors,
    listCounts,
    // A refused write first: it is about something the user did, and the next write clears it.
    error: error ?? pullError,
    refreshing,
    onRefresh,
    pending,
    blocked,
    createList,
    setListDeleted,
    restoreBlocked,
    discardBlocked,
    listSort,
    setListSort,
    showDeleted,
    setShowDeleted,
    loadingMore,
    query,
    setQuery,
    focusCreate,
    loading,
    visible,
    live,
    binned,
    emptyAndComplete,
    shownMode,
    searching,
    arranged,
    completion,
    full,
    more,
    loadNextPage,
    openList,
    openAccount,
    openNotifications,
    anyUnread,
    unreadCount,
    switchMode,
  };
}
