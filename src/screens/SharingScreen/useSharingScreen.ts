import { useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useState } from 'react';

import { usePullToRefresh } from '../../components/usePullToRefresh';
import type { InviteTarget } from '../../components/UserAutocomplete/types';
import type { Result } from '../../lib/listsApi/types';
import { fetchInvitations, fetchMembers, inviteByEmail, inviteToList } from '../../lib/membersApi';
import type { Member, PendingInvitation } from '../../lib/membersApi/types';
import type { SharingScreenProps } from '../../navigation/types';
import { useLists } from '../../state/ListsContext/useLists';
import { canManageList } from '../../state/roles';
import { useSession } from '../../state/SessionContext/useSession';
import type { Role } from '../../state/types';

export function useSharingScreen({ navigation, route }: SharingScreenProps) {
  const { t } = useLingui();
  const { listId } = route.params;
  const { lists, userId, refresh, lastNudge } = useLists();
  // The pull's (task 48 step 2): what coming back to the app does, beside the roster.
  const { reloadAll } = useLists();
  const { signOut } = useSession();
  const list = lists.find((candidate) => candidate.id === listId);

  const [members, setMembers] = useState<Member[] | null>(null);
  // An owner's view only: the database answers anyone else with an empty list.
  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);
  // A refused change, cleared by the next one only; and a failed read, cleared by the next read
  // that lands — so a pull that works takes its own failure away, never a refusal.
  const [actionError, setActionError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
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
      setLoadError(invited.invitations ? null : invited.error);
      return roster.members;
    }

    setLoadError(roster.error);
    return null;
  }, [listId]);

  useEffect(() => {
    void load();
  }, [load]);

  // A realtime nudge for this list — someone joined, left, changed role, or was invited, or an
  // invitation was answered or withdrawn — reaches the roster and the invitations this way rather
  // than through `ListsContext`'s own reducer state, which this screen deliberately isn't part of.
  // `listId === undefined` is a resubscribe or malformed payload, the same "not sure what changed,
  // re-check" case `refreshSoon` treats as `dirty = 'all'`. A nudge that names an item (task 48) is
  // skipped: a row changed, and nobody joined, left or was invited.
  useEffect(() => {
    if (!lastNudge || lastNudge.itemId !== undefined) return;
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
    setActionError(null);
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
      setActionError(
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

  function changeQuery(text: string) {
    setQuery(text);
    setSelected(null);
  }

  function selectTarget(target: InviteTarget) {
    setSelected(target);
    setQuery(target.kind === 'person' ? target.name : target.email);
  }

  // Pull to refresh (task 48 step 2): the roster and every list, read side by side. The roster's
  // failure is `load`'s own; the lists' takes the same banner, until the next read lands.
  async function pull() {
    const [, failure] = await Promise.all([load(), reloadAll()]);
    if (failure) setLoadError(failure);
  }

  const { refreshing, onRefresh } = usePullToRefresh(pull);

  const error = actionError ?? loadError;

  return {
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
  };
}
