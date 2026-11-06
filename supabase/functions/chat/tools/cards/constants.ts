export const SEEN_KINDS = ['lists', 'people', 'invitations'] as const;

/** Entries `seen` keeps in all. An id dropped needs a fresh lookup. */
export const MAX_SEEN = 2000;
