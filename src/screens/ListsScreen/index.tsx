import { plural } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddBar } from '../../components/AddBar';
import { Band } from '../../components/Band';
import { BarSentence } from '../../components/BarSentence';
import { BlockedBanner } from '../../components/BlockedBanner';
import { ChatButton } from '../../components/ChatButton';
import { CoverageLine } from '../../components/CoverageLine';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { Horizon } from '../../components/Horizon';
import { IconButton } from '../../components/IconButton';
import { BellIcon, PersonIcon } from '../../components/icons';
import { ListRow } from '../../components/ListRow';
import { ModeButton } from '../../components/ModeButton';
import { PullRefresh } from '../../components/PullRefresh';
import { SearchField } from '../../components/SearchField';
import { ShowDeletedToggle } from '../../components/ShowDeletedToggle';
import { Sky } from '../../components/Sky';
import { SortButtons } from '../../components/SortButtons';
import { SyncBanner } from '../../components/SyncBanner';
import { MAX_NAME_LENGTH } from '../../lib/limits/constants';
import { coverageLine, noMatchesHint, noMatchesTitle, searchSummary } from '../../lib/searchCopy';
import { chatAvailable } from '../../lib/supabaseTarget';
import type { ListsScreenProps } from '../../navigation/types';
import { nextSort } from '../../state/arrange';
import { bandAt } from '../../state/bands';
import { canManageList } from '../../state/roles';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { spacing } from '../../theme';
import { PURGE_DAYS, SKY_HEIGHT, SORT_KEYS } from './constants';
import { useStyles } from './styles';
import { useListsScreen } from './useListsScreen';

