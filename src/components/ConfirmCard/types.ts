export type Named = { id: string; name: string };

/** The call a card stands for: `chatApi`'s `ChatCard`, which this presentational component takes as props. */
export type ConfirmCardData = {
  kind: 'invite' | 'set_role' | 'remove_member' | 'leave_list' | 'withdraw_invitation' | 'block';
  list: Named | null;
  person: Named | null;
  role: 'reader' | 'writer' | 'owner' | null;
};

/**
 * What the call did: `applied`, `cancelled`, or anything else as not done, with `reason` already in
 * the user's language where the screen knows the database's words (`serverMessage`).
 */
export type ConfirmCardOutcome = { status: string; reason: string | null };

export type Props = {
  card: ConfirmCardData;
  decision: 'confirm' | 'cancel' | undefined;
  outcome: ConfirmCardOutcome | undefined;
  /** A turn runs: no card can be answered until it ends. */
  busy: boolean;
  onDecide: (decision: 'confirm' | 'cancel') => void;
};
