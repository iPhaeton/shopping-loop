import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import { usePullToRefresh } from '../../components/usePullToRefresh';
import { fetchBlockedUsers, unblockUser } from '../../lib/notificationsApi';
import { BLOCKED_PAGE_SIZE } from '../../lib/notificationsApi/constants';
import type { BlockedCursor, BlockedUser } from '../../lib/notificationsApi/types';
import { useNotifications } from '../../state/NotificationsContext/useNotifications';
import { useSession } from '../../state/SessionContext/useSession';

export function useBlockedPeopleScreen() {
  const { t } = useLingui();
  const { refreshUnread } = useNotifications();
  const { signOut } = useSession();

  const [rows, setRows] = useState<BlockedUser[] | null>(null);
  const [cursor, setCursor] = useState<BlockedCursor | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [unblocking, setUnblocking] = useState<ReadonlySet<string>>(() => new Set());
  const [loadingMore, setLoadingMore] = useState(false);

  // What the reads and unblocks check between awaits, set in the same breath as the state they
  // mirror.
  const rowsRef = useRef<BlockedUser[] | null>(null);
  const cursorRef = useRef<BlockedCursor | null>(null);
  // The newest load is the one that lands: a pull can start while the mount's is still out.
  const loadSeq = useRef(0);
  const paging = useRef(false);
  const live = useRef(true);

  function show(next: BlockedUser[], nextCursor: BlockedCursor | null) {
    rowsRef.current = next;
    cursorRef.current = nextCursor;
    setRows(next);
    setCursor(nextCursor);
  }

  // The first page, from the top: on mount, and on a pull to refresh (task 48 step 2). A failure takes
  // the banner, rows on screen or not, since both are someone waiting on this read; a load that lands
  // takes it away.
  async function load() {
    const mine = ++loadSeq.current;
    const { blocked, cursor: next, error, retryable } = await fetchBlockedUsers({
      limit: BLOCKED_PAGE_SIZE,
    });
    if (!live.current || mine !== loadSeq.current) return;

    if (!blocked) {
      setLoadError(
        retryable
          ? t({
              comment: 'Shown when the list of blocked people could not load for lack of a connection.',
              message: "You need a connection to see who you've blocked.",
            })
          : error
      );
      return;
    }
    setLoadError(null);
    show(blocked, next);
  }

  async function loadMore() {
    const asked = cursorRef.current;
    if (paging.current || asked === null) return;

    paging.current = true;
    setLoadingMore(true);
    try {
      const { blocked, cursor: next } = await fetchBlockedUsers({
        before: asked,
        limit: BLOCKED_PAGE_SIZE,
      });
      // A failed page shows nothing; the next scroll to the end asks again. A page asked from a
      // cursor that a pull has since replaced continues nothing on screen, so it is dropped too.
      if (!live.current || !blocked || cursorRef.current !== asked) return;
      show([...(rowsRef.current ?? []), ...blocked], next);
    } finally {
      paging.current = false;
      if (live.current) setLoadingMore(false);
    }
  }

  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
    };
    // Mount only: nothing else changes this list while the screen is open.
  }, []);

  async function unblock(person: BlockedUser) {
    setActionError(null);
    setUnblocking((ids) => new Set(ids).add(person.userId));

    const result = await unblockUser(person.userId);
    if (!live.current) return;

    // This device's session was revoked elsewhere: hand off to sign-in, as Notifications does.
    if (result.sessionRevoked) {
      void signOut('revoked');
      return;
    }

    setUnblocking((ids) => {
      const next = new Set(ids);
      next.delete(person.userId);
      return next;
    });

    if (result.error) {
      setActionError(
        result.verdict === 'retryable'
          ? t({
              comment: 'Shown when unblocking someone failed for lack of a connection.',
              message: 'You need a connection to unblock someone.',
            })
          : result.error
      );
      return;
    }

    const remaining = (rowsRef.current ?? []).filter((row) => row.userId !== person.userId);
    show(remaining, cursorRef.current);
    void refreshUnread();
    // With every loaded row gone and more to come, the empty state would claim nobody is blocked.
    if (remaining.length === 0) void loadMore();
  }

  // Pull to refresh (task 48 step 2): the first page again, which replaces whatever was scrolled to.
  const { refreshing, onRefresh } = usePullToRefresh(load);

  const error = actionError ?? loadError;

  return { rows, cursor, loadError, unblocking, loadingMore, error, loadMore, unblock, refreshing, onRefresh };
}
