/**
 * Confirmation cards (task 36 step 6, D6): six calls wait for the user's tap instead of running —
 * the four the UI confirms first (remove a member, leave a list, withdraw an invitation, block), and
 * invite and role change, which reach another person picked by a fuzzy name search. Everything else
 * runs at once.
 *
 * **A card names its targets from the handles map, never from the model** (step 7a, design point 6).
 * The model passes handles; the names on the card are the ones the database gave the read tools
 * earlier in the conversation, and the open list's from the app's context (the owner's call,
 * 2026-11-02). A card is the user's check on the model, so it must not repeat the model's claim. A
 * handle the map doesn't hold — never read, dropped, or lifted from text someone planted — is refused
 * with `look_up_first` before any card. Names in the map can be stale (renamed since); the database
 * still decides.
 */

/** A call naming a handle the chat no longer knows, or never read: the read that gives it again. */
export function lookUpFirst(tool: string) {
  return { status: 'refused', code: 'look_up_first', message: `read it again with ${tool}` } as const;
}
