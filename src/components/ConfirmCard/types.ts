import type { CardOutcomeData } from '../CardOutcome/types';

export type Named = { id: string; name: string };

/** An item on a card, with the list it is on (task 36 step 7c). */
export type ListedItem = Named & { list: Named };

/** The call a card stands for: `chatApi`'s `ChatCard`, which this presentational component takes as props. */
export type ConfirmCardData = {
  kind:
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
    | 'tick_items'
    | 'untick_items'
    | 'restore_items'
    | 'restore_list'
    | 'decline';
  list: Named | null;
  person: Named | null;
  role: 'reader' | 'writer' | 'owner' | null;
  /** Step 7c: the items a call touches, each with its list. */
  items: ListedItem[] | null;
  /**
   * Step 7c: what the call will write; a rename pairs `items[i]` with `texts[i]`, and so does a note
   * card (task 49 step 4), `''` being a note removed.
   */
  texts: string[] | null;
};

/**
 * One row of a card's box: a title or a text as a bullet, or (`from` set) a rename, its current title
 * then the new one, or (`note`, task 49 step 4) an item's title, `from`, then the note it will have,
 * `text`, which is `''` for a note removed.
 */
export type BoxRowData = { key: string; text: string; from: string | null; note: boolean };

/** A card's box: one group with no heading, or (items from several lists) one per list, headed by its name. */
export type BoxGroup = { key: string; heading: string | null; rows: BoxRowData[] };

export type Props = {
  card: ConfirmCardData;
  decision: 'confirm' | 'cancel' | undefined;
  outcome: CardOutcomeData | undefined;
  /** A turn runs: no card can be answered until it ends. */
  busy: boolean;
  onDecide: (decision: 'confirm' | 'cancel') => void;
};
