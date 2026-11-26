import { Trans, useLingui } from '@lingui/react/macro';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatButton } from '../../components/ChatButton';
import { CHAT_CLEARANCE } from '../../components/ChatButton/constants';
import { EmptyState } from '../../components/EmptyState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { Hillside } from '../../components/Hillside';
import { ChevronIcon } from '../../components/icons';
import { IconButton } from '../../components/IconButton';
import { Notice } from '../../components/Notice';
import { PullRefresh } from '../../components/PullRefresh';
import { RolePicker } from '../../components/RolePicker';
import { HEADER_GAP } from '../../components/ScreenHeader/constants';
import { SkyFill } from '../../components/SkyFill';
import { UserAutocomplete } from '../../components/UserAutocomplete';
import { chatAvailable } from '../../lib/supabaseTarget';
import type { SharingScreenProps } from '../../navigation/types';
import { bandAt, contrastRatio } from '../../state/bands';
import { useTheme } from '../../state/ThemeContext/useTheme';
import { spacing } from '../../theme';
import { AddressInvitationCard } from './AddressInvitationCard';
import { InvitationCard } from './InvitationCard';
import { MemberCard } from './MemberCard';
import { useStyles } from './styles';
import { useSharingScreen } from './useSharingScreen';
import { inviteAs } from './utils';

/**
 * Who else has access, and — for an owner — how to change it: invite somebody, withdraw an
 * invitation, change a role, remove a member.
 *
 * **Online-only, like Notifications.** The roster and the open invitations come from RPCs, they are
 * not in `State`, and they are not cached, so there is nothing to show offline and nothing to queue.
 * Their state is local `useState` the way `SignInScreen` holds its phases, and the writes go straight
 * to `membersApi` rather than through the outbox: `inviteToList` takes an id `UserAutocomplete`
 * already resolved via a search result, so there is nothing left to look up, and what it changes has
 * to stay live rather than queued.
 *
 * **Inviting adds nobody** (task 28, D1). The person shows under Invited until they accept — then
 * the roster — or decline, or an owner withdraws, or it expires; a nudge on this list re-reads both.
 *
 * **An email address can be invited too** (task 47), through `inviteByEmail`. Its row on Invited
 * shows the address as typed, never whose account it is (D2), whether the address has an account or
 * not. The one thing the answer tells is that no invitation email can go today (`dailyCapReached`),
 * and the screen says so in a note where a refusal would show, until the next write or leaving.
 *
 * **Laid out as List detail is:** a header pinned over the roster — Back, the title, an owner's
 * invite bar, and the `Hillside` whose hill the roster's land starts from — so inviting is always
 * in reach, however long the roster, and the cards slide up under the hill.
 */
