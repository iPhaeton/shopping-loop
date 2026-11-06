import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '../../components/Backdrop';
import { ChatButton } from '../../components/ChatButton';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { HorizonFooter } from '../../components/HorizonFooter';
import { PillButton } from '../../components/PillButton';
import { ScreenHeader } from '../../components/ScreenHeader';
import { ScreenSky } from '../../components/ScreenSky';
import { Separator } from '../../components/Separator';
import { chatAvailable } from '../../lib/supabaseTarget';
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
import { useTheme } from '../../state/ThemeContext/useTheme';
import { NONE, NUDGE_DEBOUNCE_MS } from './constants';
import { NotificationCard } from './NotificationCard';
import { useStyles } from './styles';
import type { Answer } from './types';

/**
 * Invitations to you, and the answers to yours (task 28), newest first, a page of 100 at a time
 * (D8). Online-only, like Sharing: the rows are local `useState`, nothing is cached, and Accept and
 * Decline go straight to the database rather than through the outbox.
 *
 * **Every read replaces from the top.** A reload — on mount, on a `notifications/changed` nudge, and
 * after every answer — re-reads in one call every row shown (at least a page), so a withdrawn
 * invitation disappears and an answered one changes state on every loaded page, not only the first.
 * It asks for one row more than is shown: a full answer is how a page says there is more, so asking
 * for exactly what is shown would bring the cursor back on a screen already at its end, and the
 * next scroll there would read an empty page. Only the latest reload to start may land, and a scroll
 * page lands only if it continues the cursor the screen still holds — a reload that replaced the
 * cursor meanwhile drops it, and the next scroll asks again. `first-fetch-replaces-list-state`
 * records the same rule for the lists.
 *
 * **Block (D5) is a confirm on the card, then a reload.** The database drops every card from that
 * person, so the reload takes them off every loaded page. **A return to this screen reloads too**:
 * from Blocked people, an unblock brings that person's cards back, and only their restored
 * invitations nudge about it.
 * Only a focus after a blur counts — the focus that comes with the push itself finds the mount's
 * read already on its way.
 *
 * **Read marking is per page (D4, D8).** Each landing marks exactly its own rows that were unread
 * and not yet seen this visit, then re-reads the bell's count. Unread rows on pages not scrolled to
 * stay unread, so the bell can stay marked until they are reached. The dots are drawn from what this
 * visit has seen, never from the reloaded `readAt`: the mark's own nudges reload the screen, and the
 * dots must last the visit. A reload that finds nothing new sends no mark, which ends that loop.
 *
 * Laid out on Account's frame: the fixed sky, the drawn header, the cards, and the landscape after
 * the last of them — under the next page's spinner while one is on its way.
 */
export function NotificationsScreen({ navigation }: NotificationsScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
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

  async function reload() {
    const mine = ++reloadSeq.current;
    const shown = rowsRef.current?.length ?? 0;
    const limit = Math.min(Math.max(shown + 1, NOTIFICATION_PAGE_SIZE), NOTIFICATION_RELOAD_MAX);
    const { notifications, cursor: next, error, retryable } = await fetchNotifications({ limit });
    if (!live.current || mine !== reloadSeq.current) return;

    if (!notifications) {
      // With rows on screen a failed reload changes nothing: they stay, and the next nudge asks again.
      if (rowsRef.current === null) {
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

  const now = Date.now();

  const error = actionError ?? loadError;
  const card = { dots, inFlight, confirmingBlockId, setConfirmingBlockId, answer, lists, now, navigation };

  return (
    <Backdrop art={<ScreenSky />}>
      {error ? (
        <View style={{ paddingTop: insets.top }}>
          <ErrorBanner message={error} />
        </View>
      ) : null}

      <FlatList
        data={rows ?? NONE}
        keyExtractor={(n) => n.id}
        renderItem={({ item, index }) => (
          <View style={[styles.item, index === 0 && styles.first]}>
            <NotificationCard notification={item} {...card} />
          </View>
        )}
        extraData={[dots, inFlight, confirmingBlockId, lists]}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.content}
        // The way to Blocked people sits in the header, there on every page and on the empty state:
        // after the last card it would wait on every page loading first.
        ListHeaderComponent={
          <ScreenHeader
            title={t({
              comment: 'The Notifications screen: its title, and the label of the bell button that opens it.',
              message: 'Notifications',
            })}
            onBack={() => navigation.goBack()}
            right={
              <PillButton
                label={t({
                  comment: "The Blocked people screen: its title, and the buttons that open it from Account and Notifications. Fits about 15 characters (13 in Cyrillic): the screen's title is set large.",
                  message: 'Blocked people',
                })}
                onPress={() => navigation.navigate('BlockedPeople')}
              />
            }
          />
        }
        ListEmptyComponent={
          rows !== null ? (
            <EmptyState
              title={t({ comment: 'Title of the Notifications screen when there are none.', message: 'No notifications yet' })}
              hint={t({
                comment: 'Under the title when there are no notifications.',
                message: 'Invitations to shared lists show up here.',
              })}
              ink={colors.text}
            />
          ) : loadError ? null : (
            <View style={styles.loading}>
              <ActivityIndicator
                accessibilityLabel={t({ comment: 'VoiceOver only: a spinner while the notifications load.', message: 'Loading notifications' })}
                color={colors.text}
              />
            </View>
          )
        }
        // After the last card: the next page's spinner while one is on its way, then the landscape,
        // pushed to the bottom of a short page and scrolled to on a long one, as on Account.
        ListFooterComponent={
          <View style={styles.footer}>
            {loadingMore ? (
              <ActivityIndicator
                accessibilityLabel={t({
                  comment: 'VoiceOver only: a spinner while the next page of notifications loads.',
                  message: 'Loading more notifications',
                })}
                color={colors.text}
                style={styles.loadingMore}
              />
            ) : null}
            <View style={styles.spacer} />
            <HorizonFooter />
          </View>
        }
        ListFooterComponentStyle={styles.footer}
        onEndReached={cursor !== null && !loadingMore ? () => void loadMore() : undefined}
        onEndReachedThreshold={0.5}
      />
      {chatAvailable() ? <ChatButton onPress={() => navigation.navigate('Chat')} /> : null}
    </Backdrop>
  );
}
