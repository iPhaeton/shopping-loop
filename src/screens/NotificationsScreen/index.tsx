import { useLingui } from '@lingui/react/macro';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '../../components/Backdrop';
import { ChatButton } from '../../components/ChatButton';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { HorizonFooter } from '../../components/HorizonFooter';
import { PillButton } from '../../components/PillButton';
import { PullRefresh } from '../../components/PullRefresh';
import { ScreenHeader } from '../../components/ScreenHeader';
import { ScreenSky } from '../../components/ScreenSky';
import { Separator } from '../../components/Separator';
import { chatAvailable } from '../../lib/supabaseTarget';
import type { NotificationsScreenProps } from '../../navigation/types';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { NONE } from './constants';
import { NotificationCard } from './NotificationCard';
import { useStyles } from './styles';
import { useNotificationsScreen } from './useNotificationsScreen';

/**
 * Invitations to you, and the answers to yours (task 28), newest first, a page of 100 at a time
 * (D8). Online-only, like Sharing: the rows are local `useState`, nothing is cached, and Accept and
 * Decline go straight to the database rather than through the outbox.
 *
 * **Every read replaces from the top.** A reload — on mount, on a `notifications/changed` nudge, on a
 * pull to refresh (task 48 step 2, with the bell's count), and after every answer — re-reads in one
 * call every row shown (at least a page), so a withdrawn invitation disappears and an answered one
 * changes state on every loaded page, not only the first.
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
  const {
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
  } = useNotificationsScreen({ navigation });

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
        // `ScreenHeader` pads the status bar whether or not a banner sits above the list.
        refreshControl={<PullRefresh refreshing={refreshing} onRefresh={onRefresh} offset={insets.top} />}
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
