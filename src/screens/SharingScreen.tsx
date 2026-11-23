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

import { AddressStand, Avatar } from '../components/Avatar';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { Hillside } from '../components/Hillside';
import { ChevronIcon, CloseIcon, TrashIcon } from '../components/icons';
import { IconButton } from '../components/IconButton';
import { Notice } from '../components/Notice';
import { PillButton } from '../components/PillButton';
import { RolePicker } from '../components/RolePicker';
import { HEADER_GAP } from '../components/ScreenHeader';
import { SkyFill } from '../components/Sky';
import { UserAutocomplete, type InviteTarget } from '../components/UserAutocomplete';
import { ago } from '../lib/ago';
import type { Result } from '../lib/listsApi';
import {
  fetchInvitations,
  fetchMembers,
  inviteByEmail,
  inviteToList,
  leaveList,
  removeMember,
  setMemberRole,
  withdrawInvitation,
  type Member,
  type PendingInvitation,
} from '../lib/membersApi';
import type { SharingScreenProps } from '../navigation/types';
import { bandAt, contrastRatio } from '../state/bands';
import { useLists } from '../state/ListsContext';
import { canManageList } from '../state/roles';
import { useSession } from '../state/SessionContext';
import { themedStyles, useTheme } from '../state/ThemeContext';
import type { Role } from '../state/types';
import { fonts, radius, spacing } from '../theme';

/** How far the sky reaches above the header — past any pull-down bounce, as on List detail. */
const OVERSCROLL_SKY = 1000;

/**
 * How old an invitation by address is before *Invited* suggests looking the person up by name
 * (task 47, D9): an address nobody has signed up with yet may be one they never will, having signed
 * up with another. Measured from the screen's read, as `Invited …` is.
 */
const INVITE_HINT_AFTER_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A member's name, falling back to their email for an account that hasn't cleared the name gate
 * yet (pre-migration rows) — never the reverse. */