export function SharingScreen({ navigation, route }: SharingScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    listId,
    userId,
    list,
    members,
    invitations,
    error,
    capNote,
    pending,
    query,
    selected,
    inviteRole,
    setInviteRole,
    confirmingLeave,
    setConfirmingLeave,
    confirmingRemoveUserId,
    setConfirmingRemoveUserId,
    confirmingWithdrawId,
    setConfirmingWithdrawId,
    skyHeight,
    setSkyHeight,
    manageable,
    soleOwner,
    run,
    canInvite,
    now,
    invite,
    changeQuery,
    selectTarget,
    refreshing,
    onRefresh,
  } = useSharingScreen({ navigation, route });

  // The land the roster lies on: band 0, the colour of the hill the header ends in, so a card
  // scrolling up slides under that hill with no seam. The hints lie on it too, and `textSecondary`
  // falls short of AA on it by night — so the band's own ink there.
  const ground = bandAt(colors, 0);
  const hintColor =
    contrastRatio(colors.textSecondary, ground.color) >= 4.5 ? colors.textSecondary : ground.ink;

  // What each row of the two sections takes from here.
  const memberCard = {
    userId,
    listId,
    manageable,
    soleOwner,
    pending,
    run,
    confirmingLeave,
    setConfirmingLeave,
    confirmingRemoveUserId,
    setConfirmingRemoveUserId,
  };
  const invitationCard = { now, pending, run, confirmingWithdrawId, setConfirmingWithdrawId };
  // An address's card also holds D9's hint, which lies on the land.
  const addressCard = { ...invitationCard, hintColor };

  // Pinned, and opaque top to bottom, as List detail's header is and for the same reasons
  // (ai/kb/entries/list-headers-are-pinned-and-opaque.md): `SkyFill` behind the padded block,
  // `Hillside`'s own sky under the hill, the `skyHorizon` fill under both, and sky above it for a
  // pull-down bounce. An error pins itself above the list instead, taking the safe-area inset.
  const header = (
    <View style={styles.header}>
      <View
        style={styles.overscrollSky}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {/* Raised over `Hillside`, its later sibling: the invite suggestions hang out of this block
          and over the strip. */}
      <View
        style={[styles.top, { paddingTop: (error || capNote ? 0 : insets.top) + HEADER_GAP }]}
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
          <IconButton
            label={t({ comment: 'VoiceOver only: the round arrow button that goes back to the previous screen.', message: 'Back' })}
            outline={colors.outline}
            onPress={() => navigation.goBack()}>
            <ChevronIcon direction="left" color={colors.text} size={18} />
          </IconButton>
        </View>
        <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
          <Trans comment="Title (heading) of the screen that shows who has access to a list, and lets an owner invite people.">
            Sharing
          </Trans>
        </Text>

        {/* Where List detail puts its Add bar. */}
        {manageable ? (
          <View style={styles.slot}>
            <UserAutocomplete
              value={query}
              onChangeText={changeQuery}
              onSelect={selectTarget}
              selected={selected}
              canInvite={canInvite}
              onInvite={invite}
              listId={listId}
              disabled={pending}
            />
          </View>
        ) : null}
      </View>

      {/* The role, where List detail keeps Show deleted — only once somebody is picked. Before that
          there is nobody to give it to, and the open suggestions hang over this spot: under their
          blur, a checked segment smears into a dark blot. The role picked survives it hiding. */}
      <Hillside ground={ground.color}>
        {selected ? (
          <View style={styles.invitePicker}>
            <RolePicker
              value={inviteRole}
              labelFor={inviteAs}
              disabled={pending}
              track="surface"
              size="small"
              onChange={setInviteRole}
            />
          </View>
        ) : null}
      </Hillside>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: ground.color }]}>
      {error || capNote ? (
        <View style={[styles.pinned, { paddingTop: insets.top }]}>
          {error ? (
            <ErrorBanner message={error} />
          ) : (
            <Notice
              message={t({
                comment:
                  'A note on the Sharing screen after inviting someone by email address, while the app has sent as many invitation emails as it may today: the invitation is saved, but no email goes. ShoppingLoop is the app\'s name: never translate it. "them" is one person whose gender is unknown: avoid gendered forms.',
                message:
                  "ShoppingLoop can't send more invitation emails today. The invitation is saved, so let them know yourself.",
              })}
            />
          )}
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          // The header is child 0.
          stickyHeaderIndices={[0]}
          // The header pads the status bar unless a banner or the note is pinned above, taking it.
          refreshControl={
            <PullRefresh refreshing={refreshing} onRefresh={onRefresh} offset={error || capNote ? 0 : insets.top} />
          }
          // The invited cards' withdraw buttons come out from under the floating chat button.
          contentContainerStyle={{ paddingBottom: insets.bottom + (chatAvailable() ? CHAT_CLEARANCE : spacing.xl) }}
          keyboardShouldPersistTaps="handled">
          {header}

          {!list ? (
            <EmptyState
              title={t({ comment: 'Title when the list asked for is not there any more (deleted, or access removed).', message: 'List not found' })}
              hint={t({
                comment: 'Under the title when the list asked for is not there any more.',
                message: 'Go back and pick a list from the list screen.',
              })}
              ink={ground.ink}
            />
          ) : (
            <View style={styles.body}>
              <Text accessibilityRole="header" style={styles.heading}>
                <Trans comment="Heading over the members of a list on the Sharing screen.">People with access</Trans>
              </Text>

              {members === null ? (
                <ActivityIndicator
                  accessibilityLabel={t({ comment: "VoiceOver only: a spinner while a list's members load.", message: 'Loading who has access' })}
                  color={colors.primary}
                  style={styles.loading}
                />
              ) : (
                <View style={styles.members}>
                  {members.map((member) => (
                    <MemberCard key={member.userId} member={member} {...memberCard} />
                  ))}
                </View>
              )}

              {manageable && soleOwner ? (
                <Text style={[styles.hint, { color: hintColor }]}>
                  <Trans comment="Under the members, for a list's only owner: why they cannot leave or step down.">
                    A list must keep at least one owner.
                  </Trans>
                </Text>
              ) : null}
              {manageable ? null : (
                <Text style={[styles.hint, { color: hintColor }]}>
                  <Trans comment="Under the members, for someone who is not an owner of the list.">
                    Only an owner can change who has access.
                  </Trans>
                </Text>
              )}

              {/* Owners only, and only while somebody is invited. Withdrawing opens the same confirm
                  as removing, in place of the button. */}
              {manageable && invitations.length > 0 ? (
                <>
                  <Text accessibilityRole="header" style={[styles.heading, styles.invitedHeading]}>
                    <Trans comment="Heading (adjective, plural) over the people invited to a list who have not answered yet.">
                      Invited
                    </Trans>
                  </Text>
                  <View style={styles.members}>
                    {invitations.map((invitation) =>
                      invitation.kind === 'address' ? (
                        <AddressInvitationCard key={invitation.invitationId} invitation={invitation} {...addressCard} />
                      ) : (
                        <InvitationCard key={invitation.invitationId} invitation={invitation} {...invitationCard} />
                      )
                    )}
                  </View>
                </>
              ) : null}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/*
        Keeps the status bar on clean sky. iOS draws a light blur over the top of this screen's
        scroll view, stars and all, as it does over List detail's list and never over Lists' — the
        same unexplained blur, and the same cure: sky drawn above the scroll view, not inside it.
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