export function ListsScreen({ navigation, route }: ListsScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    lists,
    listCursors,
    listCounts,
    error,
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
    refreshing,
    onRefresh,
  } = useListsScreen({ navigation, route });
  const days = PURGE_DAYS;

  // Live mode only, once the lists are known. Hidden over an empty, complete stream in create mode,
  // where there is nothing to search; the first list brings it back.
  const modeButton =
    !loading && !showDeleted && !(shownMode === 'create' && emptyAndComplete) ? (
      <ModeButton
        mode={shownMode}
        newLabel={t({ comment: 'VoiceOver only: the round + button that shows the field for naming a new list.', message: 'New list' })}
        dot={arranged}
        summary={searchSummary(query, listSort)}
        onPress={switchMode}
      />
    ) : null;

  // Whatever holds the Create bar's place. Nothing is created from the bin, so it says what it is
  // there — and keeps the sort buttons' 44pt as sky when entered from search, so `Show deleted`
  // stays under the finger that tapped it.
  let slot;
  if (showDeleted) {
    slot = (
      <>
        <BarSentence>
          {t({
            comment: 'In place of the search field while the bin is shown: what the screen lists now.',
            message: 'Deleted lists, newest first.',
          })}
        </BarSentence>
        {shownMode === 'search' ? <View style={styles.sortSky} /> : null}
      </>
    );
  } else if (shownMode === 'search') {
    slot = (
      <>
        <SearchField
          placeholder={t({ comment: 'Placeholder and label of the field that searches the lists by name.', message: 'Search lists' })}
          value={query}
          onChangeText={setQuery}
        />
        <SortButtons
          sort={listSort}
          keys={SORT_KEYS}
          onPress={(key) => setListSort(nextSort(listSort, key))}
        />
      </>
    );
  } else if (full) {
    slot = <BarSentence>{full}</BarSentence>;
  } else {
    slot = (
      <AddBar
        placeholder={t({ comment: 'Placeholder of the field where a new list is named.', message: 'New list name' })}
        buttonLabel={t({
          comment: 'Button (verb) beside the field: creates a list with the name typed. Fits about 10 characters.',
          message: 'Create',
        })}
        autoFocus={focusCreate}
        maxLength={MAX_NAME_LENGTH}
        onSubmit={(name) => createList(name)}
      />
    );
  }

  // Sticky, so the Create bar is always in reach — and so it carries its own sky: the rows scroll up
  // behind it, and the screen's `Sky` layer below would let them show through, above the hill's
  // curve most of all. The same drawing from the same top, so at rest nothing changes.
  const header = (
    <View>
      <View
        style={styles.headerSky}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Sky height={SKY_HEIGHT} />
      </View>
      <View style={[styles.titleRow, { paddingTop: insets.top + spacing.lg }]}>
        <Text accessibilityRole="header" style={styles.title}>
          <Trans comment="Title (heading) of the app's main screen, which shows every list of the person's. Set large beside three round buttons: fits about 10 characters (9 in Cyrillic), so a plain 'Lists' is fine where 'My Lists' runs longer.">My Lists</Trans>
        </Text>
        {/* Three round 36pt buttons (task 28, D7): the mode button, the bell, and the person. Glyphs
            only, so each says what it is through its label alone — `Account` kept from the pill. */}
        <View style={styles.titleActions}>
          {modeButton}
          <IconButton
            label={t({
              comment: 'The Notifications screen: its title, and the label of the bell button that opens it.',
              message: 'Notifications',
            })}
            value={
              anyUnread
                ? t({
                    comment: 'VoiceOver only: the bell button\'s value, how many notifications are unread. # is that number.',
                    message: plural(unreadCount, { other: '# unread' }),
                  })
                : undefined
            }
            outline={colors.outline}
            dot={anyUnread}
            onPress={openNotifications}>
            <BellIcon color={colors.text} />
          </IconButton>
          <IconButton
            label={t({ comment: "The Account screen's title, and the label of the button that opens it.", message: 'Account' })}
            outline={colors.outline}
            onPress={openAccount}>
            <PersonIcon color={colors.text} />
          </IconButton>
        </View>
      </View>
      {loading ? (
        <View style={styles.loadingBlock}>
          <ActivityIndicator
            accessibilityLabel={t({ comment: 'VoiceOver only: a spinner while the lists load.', message: 'Loading your lists' })}
            color={colors.text}
          />
        </View>
      ) : (
        <>
          <SyncBanner pending={pending} />
          {slot}
          {completion.status ? (
            <CoverageLine
              text={coverageLine({
                rows: 'lists',
                status: completion.status,
                searching,
                held: live.length,
                total: listCounts.total,
              })}
              onRetry={completion.status === 'failed' ? completion.retry : undefined}
            />
          ) : null}
        </>
      )}
      <Horizon ground={bandAt(colors, 0).color}>
        {/* Kept while checked, so restoring the bin's last list does not take away the way back. */}
        {!loading && (binned > 0 || showDeleted) ? (
          <ShowDeletedToggle checked={showDeleted} onChange={setShowDeleted} />
        ) : null}
      </Horizon>
    </View>
  );

  // The screen's own background, not the sky: what an overscroll past a short list — or past the
  // last row of a long one — reveals below the content, so it reads as a continuation of the last
  // band rather than a seam. `bandAt` bounces back and forth across the ramp past index 5.
  const ground = bandAt(colors, Math.max(visible.length, 1) - 1);
  const groundColor = ground.color;

  return (
    <View style={[styles.screen, { backgroundColor: groundColor }]}>
      {/*
        `pointerEvents="none"` matters here, not just on the `Sky` SVG inside it: an absolutely
        positioned View stacks above a static sibling like the `FlatList` below regardless of DOM
        order (a plain CSS rule on web), so without it this decorative layer silently swallows
        every tap on the header and the first several rows.
      */}
      <View
        style={[styles.sky, { height: SKY_HEIGHT }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Sky height={SKY_HEIGHT} />
      </View>

      {error || blocked ? (
        <View style={{ paddingTop: insets.top }}>
          {error ? <ErrorBanner message={error} /> : null}
          {blocked ? (
            <BlockedBanner blocked={blocked} lists={lists} onRestore={restoreBlocked} onDiscard={discardBlocked} />
          ) : null}
        </View>
      ) : null}

      <FlatList
        data={visible}
        keyExtractor={(list) => list.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <ListRow
            list={item}
            index={index}
            onOpen={openList}
            onSetDeleted={canManageList(item.role) ? setListDeleted : undefined}
          />
        )}
        ListHeaderComponent={header}
        // With a `ListHeaderComponent`, index 0 is the header itself.
        stickyHeaderIndices={[0]}
        // The header pads the status bar whether or not a banner sits above the list.
        refreshControl={<PullRefresh refreshing={refreshing} onRefresh={onRefresh} offset={insets.top} />}
        ListEmptyComponent={
          // `ListFooterComponent` does not render alongside `ListEmptyComponent` — confirmed by
          // inspection, not assumed — so the empty state has to guarantee its own minimum height
          // itself, the same way the non-empty footer below does for a short list. Rendered bare
          // while loading too: the horizon's hill is this band's top edge, and without it the hill
          // would float on sky.
          <Band index={0} style={styles.footer}>
            {loading ? null : showDeleted ? (
              <EmptyState
                title={t({ comment: 'Title when the bin (the deleted lists or items) is empty.', message: 'The bin is empty' })}
                hint={t({
                  comment: 'Under the title when the bin of lists is empty: how long deleted lists are kept. # is a number of days (30).',
                  message: plural(days, { other: 'Deleted lists wait here for # days.' }),
                })}
                ink={bandAt(colors, 0).ink}
              />
            ) : live.length === 0 ? (
              <EmptyState
                title={t({ comment: 'Title of the Lists screen before the person has any list.', message: 'No lists yet' })}
                hint={t({
                  comment: 'Under the title before the person has any list. "Groceries" is an example name for a shopping list.',
                  message: 'Name your first list above — for example, Groceries.',
                })}
                ink={bandAt(colors, 0).ink}
              />
            ) : (
              // Never "No matches" over partial data: while lists are still to load, it says how
              // many were searched, and the coverage line above says the rest.
              <EmptyState
                title={noMatchesTitle({
                  query,
                  rows: 'lists',
                  partial: listCursors.live !== null,
                  held: live.length,
                })}
                hint={noMatchesHint()}
                ink={bandAt(colors, 0).ink}
              />
            )}
          </Band>
        }
        // A short (non-empty) list doesn't reach past the bounded `Sky` layer behind the
        // `FlatList` on its own. A footer with a concrete `minHeight` matching `SKY_HEIGHT`
        // guarantees solid, ground-colored content past every point `Sky` reaches, however few
        // rows there are, so it never peeks through underneath. The next page's spinner sits at its
        // top, right under the last row, so the ground stays whether or not a page is on its way.
        ListFooterComponent={loading || visible.length === 0 ? null : (
          <View style={[styles.footer, { backgroundColor: groundColor }]}>
            {loadingMore ? (
              <ActivityIndicator
                accessibilityLabel={t({ comment: 'VoiceOver only: a spinner while the next page of lists loads.', message: 'Loading more lists' })}
                color={ground.ink}
                style={styles.loadingMore}
              />
            ) : null}
          </View>
        )}
        onEndReached={more && !loadingMore ? () => void loadNextPage() : undefined}
        onEndReachedThreshold={0.5}
      />

      {/* Over the rows, outside the list: the tall footer already lets the last row clear it. */}
      {chatAvailable() ? <ChatButton onPress={() => navigation.navigate('Chat')} /> : null}
    </View>
  );
}
