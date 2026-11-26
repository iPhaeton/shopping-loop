import { useLingui } from '@lingui/react/macro';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '../../components/Backdrop';
import { ChatButton } from '../../components/ChatButton';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { HorizonFooter } from '../../components/HorizonFooter';
import { PullRefresh } from '../../components/PullRefresh';
import { ScreenHeader } from '../../components/ScreenHeader';
import { ScreenSky } from '../../components/ScreenSky';
import { Separator } from '../../components/Separator';
import { chatAvailable } from '../../lib/supabaseTarget';
import type { BlockedPeopleScreenProps } from '../../navigation/types';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { BlockedPersonCard } from './BlockedPersonCard';
import { NONE } from './constants';
import { useStyles } from './styles';
import { useBlockedPeopleScreen } from './useBlockedPeopleScreen';


/**
 * The people this account blocked from Notifications (task 28, D5), newest block first, a page of
 * 100 at a time (D8). Online-only, as Notifications is: the rows are local `useState`.
 *
 * **Nothing reloads it but a pull.** Only this screen changes the list while it is open, so the first
 * page loads on mount and a scroll to the end appends the next. A pull to refresh (task 48 step 2)
 * loads the first page again, replacing whatever was scrolled to; a page still on its way from the
 * old cursor is dropped, and the newest load is the one that lands.
 *
 * **Unblock is one tap, with no confirm** — nothing is lost by it. The row goes from the screen and
 * the cursor stays as it was: the next page continues from the cursor's values, not from its row,
 * so a dropped row never makes it skip one. The bell's count is re-read, because that person's
 * unread notifications count again, and only their restored invitations nudge about it. Unblocks
 * are independent, so each pill waits only on its own.
 *
 * Laid out on Account's frame, as Notifications is.
 */
export function BlockedPeopleScreen({ navigation }: BlockedPeopleScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { rows, cursor, loadError, unblocking, loadingMore, error, loadMore, unblock, refreshing, onRefresh } =
    useBlockedPeopleScreen();

  return (
    <Backdrop art={<ScreenSky />}>
      {error ? (
        <View style={{ paddingTop: insets.top }}>
          <ErrorBanner message={error} />
        </View>
      ) : null}

      <FlatList
        data={rows ?? NONE}
        keyExtractor={(person) => person.userId}
        renderItem={({ item, index }) => (
          <View style={[styles.item, index === 0 && styles.first]}>
            <BlockedPersonCard person={item} unblocking={unblocking} unblock={unblock} />
          </View>
        )}
        extraData={unblocking}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.content}
        // `ScreenHeader` pads the status bar whether or not a banner sits above the list.
        refreshControl={<PullRefresh refreshing={refreshing} onRefresh={onRefresh} offset={insets.top} />}
        ListHeaderComponent={
          <ScreenHeader
            title={t({
              comment: "The Blocked people screen: its title, and the buttons that open it from Account and Notifications. Fits about 15 characters (13 in Cyrillic): the screen's title is set large.",
              message: 'Blocked people',
            })}
            onBack={() => navigation.goBack()}
          />
        }
        ListEmptyComponent={
          rows === null ? (
            loadError ? null : (
              <View style={styles.loading}>
                <ActivityIndicator
                  accessibilityLabel={t({ comment: 'VoiceOver only: a spinner while the blocked people load.', message: 'Loading blocked people' })}
                  color={colors.text}
                />
              </View>
            )
          ) : cursor === null ? (
            <EmptyState
              title={t({ comment: 'Title of the Blocked people screen when nobody is blocked.', message: "You haven't blocked anyone" })}
              hint={t({
                comment: 'Under the title when nobody is blocked. "Notifications" is the name of that screen.',
                message: 'People you block from Notifications show up here.',
              })}
              ink={colors.text}
            />
          ) : null
        }
        // After the last card: the next page's spinner while one is on its way, then the landscape,
        // as on Notifications.
        ListFooterComponent={
          <View style={styles.footer}>
            {loadingMore ? (
              <ActivityIndicator
                accessibilityLabel={t({
                  comment: 'VoiceOver only: a spinner while the next page of blocked people loads.',
                  message: 'Loading more blocked people',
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
