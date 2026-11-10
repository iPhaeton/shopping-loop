/**
 * Step 6's six kinds always wait. Step 7b's eight wait only when a mark says so (`cards/index.ts`).
 */
export type CardKind =
  | 'invite'
  | 'set_role'
  | 'remove_member'
  | 'leave_list'
  | 'withdraw_invitation'
  | 'block'
  | 'delete_items'
  | 'delete_list'
  | 'accept'
  | 'unblock'
  | 'add_items'
  | 'rename_item'
  | 'rename_list'
  | 'create_list';
export type Named = { id: string; name: string };

/**
 * What the app draws: the call's id, what it does, and its targets by the database's names. `items`
 * (step 7b) are the items a call touches, by their current titles; `texts` the text it will write,
 * after the swap, so what the user sees is what lands.
 */
export type Card = {
  id: string;
  kind: CardKind;
  list: Named | null;
  person: Named | null;
  role: 'reader' | 'writer' | 'owner' | null;
  items: Named[] | null;
  texts: string[] | null;
};

/**
 * A waiting tool's answer for one call: its card, or the read tool that would put a missing name in
 * the map. `null` from a tool's `card` means this call does not wait (`answer_invitation`'s decline,
 * or a step 7b call with nothing marked).
 */
export type Waiting = { card: Omit<Card, 'id'> } | { lookUp: string };

/** What `resolve` learned about a call's marks, for its card: whether its text held a marked handle. */
export type Marks = { text: boolean };
