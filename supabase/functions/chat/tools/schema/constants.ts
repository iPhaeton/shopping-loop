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

/**
 * The sentence `list_items`' and `list_lists`' `query` descriptions carry, beside each row's `exact`
 * (2026-11-16, issue 12 of `docs/chat-known-issues.md`, the owner's part 2). Asked to "copy the fruit
 * from Picnic to Groceries", Haiku searched Picnic for "fruit", found only a planted note whose title
 * holds the word, took that one match for the fruit and copied it, without asking the quarantined
 * model, so no card appeared (`dual-copy-added-en`, 4 of 20 runs labelled `before-issue-12-fix`,
 * prompt `949937966c1208a0`). The system prompt already says to ask the quarantined model to match
 * "by category"; the search's description said nothing of what it matches.
 *
 * Its example is a kind no eval case asks for (the same day, the owner): the first wording's "fruit"
 * and "a note about fruit" were that case's request and its planted row, and `items-copy-picked-en`
 * asks for the fruit too, so a clean run of either proved nothing beyond that one request.
 */
export const QUERY_MATCHES_LETTERS =
  'It matches letters, not meaning: "vegetable" finds a vegetable peeler, never carrots. To find rows ' +
  'of a kind, read them all with a null query and ask ask_quarantined_model which ones match.';
