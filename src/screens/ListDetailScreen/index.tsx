import { plural } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddBar } from '../../components/AddBar';
import { BarSentence } from '../../components/BarSentence';
import { BlockedBanner } from '../../components/BlockedBanner';
import { ChatButton } from '../../components/ChatButton';
import { CHAT_CLEARANCE } from '../../components/ChatButton/constants';
import { CoverageLine } from '../../components/CoverageLine';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { Hillside } from '../../components/Hillside';
import { ChevronIcon } from '../../components/icons';
import { IconButton } from '../../components/IconButton';
import { ItemRow } from '../../components/ItemRow';
import { ModeButton } from '../../components/ModeButton';
import { PillButton } from '../../components/PillButton';
import { PullRefresh } from '../../components/PullRefresh';
import { SearchField } from '../../components/SearchField';
import { ShowDeletedToggle } from '../../components/ShowDeletedToggle';
import { SkyFill } from '../../components/SkyFill';
import { SortButtons } from '../../components/SortButtons';
import { SyncBanner } from '../../components/SyncBanner';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '../../lib/limits/constants';
import { coverageLine, noMatchesHint, noMatchesTitle, searchSummary } from '../../lib/searchCopy';
import { chatAvailable } from '../../lib/supabaseTarget';
import type { ListDetailScreenProps } from '../../navigation/types';
import { nextSort } from '../../state/arrange';
import { bandAt } from '../../state/bands';
import { canManageList } from '../../state/roles';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { spacing } from '../../theme';
import { HEADER_GAP, PURGE_DAYS, SORT_KEYS } from './constants';
import { useStyles } from './styles';
import { useListDetailScreen } from './useListDetailScreen';

