/** A UUID as the database returns it: lowercase, hyphenated. Anything else is refused. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The sentence every search `query` description carries (2026-11-13, the owner). `swapText` has always
 * turned a handle in a `query` into its text, but nothing told the model so: asked for people with a
 * name like the user's, Haiku held the user's handle from `get_account` and asked the user to type the
 * name instead, or searched with it and then called the search meaningless (`people-like-mine-en`, 3
 * of 3 runs, prompt `20df3ca0e7df6d37`). The system prompt's Handles rule says the same.
 */
export const QUERY_HOLDS_HANDLES =
  "It may hold handles, each searched for as its text, such as ⟦P3⟧ for that person's name or ⟦A3⟧ for an answer's text.";
