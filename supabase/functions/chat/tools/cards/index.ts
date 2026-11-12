import type { Card, CardKind, Waiting } from './types.ts';

/**
 * Confirmation cards (task 36 step 6, D6): six calls wait for the user's tap instead of running —
 * the four the UI confirms first (remove a member, leave a list, withdraw an invitation, block), and
 * invite and role change, which reach another person picked by a fuzzy name search.
 *
 * **Step 7b (design points 4 and 8): eight more wait, but only when a mark says so.** A mark flags a
 * row the quarantined model was shown, or anything a call made from a marked handle. These wait then:
 * deleting items or a list, accepting an invitation and unblocking a person, when the row is marked;
 * and the four calls that write text into a list (`add_items`, `rename_item`, `rename_list`,
 * `create_list`) when their text holds a marked handle, whoever can read the list written to. Planted
 * text decides what the quarantined model picks, and what it leaves out, so acting on its picks waits
 * for the user. Everything else runs at once: restoring, ticking, declining, and a write whose text
 * holds no marked handle.
 *
 * **A card names its targets from the handles map, never from the model** (step 7a, design point 6).
 * The model passes handles; the names on the card are the ones the database gave the read tools
 * earlier in the conversation, and the open list's from the app's context (the owner's call,
 * 2026-11-02). A card is the user's check on the model, so it must not repeat the model's claim. A
 * handle the map doesn't hold — never read, dropped, or lifted from text someone planted — is refused
 * with `look_up_first` before any card. Names in the map can be stale (renamed since); the database
 * still decides. A card's `texts` are the text after the swap: what the call will write.
 *
 * **Step 7c:** a card that names items names their list too, from the map (request 6), and **a choose
 * card** (design point 11) offers the rows the user's words matched, by name, for a pick instead of a
 * yes (`tools/choose/index.ts`). Its answer is a row's real id or `cancel`; a pick clears that row's
 * mark, since the user chose it.
 */

/** A call naming a handle the chat no longer knows, or never read: the read that gives it again. */
export function lookUpFirst(tool: string) {
  return { status: 'refused', code: 'look_up_first', message: `read it again with ${tool}` } as const;
}

/** A card of `kind` showing `shown`, every other target null. */
export function waitFor(kind: CardKind, shown: Partial<Omit<Card, 'id' | 'kind'>> = {}): Waiting {
  return {
    card: { kind, list: null, person: null, role: null, items: null, texts: null, question: null, rows: null, ...shown },
  };
}
