/** A UUID as the database returns it: lowercase, hyphenated. Anything else is refused. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The sentence `list_items`' and `list_lists`' `query` descriptions carry (2026-11-16, issue 12 of
 * `docs/chat-known-issues.md`, the owner's part 2). Asked to "copy the fruit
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

/**
 * The sentence the `query` of every search by name carries (task 56 step 1). It was the `exact`
 * argument's advice, "Use true when the user gave the whole name": before that argument, Haiku searched
 * for a person's first name alone in 14 of 60 invite runs and offered a choice nobody had asked for;
 * with it, in 0 of 60.
 */
export const QUERY_WHOLE_NAME = 'Search for the whole name when the user gave it, not for a part of it.';

/**
 * The sentence every nullable field's description ends with (task 57, the owner, 2026-12-12): such a
 * field is optional, and `withNulls` reads one left out as null. In the 2026-12-10 baseline 13 of the
 * 78 wrong early `call_tool` inputs were wrong only for leaving such fields out, and after task 56 Haiku
 * left `after` out of 28 of 155 `list_lists` calls. `orNull` adds it; `AFTER` carries it as a literal.
 */
export const LEFT_OUT_IS_NULL = 'Leaving it out is the same as null.';
