import type { Card, CardKind, Waiting } from './types.ts';

/**
 * Confirmation cards (task 36 step 6, D6): six calls wait for the user's tap instead of running —
 * the four the UI confirms first (remove a member, leave a list, withdraw an invitation, block), and
 * invite and role change, which reach another person picked by a fuzzy name search.
 *
 * **Every other call that changes the user's data waits when a mark says so** (task 56 step 2, the
 * owner, 2026-12-11; step 7b's design points 4 and 8 made eight of them wait). A mark flags a row the
 * quarantined model was shown, one a search found by part of its name, or anything a call made from a
 * marked handle. A call waits when any handle in its input is marked, an id or one in a text, whoever
 * can read the list written to; answering an invitation also when its list or its sender is. Planted
 * text decides what the quarantined model picks, and what it leaves out, and can hold the word a search
 * looks for, so acting on either waits for the user. A call has one card: one marked item makes the whole
 * call wait, and the card lists every item in it.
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
