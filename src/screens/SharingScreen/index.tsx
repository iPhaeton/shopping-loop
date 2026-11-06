import { t } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useState } from 'react';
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
import { RolePicker } from '../../components/RolePicker';
import { HEADER_GAP } from '../../components/ScreenHeader/constants';
import { SkyFill } from '../../components/SkyFill';
import { UserAutocomplete } from '../../components/UserAutocomplete';
import type { Result } from '../../lib/listsApi/types';
import { fetchInvitations, fetchMembers, inviteToList } from '../../lib/membersApi';
import type { Member, PendingInvitation, UserSuggestion } from '../../lib/membersApi/types';
import { chatAvailable } from '../../lib/supabaseTarget';
import type { SharingScreenProps } from '../../navigation/types';
import { bandAt, contrastRatio } from '../../state/bands';
import { useLists } from '../../state/ListsContext/useLists';
import { canManageList } from '../../state/roles';
import { useSession } from '../../state/SessionContext/useSession';
import { useTheme } from '../../state/ThemeContext/useTheme';
import type { Role } from '../../state/types';
import { spacing } from '../../theme';
import { InvitationCard } from './InvitationCard';
import { MemberCard } from './MemberCard';
import { useStyles } from './styles';

/** The invite role picker's options, as VoiceOver names them. */
function inviteAs(role: Role): string {
  switch (role) {
    case 'reader':
      return t({ comment: 'VoiceOver only: the Reader option of the role a new person is invited with.', message: 'Invite as reader' });
    case 'writer':
      return t({ comment: 'VoiceOver only: the Writer option of the role a new person is invited with.', message: 'Invite as writer' });
    case 'owner':
      return t({ comment: 'VoiceOver only: the Owner option of the role a new person is invited with.', message: 'Invite as owner' });
  }
}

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
 * **Laid out as List detail is:** a header pinned over the roster — Back, the title, an owner's
 * invite bar, and the `Hillside` whose hill the roster's land starts from — so inviting is always
 * in reach, however long the roster, and the cards slide up under the hill.
 */
export function SharingScreen({ navigation, route }: SharingScreenProps) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { listId } = route.params;
  const { lists, userId, refresh, lastNudge } = useLists();
  const { signOut } = useSession();
  const list = lists.find((candidate) => candidate.id === listId);

  const [members, setMembers] = useState<Member[] | null>(null);
  // An owner's view only: the database answers anyone else with an empty list.
  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<UserSuggestion | null>(null);
  const [inviteRole, setInviteRole] = useState<Role>('writer');
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [confirmingRemoveUserId, setConfirmingRemoveUserId] = useState<string | null>(null);
  const [confirmingWithdrawId, setConfirmingWithdrawId] = useState<string | null>(null);
  // How tall the header's sky is, so the status-bar strip draws the same slice of it.
  const [skyHeight, setSkyHeight] = useState(224);

  // The roster and the invitations, read together, since one change can move somebody from one to
  // the other. Resolves to the roster, which `run` checks for your own row.
  const load = useCallback(async () => {
    const [roster, invited] = await Promise.all([fetchMembers(listId), fetchInvitations(listId)]);
    if (invited.invitations) setInvitations(invited.invitations);

    if (roster.members) {
      setMembers(roster.members);
      if (!invited.invitations) setError(invited.error);
      return roster.members;
    }

    setError(roster.error);
    return null;
  }, [listId]);

  useEffect(() => {
    void load();
  }, [load]);

  // A realtime nudge for this list — someone joined, left, changed role, or was invited, or an
  // invitation was answered or withdrawn — reaches the roster and the invitations this way rather
  // than through `ListsContext`'s own reducer state, which this screen deliberately isn't part of.
  // `listId === undefined` is a resubscribe or malformed payload, the same "not sure what changed,
  // re-check" case `refreshSoon` treats as `dirty = 'all'`.
  useEffect(() => {
    if (!lastNudge) return;
    if (lastNudge.listId !== undefined && lastNudge.listId !== listId) return;
    void load();
  }, [lastNudge, listId, load]);

  const manageable = list ? canManageList(list.role) : false;
  const owners = members?.filter((member) => member.role === 'owner') ?? [];
  // Disabling your own demote and remove is a courtesy; the trigger is what actually decides, and
  // two clients can race, so its refusal is still rendered when it comes.
  const soleOwner = owners.length === 1 && owners[0].userId === userId;

  /**
   * Every membership write goes through here: disable the controls, send, then either say what went
   * wrong or re-read both the roster and the lists. Returns whether the write went through, which
   * `confirmingLeave` uses to collapse back to the plain "Leave list" button on a refusal — the same
   * shape `AccountScreen`'s `pressConfirmEverywhere` uses for its own confirm row.
   */
  async function run(call: () => Promise<Result>): Promise<boolean> {
    setPending(true);
    setError(null);

    const { error: failure, verdict, sessionRevoked } = await call();

    if (failure) {
      // This device's own session was revoked elsewhere — hand off to the sign-in screen rather than
      // showing a refusal the roster will just repeat on the next attempt. Pending is left as-is,
      // matching `SignInScreen.verifyCode`'s pattern for a path that's about to unmount.
      if (sessionRevoked) {
        void signOut('revoked');
        return false;
      }

      // `verdict` rather than the status: `P0002` — "that account no longer exists" — arrives as a
      // 500 and is classified by its SQLSTATE, so a vanished target does not read as an outage.
      setError(
        verdict === 'retryable'
          ? t({
              comment: 'Shown when a change to who has access failed for lack of a connection.',
              message: 'You need a connection to change who has access.',
            })
          : failure
      );
      setPending(false);
      return false;
    }

    const rows = await load();
    void refresh();
    setPending(false);

    // Removing or demoting yourself is legal for an owner while another owner remains, and so is
    // leaving as a reader/writer. If your own membership is gone, this list is no longer yours to
    // look at.
    if (rows && !rows.some((member) => member.userId === userId)) navigation.popToTop();
    return true;
  }

  const canInvite = selected !== null && !pending;
  // When `Invited …` is measured from. The ages move on at the next read, not by the minute.
  const now = Date.now();

  // A refusal — they are already a member, or already invited — is shown in the database's words,
  // through `run`.
  function invite() {
    if (!selected) return;
    void run(async () => {
      const result = await inviteToList(listId, selected.userId, inviteRole);
      if (!result.error) {
        setQuery('');
        setSelected(null);
      }
      return result;
    });
  }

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
        style={[styles.top, { paddingTop: (error ? 0 : insets.top) + HEADER_GAP }]}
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
              onChangeText={(text) => {
                setQuery(text);
                setSelected(null);
              }}
              onSelect={(user) => {
                setSelected(user);
                setQuery(user.name);
              }}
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
      {error ? (
        <View style={[styles.pinned, { paddingTop: insets.top }]}>
          <ErrorBanner message={error} />
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          // The header is child 0.
          stickyHeaderIndices={[0]}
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
                    {invitations.map((invitation) => (
                      <InvitationCard key={invitation.invitationId} invitation={invitation} {...invitationCard} />
                    ))}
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
