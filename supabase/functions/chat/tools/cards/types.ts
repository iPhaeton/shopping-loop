export type CardKind = 'invite' | 'set_role' | 'remove_member' | 'leave_list' | 'withdraw_invitation' | 'block';
export type Named = { id: string; name: string };

/** What the app draws: the call's id, what it does, and its targets by the database's names. */
export type Card = {
  id: string;
  kind: CardKind;
  list: Named | null;
  person: Named | null;
  role: 'reader' | 'writer' | 'owner' | null;
};

/**
 * A waiting tool's answer for one call: its card, or the read tool that would put a missing name in
 * the map. `null` from a tool's `card` means this call does not wait (`answer_invitation` other than
 * `block`).
 */
export type Waiting = { card: Omit<Card, 'id'> } | { lookUp: string };