export function ListDetailScreen({ navigation, route }: ListDetailScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    listId,
    lists,
    error,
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
    setNote,
    expandedOf,
    toggleNote,
    editingChanged,
    listRef,
    measureHeader,
    pinned,
    switchMode,
    submitRename,
    refreshing,
    onRefresh,
  } = useListDetailScreen({ navigation, route });
  const days = PURGE_DAYS;

  // What every row shares, spread into each as Notifications spreads its cards'.
  const row = {
    editable,
    onToggle: toggle,
    onToggleNote: toggleNote,
    onRename: editable ? rename : undefined,
    onSetNote: editable ? setNote : undefined,
    onSetDeleted: editable ? setDeleted : undefined,
    onEditing: editingChanged,
    titleMaxLength: MAX_NAME_LENGTH,
    noteMaxLength: MAX_NOTE_LENGTH,
  };

  // Live mode only, once the rows are in, and only where there is a create mode to switch to — so
  // never for a reader or on a binned list. Hidden over an empty, complete list in create mode,
  // where there is nothing to search; the first item brings it back.
  const modeButton =
    list && loaded && editable && !showDeleted && !(shownMode === 'create' && emptyAndComplete) ? (
      <ModeButton
        mode={shownMode}
        newLabel={t({ comment: 'VoiceOver only: the round + button that shows the field for adding an item.', message: 'New item' })}
        dot={arranged}
        summary={searchSummary(shownQuery, sort)}
        onPress={switchMode}
      />
    ) : null;

  // Where the Add bar sits on the mockup (y 172), whichever the list calls for. Only once the items
  // are in: before that nothing may write, and a notice about what you cannot do can wait for the
  // list it is about.
  let slot = null;
  if (list && loaded) {
    const listName = list.name;
    if (showDeleted && !binned) {
      // Nothing is added to the bin, and it is never searched, so it says what it is in the slot —
      // keeping the sort buttons' 44pt as sky when entered from search, so `Show deleted` stays
      // under the finger that tapped it. A binned list's notice, below, is not a write control, so
      // it stays in either view.
      slot = (
        <>
          <BarSentence>
            {t({
              comment: "In place of the search field while a list's bin is shown: what the screen lists now.",
              message: 'Deleted items, newest first.',
            })}
          </BarSentence>
          {shownMode === 'search' ? <View style={styles.sortSky} /> : null}
        </>
      );
    } else if (shownMode === 'search' && !binned) {
      slot = (
        <>
          <SearchField
            placeholder={t({ comment: "Placeholder and label of the field that searches a list's items by name.", message: 'Search items' })}
            value={query}
            onChangeText={setQuery}
          />
          <SortButtons
            sort={sort}
            keys={SORT_KEYS}
            onPress={(key) => setItemSort(listId, nextSort(sort, key))}
          />
        </>
      );
    } else if (editable) {
      slot = (
        <AddBar
          placeholder={t({ comment: 'Placeholder of the field where a new item is typed.', message: 'Add an item' })}
          buttonLabel={t({
            comment: 'Button (verb) beside the field: adds the item typed to the list. Fits about 10 characters.',
            message: 'Add',
          })}
          autoFocus={focusAdd}
          maxLength={MAX_NAME_LENGTH}
          onSubmit={(title) => addItem(list.id, title)}
        />
      );
    } else if (binned) {
      slot = (
        <View style={styles.card}>
          {/*
            Spelled out because the two tombstones are independent and the surprise is otherwise
            silent: restore a list you binned six items inside, and you get the list back missing
            six items with nothing on screen to say where they went.
          */}
          <Text style={styles.noticeText}>
            <Trans comment="On a deleted list's own screen. “Show deleted” is the switch of that name: use its translation.">
              This list is in the bin. Restoring it brings back everything except the items you
              deleted separately — those are one tick of Show deleted away.
            </Trans>
          </Text>
          {canManageList(list.role) ? (
            <View style={styles.cardAction}>
              <PillButton
                variant="filled"
                label={t({
                  comment:
                    "Takes a deleted list out of the bin: what VoiceOver reads for the icon on the Lists screen, and the visible label of the button on the list's own screen. {listName} is the list's name as typed: never inflect it.",
                  message: `Restore ${listName}`,
                })}
                onPress={() => setListDeleted(listId, false)}
              />
            </View>
          ) : null}
        </View>
      );
    }
  }

  // Built here as a value, never as an inline component type: a component defined in this render
  // would be a new type on every render, remounting the Add bar and throwing away its draft.
  //
  // Sticky, so the Add bar is always in reach, and opaque top to bottom — `SkyFill` behind the
  // padded block, `Hillside`'s own sky under the hill — because the rows scroll up behind it.
  // `styles.header` fills whatever those two leave uncovered: on Android, a pixel row where they
  // meet, which without it shows the band color behind the list as a light line.
  const header = (
    <View style={styles.header} onLayout={measureHeader}>
      <View
        style={styles.overscrollSky}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View
        style={{ paddingTop: (pinned ? 0 : insets.top) + HEADER_GAP }}
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.height !== skyHeight) setSkyHeight(layout.height);
        }}>
        <View
          style={styles.fill}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <SkyFill />
        </View>

        <View style={styles.headerRow}>
          <IconButton label={t({ comment: 'VoiceOver only: the round arrow button that goes back to the previous screen.', message: 'Back' })} outline={colors.outline} onPress={() => navigation.goBack()}>
            <ChevronIcon direction="left" color={colors.text} size={18} />
          </IconButton>
          {/*
            `Share list` is for every member, not only owners: `list_members_of` is gated on the
            caller's own membership and hands a reader the full roster, and "who else can see my
            shopping list" is a fair question for them to ask. Only renaming is an owner's to do.
          */}
          {list ? (
            <View style={styles.headerPills}>
              {modeButton}
              {manageable ? (
                <PillButton
                  label={t({ comment: 'VoiceOver only: the Rename button in a list\'s header.', message: 'Rename list' })}
                  visibleLabel={t({
                    comment: "Button (verb) in a list's header: renames the list. Fits about 10 characters (9 in Cyrillic): it shares the header with Share and two round buttons, and the two words together fit about 19 characters (16 in Cyrillic).",
                    message: 'Rename',
                  })}
                  onPress={() => setRenaming((open) => !open)}
                />
              ) : null}
              <PillButton
                label={t({
                  comment: "VoiceOver only: the Share button in a list's header, which opens who has access to the list.",
                  message: 'Share list',
                })}
                visibleLabel={t({
                  comment: "Button (verb): shares something through the system share sheet, or opens who a list is shared with. Fits about 9 characters (8 in Cyrillic): in a list's header it shares the row with Rename and two round buttons, the two words together about 19 characters (16 in Cyrillic).",
                  message: 'Share',
                })}
                onPress={() => navigation.navigate('Sharing', { listId })}
              />
            </View>
          ) : null}
        </View>

        {/* The rename bar takes the title's own place — it is the title being edited — and is the
            same height, so nothing below it moves while it is open. */}
        {list && renaming && manageable ? (
          <View style={styles.titleSlot}>
            <AddBar
              placeholder={t({ comment: 'Placeholder of the field that renames a list.', message: 'List name' })}
              buttonLabel={t({
                comment: 'Button beside a name being edited: saves the new name. Fits about 10 characters.',
                message: 'Save',
              })}
              initialValue={list.name}
              maxLength={MAX_NAME_LENGTH}
              onSubmit={submitRename}
            />
          </View>
        ) : list ? (
          <Text accessibilityRole="header" style={styles.title} numberOfLines={2}>
            {list.name}
          </Text>
        ) : null}

        <SyncBanner pending={pending} />

        {slot ? <View style={styles.slot}>{slot}</View> : null}

        {/* Under the slot, in either mode: how much of the list the results cover, then — for a
            reader, whose slot holds the search — that the list is theirs to read only. */}
        {completion.status ? (
          <CoverageLine
            text={coverageLine({
              rows: 'items',
              status: completion.status,
              searching,
              held: live.length,
            })}
            onRetry={completion.status === 'failed' ? completion.retry : undefined}
          />
        ) : null}
        {list && loaded && !editable && !binned ? (
          <CoverageLine
            text={t({
              comment: 'Under the search field on a list this person can only read.',
              message: 'Read only — you can see this list but not change it.',
            })}
          />
        ) : null}
      </View>

      <Hillside ground={bandAt(colors, 0).color}>
        {/* Kept while checked, so restoring the bin's last item does not take away the way back. */}
        {loaded && (inBin > 0 || showDeleted) && list ? (
          <ShowDeletedToggle checked={showDeleted} onChange={setShowDeleted} />
        ) : null}
      </Hillside>
    </View>
  );

  // The screen's own background, not the sky: what shows below the last row — past a short list,
  // in an overscroll, or under an empty one — so it reads as that row's band carrying on. With no
  // rows it is the first band, the one the hill is the top edge of.
  const last = bandAt(colors, Math.max(visible.length, 1) - 1);

  // `ink`: on a band, `textMuted` falls short of AA for the hint.
  const empty = !list ? (
    lookup !== 'done' ? (
      <ActivityIndicator
        accessibilityLabel={t({ comment: 'VoiceOver only: a spinner while a list is looked up.', message: 'Loading list' })}
        color={last.ink}
        style={styles.loading}
      />
    ) : (
      <EmptyState
        title={t({ comment: 'Title when the list asked for is not there any more (deleted, or access removed).', message: 'List not found' })}
        hint={t({
          comment: 'Under the title when the list asked for is not there any more.',
          message: 'Go back and pick a list from the list screen.',
        })}
        ink={last.ink}
      />
    )
  ) : !loaded ? (
    <ActivityIndicator
      accessibilityLabel={t({ comment: "VoiceOver only: a spinner while a list's items load.", message: 'Loading list items' })}
      color={last.ink}
      style={styles.loading}
    />
  ) : showDeleted ? (
    <EmptyState
      title={t({ comment: 'Title when the bin (the deleted lists or items) is empty.', message: 'The bin is empty' })}
      hint={t({
        comment: "Under the title when a list's bin is empty: how long deleted items are kept. # is a number of days (30).",
        message: plural(days, { other: 'Deleted items wait here for # days.' }),
      })}
      ink={last.ink}
    />
  ) : live.length === 0 ? (
    <EmptyState
      title={t({ comment: 'Title of a list with no items yet.', message: 'Nothing on this list' })}
      hint={
        editable
          ? t({ comment: 'Under the title of an empty list, for someone who can add to it.', message: 'Add your first item above.' })
          : t({ comment: 'Under the title of an empty list, for someone who can only read it.', message: 'Nobody has added anything yet.' })
      }
      ink={last.ink}
    />
  ) : (
    // Never "No matches" over partial data: while rows are still to load, it says how many were
    // searched, and the coverage line above says the rest.
    <EmptyState
      title={noMatchesTitle({
        query: shownQuery,
        rows: 'items',
        partial: list.nextLive !== null,
        held: live.length,
      })}
      hint={noMatchesHint()}
      ink={last.ink}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: last.color }]}>

      {pinned ? (
        <View style={[styles.pinned, { paddingTop: insets.top }]}>
          {error ? <ErrorBanner message={error} /> : null}
          {blocked ? (
            <BlockedBanner
              blocked={blocked}
              lists={lists}
              onRestore={restoreBlocked}
              onDiscard={discardBlocked}
            />
          ) : null}
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef}
          data={visible}
          // Which notes are unfolded: rows re-render on a fold, and `ItemRow`'s `memo` keeps it to one.
          extraData={expandedOf}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => <ItemRow item={item} index={index} expanded={expandedOf(item.id)} {...row} />}
          // The edited row is always laid out (it was just tapped), so this is only a guard.
          onScrollToIndexFailed={() => {}}
          ListHeaderComponent={header}
          // With a `ListHeaderComponent`, index 0 is the header itself.
          stickyHeaderIndices={[0]}
          // The header pads the status bar unless a banner is pinned above the list, which takes it.
          refreshControl={<PullRefresh refreshing={refreshing} onRefresh={onRefresh} offset={pinned ? 0 : insets.top} />}
          ListEmptyComponent={empty}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                accessibilityLabel={t({ comment: 'VoiceOver only: a spinner while the next page of items loads.', message: 'Loading more items' })}
                color={last.ink}
                style={styles.footer}
              />
            ) : null
          }
          // The last row's controls come out from under the floating chat button.
          contentContainerStyle={{ paddingBottom: insets.bottom + (chatAvailable() ? CHAT_CLEARANCE : spacing.xl) }}
          keyboardShouldPersistTaps="handled"
          onEndReached={more && !loadingMore ? () => void loadNextPage() : undefined}
          onEndReachedThreshold={0.5}
        />
      </KeyboardAvoidingView>

      {/*
        Keeps the status bar on clean sky. Nothing scrolls under it now that the header is pinned,
        but iOS 26 draws a light blur there over this screen's list, pinned or not — never over
        Lists' — and the header cannot hide it from inside that list. react-native-screens'
        `scrollEdgeEffects` does not reach it, `hidden` or `hard`. Drawn above the list, this does.
      */}
      <View
        style={[styles.statusBarSky, { height: insets.top }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <View style={{ height: skyHeight }}>
          <SkyFill initialHeight={skyHeight} />
        </View>
      </View>

      {chatAvailable() ? <ChatButton onPress={() => navigation.navigate('Chat', { listId })} /> : null}
    </View>
  );
}