function displayNameFor(member: Member): string {
  return member.name ?? member.email;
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
  const [selected, setSelected] = useState<InviteTarget | null>(null);
  // The daily-cap note (task 47, D2): a flag, so its sentence is in the language of the render.
  const [capNote, setCapNote] = useState(false);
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

  const leaveListLabel = t({
    comment: 'Button: leaves the list, for a member who is not an owner. Fits about 12 characters in its confirm, half of a row.',
    message: 'Leave list',
  });
  const loseAccess = t({
    comment: 'The confirm before leaving a list, or removing yourself from it: what it costs.',
    message: "You'll lose access to this list until someone invites you again.",
  });

  /** A role as the badge on a member's or an invitation's row shows it: lowercase, capitalized by its style. */
  function roleBadge(role: Role): string {
    switch (role) {
      case 'reader':
        return t({ context: 'badge', comment: "A member's role, on a badge: can only see the list. Lowercase; the badge capitalizes the first letter.", message: 'reader' });
      case 'writer':
        return t({ context: 'badge', comment: "A member's role, on a badge: can add and change items. Lowercase; the badge capitalizes the first letter.", message: 'writer' });
      case 'owner':
        return t({ context: 'badge', comment: "A member's role, on a badge: can also share, rename and delete the list. Lowercase; the badge capitalizes the first letter.", message: 'owner' });
    }
  }

  /** Under an invitation's name or address: how long ago it was sent. */
  function invitedAge(age: string): string {
    return t({
      comment:
        'Under the name or the email address of someone invited to a list. {age} is how long ago, a whole phrase such as "5 min ago" or "just now". Avoid a participle that shows the gender of the person invited: their gender is unknown. Keep it to about 14 characters before the age: it sits beside a role badge.',
      message: `Invited ${age}`,
    });
  }

  /** The visible text of an invitation's withdraw confirm button, while it is sent and before. */
  function withdrawLabel(): string {
    return pending
      ? t({ comment: 'The Withdraw button while the withdrawal is being sent. Fits about 12 characters.', message: 'Withdrawing…' })
      : t({
          comment: 'Button (verb) in a confirm: withdraws the invitation. Fits about 12 characters, half of a row.',
          message: 'Withdraw',
        });
  }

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

  /** A member row's role picker options, as VoiceOver names them. */
  function setRoleOf(name: string, role: Role): string {
    switch (role) {
      case 'reader':
        return t({ comment: "VoiceOver only: the Reader option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to reader` });
      case 'writer':
        return t({ comment: "VoiceOver only: the Writer option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to writer` });
      case 'owner':
        return t({ comment: "VoiceOver only: the Owner option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to owner` });
    }
  }

  /**
   * Every membership write goes through here: disable the controls, send, then either say what went
   * wrong or re-read both the roster and the lists. Returns whether the write went through, which
   * `confirmingLeave` uses to collapse back to the plain "Leave list" button on a refusal — the same
   * shape `AccountScreen`'s `pressConfirmEverywhere` uses for its own confirm row.
   */
  async function run(call: () => Promise<Result>): Promise<boolean> {
    setPending(true);
    setError(null);
    setCapNote(false);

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

  // A refusal — they are already a member, or already invited, or the owner's daily cap on
  // addresses — is shown in the database's words, through `run`.
  function invite() {
    if (!selected) return;
    const target = selected;
    void run(async () => {
      if (target.kind === 'person') {
        const result = await inviteToList(listId, target.userId, inviteRole);
        if (!result.error) {
          setQuery('');
          setSelected(null);
        }
        return result;
      }

      const result = await inviteByEmail(listId, target.email, inviteRole);
      if (!result.error) {
        setQuery('');
        setSelected(null);
        setCapNote(result.dailyCapReached);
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

  /** Cancel and the one destructive step, under the sentence saying what that step costs. */
  const confirm = (
    sentence: string,
    label: string,
    visibleLabel: string,
    onConfirm: () => void,
    onCancel: () => void
  ) => (
    <View style={styles.confirm}>
      <Text style={styles.confirmText}>{sentence}</Text>
      <View style={styles.confirmActions}>
        <PillButton
          label={t({
            comment:
              'Button (verb): closes the confirm or editor without doing anything. Fits about 12 characters, half of a row of two buttons.',
            message: 'Cancel',
          })}
          size="md"
          disabled={pending}
          onPress={onCancel}
          style={styles.half}
        />
        {/* The label stays fixed while the visible text toggles during the request, same
            convention as AccountScreen's "Sign out of all devices" confirm. */}
        <PillButton
          label={label}
          visibleLabel={visibleLabel}
          variant="danger"
          size="md"
          disabled={pending}
          onPress={onConfirm}
          style={styles.half}
        />
      </View>
    </View>
  );

  /** An invitation by name: as task 28 drew it. */
  function personInvitation(invitation: Extract<PendingInvitation, { kind: 'person' }>) {
    const confirmingWithdraw = confirmingWithdrawId === invitation.invitationId;
    const name = invitation.name;
    const age = ago(invitation.createdAt, now);

    return (
      <Card key={invitation.invitationId} style={styles.member}>
        <View style={styles.memberRow}>
          <Avatar id={invitation.userId} name={invitation.name} />
          <View style={styles.invitedText}>
            <Text style={styles.invitedName} numberOfLines={1}>
              {invitation.name}
            </Text>
            <Text style={styles.invitedAge}>{invitedAge(age)}</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{roleBadge(invitation.role)}</Text>
          </View>
          {confirmingWithdraw ? null : (
            <IconButton
              label={t({
                comment:
                  "VoiceOver only: the × button on an invitation, which withdraws it. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense. Phrase it so the name needs no ending, e.g. \"Withdraw the invitation for {name}\".",
                message: `Withdraw ${name}'s invitation`,
              })}
              fill={colors.controlFill}
              disabled={pending}
              onPress={() => setConfirmingWithdrawId(invitation.invitationId)}>
              <CloseIcon color={colors.text} size={16} />
            </IconButton>
          )}
        </View>

        {confirmingWithdraw
          ? confirm(
              t({
                comment:
                  "The confirm before withdrawing an invitation. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense. Phrase it so the name needs no ending.",
                message: `${name}'s invitation will be withdrawn.`,
              }),
              t({
                comment:
                  "VoiceOver only: the button that confirms withdrawing an invitation. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense. Phrase it so the name needs no ending.",
                message: `Confirm withdraw ${name}'s invitation`,
              }),
              withdrawLabel(),
              () => {
                // Cleared either way, as a removal's confirm is.
                void run(() => withdrawInvitation(invitation.invitationId)).then(() => {
                  setConfirmingWithdrawId(null);
                });
              },
              () => setConfirmingWithdrawId(null)
            )
          : null}
      </Card>
    );
  }

  /**
   * An invitation by email address (task 47), full width: the envelope for an avatar, centred on the
   * address — wrapped, never cut — over a line holding `Invited …`, the badge and `×`, so the badge
   * and `×` keep their place whatever the address's length. Under it, once it is old enough, D9's
   * hint that the person may have signed up with another address.
   */
  function addressInvitation(invitation: Extract<PendingInvitation, { kind: 'address' }>) {
    const confirmingWithdraw = confirmingWithdrawId === invitation.invitationId;
    const email = invitation.email;
    const age = ago(invitation.createdAt, now);
    const hinted = now - Date.parse(invitation.createdAt) >= INVITE_HINT_AFTER_DAYS * DAY_MS;

    const card = (
      <Card style={styles.member}>
        <View style={styles.memberRow}>
          <AddressStand email={email} />
          <View style={styles.invitedText}>
            <Text style={styles.invitedName}>{email}</Text>
            <View style={styles.invitedLine}>
              <Text style={[styles.invitedAge, styles.invitedAgeFill]}>{invitedAge(age)}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{roleBadge(invitation.role)}</Text>
              </View>
              {confirmingWithdraw ? null : (
                <IconButton
                  label={t({
                    comment:
                      'VoiceOver only: the × button on an invitation sent to an email address, which withdraws it. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
                    message: `Withdraw the invitation to ${email}`,
                  })}
                  fill={colors.controlFill}
                  disabled={pending}
                  onPress={() => setConfirmingWithdrawId(invitation.invitationId)}>
                  <CloseIcon color={colors.text} size={16} />
                </IconButton>
              )}
            </View>
          </View>
        </View>

        {confirmingWithdraw
          ? confirm(
              t({
                comment:
                  'The confirm before withdrawing an invitation sent to an email address. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
                message: `The invitation to ${email} will be withdrawn.`,
              }),
              t({
                comment:
                  'VoiceOver only: the button that confirms withdrawing an invitation sent to an email address. {email} is the address exactly as typed, lowercased: never translate, inflect or change it.',
                message: `Confirm withdraw the invitation to ${email}`,
              }),
              withdrawLabel(),
              () => {
                // Cleared either way, as a removal's confirm is.
                void run(() => withdrawInvitation(invitation.invitationId)).then(() => {
                  setConfirmingWithdrawId(null);
                });
              },
              () => setConfirmingWithdrawId(null)
            )
          : null}
      </Card>
    );

    if (!hinted) return <View key={invitation.invitationId}>{card}</View>;
    return (
      <View key={invitation.invitationId} style={styles.hinted}>
        {card}
        <Text style={[styles.invitedHint, { color: hintColor }]}>
          {t({
            comment:
              'Under an invitation sent to an email address that nobody has answered for 3 days or more on the Sharing screen: the person may have signed up with a different address, and can then be found by their name in the invite field. "they" is one person whose gender is unknown: avoid gendered forms.',
            message: 'Not joined yet? If they signed up with another address, find them by name.',
          })}
        </Text>
      </View>
    );
  }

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
              onChangeText={(text) => {
                setQuery(text);
                setSelected(null);
              }}
              onSelect={(target) => {
                setSelected(target);
                setQuery(target.kind === 'person' ? target.name : target.email);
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
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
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
                  {members.map((member) => {
                    const you = member.userId === userId;
                    const locked = pending || (you && soleOwner);
                    const name = displayNameFor(member);
                    const confirmingRemove = confirmingRemoveUserId === member.userId;

                    return (
                      <Card key={member.userId} style={styles.member}>
                        <View style={styles.memberRow}>
                          <Avatar id={member.userId} name={name} />
                          <Text style={styles.name} numberOfLines={1}>
                            {you
                              ? t({
                                  comment:
                                    "The person's own row among a list's members. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                                  message: `${name} (you)`,
                                })
                              : name}
                          </Text>

                          {manageable ? (
                            confirmingRemove ? null : (
                              <IconButton
                                label={t({
                                  comment: "VoiceOver only: the bin button on a member's row, which removes them from the list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                                  message: `Remove ${name}`,
                                })}
                                fill={colors.controlFill}
                                disabled={locked}
                                onPress={() => setConfirmingRemoveUserId(member.userId)}>
                                <TrashIcon color={colors.text} />
                              </IconButton>
                            )
                          ) : you ? (
                            confirmingLeave ? null : (
                              <PillButton
                                label={leaveListLabel}
                                tone="danger"
                                disabled={pending}
                                onPress={() => setConfirmingLeave(true)}
                              />
                            )
                          ) : (
                            <View style={styles.badge}>
                              <Text style={styles.badgeText}>{roleBadge(member.role)}</Text>
                            </View>
                          )}
                        </View>

                        {manageable ? (
                          confirmingRemove ? (
                            confirm(
                              you
                                ? loseAccess
                                : t({
                                    comment: "The confirm before removing someone from a list: what it costs them. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                                    message: `${name} will lose access to this list until someone invites them again.`,
                                  }),
                              t({
                                comment: "VoiceOver only: the button that confirms removing someone from a list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.",
                                message: `Confirm remove ${name}`,
                              }),
                              pending
                                ? t({ comment: 'The Remove button while the removal is being sent. Fits about 12 characters.', message: 'Removing…' })
                                : t({
                                    comment: 'Button (verb) in a confirm: removes the member from the list. Fits about 12 characters, half of a row.',
                                    message: 'Remove',
                                  }),
                              () => {
                                // Cleared either way, not just on refusal: on success this member's row
                                // is simply gone next render, but the id would otherwise sit in state
                                // and wrongly re-open the confirm view if the same account is re-invited
                                // later and lands back on the same userId.
                                void run(() => removeMember(listId, member.userId)).then(() => {
                                  setConfirmingRemoveUserId(null);
                                });
                              },
                              () => setConfirmingRemoveUserId(null)
                            )
                          ) : (
                            <View style={styles.memberPicker}>
                              <RolePicker
                                value={member.role}
                                labelFor={(role) => setRoleOf(name, role)}
                                disabled={locked}
                                size="compact"
                                onChange={(role) => void run(() => setMemberRole(listId, member.userId, role))}
                              />
                            </View>
                          )
                        ) : you && confirmingLeave ? (
                          confirm(
                            loseAccess,
                            t({ comment: 'VoiceOver only: the button that confirms leaving a list.', message: 'Confirm leave list' }),
                            pending
                              ? t({ comment: 'The Leave list button while leaving is being sent. Fits about 12 characters.', message: 'Leaving…' })
                              : leaveListLabel,
                            () => {
                              void run(() => leaveList(listId)).then((ok) => {
                                if (!ok) setConfirmingLeave(false);
                              });
                            },
                            () => setConfirmingLeave(false)
                          )
                        ) : null}
                      </Card>
                    );
                  })}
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
                      invitation.kind === 'address'
                        ? addressInvitation(invitation)
                        : personInvitation(invitation)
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
    </View>
  );
}

// Measured off the Sharing mockups: the header as List detail's; cards at x 20–370, 10pt apart,
// their content 15pt in; a 36pt avatar, the name 13pt after it, the remove button at the card's
// right edge; the role picker 10pt below.
const useStyles = themedStyles((colors) => ({
  screen: {
    flex: 1,
  },
  keyboard: {
    flex: 1,
  },
  pinned: {
    paddingBottom: spacing.sm,
    backgroundColor: colors.skyTop,
  },
  // `SkyFill` ends on `skyHorizon` and `Hillside` starts on it, so a gap between them vanishes.
  header: {
    backgroundColor: colors.skyHorizon,
  },
  overscrollSky: {
    position: 'absolute',
    top: -OVERSCROLL_SKY,
    left: 0,
    right: 0,
    height: OVERSCROLL_SKY,
    backgroundColor: colors.skyTop,
  },
  top: {
    zIndex: 1,
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  headerRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  title: {
    marginTop: 10,
    paddingHorizontal: 20,
    fontFamily: fonts.serif,
    fontSize: 40,
    lineHeight: 52,
    color: colors.text,
  },
  statusBarSky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  // With the title's 10 above it, the bar sits where List detail's Add bar does.
  slot: {
    marginTop: 14,
  },
  // Level with List detail's Show deleted track, and clear of the birds to the sun's left.
  invitePicker: {
    marginLeft: 20,
    marginTop: 1,
    width: 204,
  },
  body: {
    paddingHorizontal: 20,
  },
  heading: {
    marginTop: 11,
    fontFamily: fonts.serif,
    fontSize: 24,
    lineHeight: 32,
    color: colors.text,
  },
  loading: {
    marginTop: spacing.xl,
  },
  members: {
    marginTop: 10,
    gap: 10,
  },
  member: {
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  name: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  badge: {
    height: 28,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline,
    justifyContent: 'center',
  },
  // The node still reads `owner`; only the eye sees `Owner`.
  badgeText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
    textTransform: 'capitalize',
  },
  memberPicker: {
    marginTop: 10,
  },
  // The Invited section, 24 under the hint or the last card, as the step-2 mockup draws it.
  invitedHeading: {
    marginTop: 24,
  },
  invitedText: {
    flex: 1,
  },
  // No `flex`, unlike `name`: in this column a basis of 0 would be a height of 0.
  invitedName: {
    fontFamily: fonts.sans,
    fontSize: 17,
    color: colors.text,
  },
  invitedAge: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  // Task 47's address row: under the address, `Invited …` takes what the badge and × leave.
  invitedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  invitedAgeFill: {
    flex: 1,
  },
  // D9's hint, 6 under its card and, with the list's gap, 14 above the next, so it reads as the row's.
  hinted: {
    marginBottom: 4,
  },
  invitedHint: {
    marginTop: 6,
    paddingHorizontal: spacing.xs,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
  },
  // Its colour is the screen's: `hintColor`, picked against the land.
  hint: {
    marginTop: 10,
    paddingHorizontal: spacing.xs,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    lineHeight: 22,
  },
  confirm: {
    marginTop: 10,
  },
  confirmText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 11,
    marginTop: 10,
  },
  half: {
    flex: 1,
  },
}));
