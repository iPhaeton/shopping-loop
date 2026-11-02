/**
 * Confirmation cards (task 36 step 6, D6): six calls wait for the user's tap instead of running —
 * the four the UI confirms first (remove a member, leave a list, withdraw an invitation, block), and
 * invite and role change, which reach another person picked by a fuzzy name search. Everything else
 * runs at once.
 *
 * **A card names its targets from `seen`, never from the model.** The model passes ids; the names on
 * the card are the ones the database gave the read tools earlier in the conversation, and the open
 * list's from the app's context (the owner's call, 2026-11-02). A card is the user's check on the
 * model, so it must not repeat the model's claim. An id not in `seen` — never read, or lifted from
 * text someone planted — gets `look_up_first` and no card. Names in `seen` can be stale (renamed
 * since); the database still decides.
 */

/** id → name, as the database gave them, plus each pending invitation's who and where. */
export type Seen = {
  lists?: Record<string, string>;
  people?: Record<string, string>;
  invitations?: Record<string, { userId: string; listId: string }>;
};

export const SEEN_KINDS = ['lists', 'people', 'invitations'] as const;

/** Entries `seen` keeps in all. An id dropped needs a fresh lookup. */
export const MAX_SEEN = 2000;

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
 * A waiting tool's answer for one call: its card, or the read tool that would put its missing ids in
 * `seen`. `null` from a tool's `card` means this call does not wait (`answer_invitation` other than
 * `block`).
 */
export type Waiting = { card: Omit<Card, 'id'> } | { lookUp: string };

export function lookUpFirst(tool: string) {
  return { status: 'refused', code: 'look_up_first', message: `look it up first with ${tool}` } as const;
}

export function listIn(seen: Seen, id: string): Named | null {
  const name = seen.lists?.[id];
  return name === undefined ? null : { id, name };
}

export function personIn(seen: Seen, id: string): Named | null {
  const name = seen.people?.[id];
  return name === undefined ? null : { id, name };
}

export function sizeOf(seen: Seen): number {
  return SEEN_KINDS.reduce((total, kind) => total + Object.keys(seen[kind] ?? {}).length, 0);
}

/**
 * `seen` with `more` added. An id seen again moves to the end of its map, the newest. Past
 * `MAX_SEEN` in all, the oldest entries go — the first of whichever map is largest, one at a time:
 * the three maps keep no shared order, and the largest holds the most old entries. Object keys keep
 * their insertion order through JSON, since an id is never an integer-like string.
 */
export function remember(seen: Seen, more: Seen | undefined): Seen {
  if (!more) return seen;
  const next: Record<(typeof SEEN_KINDS)[number], Record<string, unknown>> = {
    lists: { ...seen.lists },
    people: { ...seen.people },
    invitations: { ...seen.invitations },
  };
  for (const kind of SEEN_KINDS) {
    for (const [id, value] of Object.entries(more[kind] ?? {})) {
      delete next[kind][id];
      next[kind][id] = value;
    }
  }

  let total = SEEN_KINDS.reduce((sum, kind) => sum + Object.keys(next[kind]).length, 0);
  while (total > MAX_SEEN) {
    const largest = SEEN_KINDS.reduce((a, b) => (Object.keys(next[b]).length > Object.keys(next[a]).length ? b : a));
    delete next[largest][Object.keys(next[largest])[0]];
    total -= 1;
  }

  const kept: Seen = {};
  for (const kind of SEEN_KINDS) {
    if (Object.keys(next[kind]).length > 0) (kept as Record<string, unknown>)[kind] = next[kind];
  }
  return kept;
}
