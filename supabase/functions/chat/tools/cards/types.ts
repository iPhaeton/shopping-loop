/**
 * Step 6's six kinds always wait. Step 7b's eight wait only when a mark says so (`cards/index.ts`), and
 * so does task 49 step 4's `set_note`. Step 7c's choose card always waits, for a pick rather than a yes.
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
  | 'create_list'
  | 'set_note'
  | 'choose';
export type Named = { id: string; name: string };

/** An item on a card, with the list it is on (step 7c), so the app can show which list each item is on. */
export type ListedItem = Named & { list: Named };

/**
 * What the app draws: the call's id, what it does, and its targets by the database's names. `items`
 * (step 7b) are the items a call touches, by their current titles, each with its list since step 7c;
 * `texts` the text it will write, after the swap, so what the user sees is what lands; on a `set_note`
 * card (task 49 step 4) `''` is a note removed, since a blank note is never written. A choose card
 * (step 7c, design point 11) carries `question`, its handles swapped as in a reply, and the `rows` it
 * offers, each a real id and a name; every other field null, as these two are on every other kind.
 */
export type Card = {
  id: string;
  kind: CardKind;
  list: Named | null;
  person: Named | null;
  role: 'reader' | 'writer' | 'owner' | null;
  items: ListedItem[] | null;
  texts: string[] | null;
  question: string | null;
  rows: Named[] | null;
};

/**
 * A waiting tool's answer for one call: its card, or the read tool that would put a missing name in
 * the map. `null` from a tool's `card` means this call does not wait (`answer_invitation`'s decline,
 * or a step 7b call with nothing marked).
 */
export type Waiting = { card: Omit<Card, 'id'> } | { lookUp: string };

/** What `resolve` learned about a call's marks, for its card: whether its text held a marked handle. */
export type Marks = { text: boolean };
