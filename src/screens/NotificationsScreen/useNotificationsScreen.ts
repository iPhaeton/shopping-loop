import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import { usePullToRefresh } from '../../components/usePullToRefresh';
import {
  acceptInvitation,
  blockInviter,
  declineInvitation,
  fetchNotifications,
  markNotificationsRead,
} from '../../lib/notificationsApi';
import {
  NOTIFICATION_PAGE_SIZE,
  NOTIFICATION_RELOAD_MAX,
} from '../../lib/notificationsApi/constants';
import type { Notification, NotificationCursor } from '../../lib/notificationsApi/types';
import type { NotificationsScreenProps } from '../../navigation/types';
import { useLists } from '../../state/ListsContext/useLists';
import { useNotifications } from '../../state/NotificationsContext/useNotifications';
import { useSession } from '../../state/SessionContext/useSession';
import { NUDGE_DEBOUNCE_MS } from './constants';
import type { Answer } from './types';

export function useNotificationsScreen({ navigation }: Pick<NotificationsScreenProps, 'navigation'>) {
  const { t } = useLingui();
  const { lists, refresh, lastNotificationsNudge } = useLists();
  const { refreshUnread } = useNotifications();
  const { signOut } = useSession();

  const [rows, setRows] = useState<Notification[] | null>(null);
  const [cursor, setCursor] = useState<NotificationCursor | null>(null);
  // A failed first load, cleared by any load that lands; and a refused answer, cleared by the next
  // answer only — the reload after a refusal must not wipe the reason before it is read.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState<{ id: string; answer: Answer } | null>(null);
  // The card whose Block confirm is open, by notification id.
  const [confirmingBlockId, setConfirmingBlockId] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // The ids that were unread when this visit first loaded them.
  const [dots, setDots] = useState<ReadonlySet<string>>(() => new Set());

  // What the reads check between awaits, set in the same breath as the state they mirror.
  const rowsRef = useRef<Notification[] | null>(null);
  const cursorRef = useRef<NotificationCursor | null>(null);
  const seen = useRef(new Set<string>());
  const reloadSeq = useRef(0);
  const paging = useRef(false);
  const live = useRef(true);
  // A nudge from before this screen opened is old news: the mount read is newer.
  const nudgeAtMount = useRef(lastNotificationsNudge);
  // Whether another screen covered this one since it last had focus.
  const left = useRef(false);

  function show(next: Notification[], nextCursor: NotificationCursor | null) {
    rowsRef.current = next;
    cursorRef.current = nextCursor;
    setRows(next);
    setCursor(nextCursor);
  }

  /** Marks what `landed` brought that was unread and not yet seen — exactly those ids. */
  function markLanded(landed: Notification[]) {
    const fresh = landed.filter((n) => n.readAt === null && !seen.current.has(n.id)).map((n) => n.id);
    if (fresh.length === 0) return;

    for (const id of fresh) seen.current.add(id);
    setDots(new Set(seen.current));

    void (async () => {
      const { sessionRevoked } = await markNotificationsRead(fresh);
      if (sessionRevoked) {
        void signOut('revoked');
        return;
      }
      // Re-read, never set to 0: the answer already counts anything that arrived meanwhile.
      await refreshUnread();
    })();
  }

  // `asked`: the user pulled for this read (task 48 step 2), so a failure says so even over rows.
  async function reload(asked = false) {
    const mine = ++reloadSeq.current;
    const shown = rowsRef.current?.length ?? 0;
    const limit = Math.min(Math.max(shown + 1, NOTIFICATION_PAGE_SIZE), NOTIFICATION_RELOAD_MAX);
    const { notifications, cursor: next, error, retryable } = await fetchNotifications({ limit });
    if (!live.current || mine !== reloadSeq.current) return;

    if (!notifications) {
      // With rows on screen a failed reload changes nothing: they stay, and the next nudge asks again.
      // A pull is the user asking, though, so its failure takes the banner — until a load lands.
      if (rowsRef.current === null || asked) {
        setLoadError(
          retryable
            ? t({
                comment: 'Shown when the notifications could not load for lack of a connection.',
                message: 'You need a connection to see your notifications.',
              })
            : error
        );
      }
      return;
    }

    setLoadError(null);
    show(notifications, next);
    markLanded(notifications);
  }

  async function loadMore() {
    const asked = cursorRef.current;
    if (paging.current || asked === null) return;

    paging.current = true;
    setLoadingMore(true);
    try {
      const { notifications, cursor: next } = await fetchNotifications({
        before: asked,
        limit: NOTIFICATION_PAGE_SIZE,
      });
      // A failed page shows nothing; the next scroll to the end asks again. A page asked from a
      // cursor that a reload has since replaced continues nothing on screen, so it is dropped.
      if (!live.current || !notifications || cursorRef.current !== asked) return;
      show([...(rowsRef.current ?? []), ...notifications], next);
      markLanded(notifications);
    } finally {
      paging.current = false;
      if (live.current) setLoadingMore(false);
    }
  }

  useEffect(() => {
    live.current = true;
    void reload();
    return () => {
      live.current = false;
    };
    // Mount only: `reload` reads everything it needs through refs.
  }, []);

  useEffect(() => {
    const offBlur = navigation.addListener('blur', () => {
      left.current = true;
    });
    const offFocus = navigation.addListener('focus', () => {
      if (!left.current) return;
      left.current = false;
      void reload();
    });
    return () => {
      offBlur();
      offFocus();
    };
    // Subscribed once: `reload` reads everything it needs through refs.
  }, [navigation]);

  useEffect(() => {
    if (!lastNotificationsNudge || lastNotificationsNudge === nudgeAtMount.current) return;
    const timer = setTimeout(() => void reload(), NUDGE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [lastNotificationsNudge]);

  async function answer(n: Extract<Notification, { kind: 'list_invitation' }>, choice: Answer) {
    setActionError(null);
    setInFlight({ id: n.id, answer: choice });

    const result =
      choice === 'accept'
        ? await acceptInvitation(n.invitationId)
        : choice === 'decline'
          ? await declineInvitation(n.invitationId)
          : await blockInviter(n.invitationId);
    if (!live.current) return;

    // This device's session was revoked elsewhere: hand off to sign-in, as Sharing's `run` does.
    if (result.sessionRevoked) {
      void signOut('revoked');
      return;
    }

    if (result.error && result.verdict === 'retryable') {
      setActionError(
        t({
          comment: 'Shown when answering an invitation failed for lack of a connection.',
          message: 'You need a connection to answer an invitation.',
        })
      );
      setInFlight(null);
      setConfirmingBlockId(null);
      return;
    }

    // A refusal — limits already in the second person — or a success: either way the card's truth is
    // the database's now, so re-read. The pending text holds until it lands, so the old buttons
    // never come back for a moment under a finger.
    if (result.error) setActionError(result.error);
    else if (choice === 'accept') void refresh();
    await reload();
    if (!live.current) return;
    setInFlight(null);
    setConfirmingBlockId(null);
  }

  // Pull to refresh (task 48 step 2): what a nudge reads — every row shown, from the top — and the
  // bell's count with it.
  async function pull() {
    await Promise.all([reload(true), refreshUnread()]);
  }

  const { refreshing, onRefresh } = usePullToRefresh(pull);

  const now = Date.now();

  const error = actionError ?? loadError;

  return {
    lists,
    rows,
    cursor,
    loadError,
    inFlight,
    confirmingBlockId,
    setConfirmingBlockId,
    loadingMore,
    dots,
    error,
    now,
    loadMore,
    answer,
    refreshing,
    onRefresh,
  };
}
