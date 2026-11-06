import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { CHAT_CLEARANCE } from '../../components/ChatButton/constants';
import { useScrollReveal } from '../../components/useScrollReveal';
import { chatAvailable } from '../../lib/supabaseTarget';
import { useSession } from '../../state/SessionContext/useSession';

export function useAccountScreen() {
  const { t } = useLingui();
  const { state, signOut, signOutEverywhere, deleteAccount, setName } = useSession();
  const scroll = useScrollReveal();

  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pendingEverywhere, setPendingEverywhere] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  // In the delete card, not the page-level `error` the sign-outs share: a banner at the top would push
  // the card down and out of view (task 25 step 1).
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Where the cards start in the scroll content, and whether the delete card's next layout is the
  // confirm opening — the one moment it is scrolled into view.
  const cardsTop = useRef(0);
  const revealDelete = useRef(false);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [namePending, setNamePending] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  // The assistant's consent sheet, over the whole screen (task 36): opened by turning its switch on.
  const [consentOpen, setConsentOpen] = useState(false);

  const canSaveName = nameDraft.trim().length >= 3 && !namePending;

  function startEditingName() {
    if (state.status !== 'signedIn') return;
    setNameDraft(state.name ?? '');
    setNameError(null);
    setEditingName(true);
  }

  function cancelEditingName() {
    setEditingName(false);
    setNameError(null);
  }

  async function saveName() {
    setNamePending(true);
    setNameError(null);

    const { error: failure, verdict, sessionRevoked } = await setName(nameDraft);

    if (failure) {
      if (sessionRevoked) {
        void signOut('revoked');
        return;
      }
      setNameError(
        verdict === 'retryable'
          ? t({ comment: 'Shown when saving a new name failed for lack of a connection.', message: 'You need a connection to change your name.' })
          : failure
      );
      setNamePending(false);
      return;
    }

    setNamePending(false);
    setEditingName(false);
  }

  async function pressSignOut() {
    setPending(true);
    setError(null);

    const { error: failure } = await signOut();

    // On success the navigator swaps stacks and this screen unmounts. On failure the session is
    // still live, so re-enable and let the user try again.
    if (failure) {
      setError(failure);
      setPending(false);
    }
  }

  function openConfirmEverywhere() {
    setConfirmingDelete(false);
    setConfirming(true);
  }

  function openConfirmDelete() {
    setConfirming(false);
    setConfirmingDelete(true);
    revealDelete.current = true;
  }

  // The warning runs to five lines, so on a small phone the open card ends below the fold.
  function onDeleteCardLayout({ nativeEvent: { layout } }: LayoutChangeEvent) {
    if (!revealDelete.current) return;
    revealDelete.current = false;
    // Past the floating chat button too, which would otherwise sit on `Yes, delete my account`.
    scroll.reveal(cardsTop.current + layout.y + layout.height + (chatAvailable() ? CHAT_CLEARANCE : 0));
  }

  async function pressConfirmDelete() {
    setPendingDelete(true);
    setDeleteError(null);

    const { error: failure, verdict, sessionRevoked } = await deleteAccount();

    // On success the navigator swaps stacks and this screen unmounts, as on sign-out.
    if (!failure) return;

    if (sessionRevoked) {
      void signOut('revoked');
      return;
    }

    setDeleteError(
      verdict === 'retryable'
        ? t({ comment: 'Shown when deleting the account failed for lack of a connection.', message: 'You need a connection to delete your account.' })
        : failure
    );
    setPendingDelete(false);
    setConfirmingDelete(false);
  }

  async function pressConfirmEverywhere() {
    setPendingEverywhere(true);
    setError(null);

    const { error: failure } = await signOutEverywhere();

    if (failure) {
      setError(failure);
      setPendingEverywhere(false);
      setConfirming(false);
    }
  }

  return {
    state,
    scroll,
    pending,
    confirming,
    setConfirming,
    pendingEverywhere,
    error,
    confirmingDelete,
    setConfirmingDelete,
    pendingDelete,
    deleteError,
    cardsTop,
    editingName,
    nameDraft,
    setNameDraft,
    namePending,
    nameError,
    consentOpen,
    setConsentOpen,
    canSaveName,
    startEditingName,
    cancelEditingName,
    saveName,
    pressSignOut,
    openConfirmEverywhere,
    openConfirmDelete,
    onDeleteCardLayout,
    pressConfirmDelete,
    pressConfirmEverywhere,
  };
}
