/** The request body's cap. Anything larger is `invalid_request`, before it is parsed. */
export const MAX_BODY_BYTES = 1_000_000;

/**
 * The largest conversation the server hands back or takes in (task 36 step 7a, design point 6): above
 * it a turn ends with `conversation_full`, so the app offers a new chat before sending a request the
 * 1 MB cap would refuse as `invalid_request`. Measured as the conversation's JSON in UTF-8 bytes.
 */
export const MAX_CONVERSATION_BYTES = 900_000;

/** A message's length after trimming, in characters (code points). */
export const MAX_TEXT = 4000;

/**
 * Every refusal and early end, with the sentence the app shows. The shape and the status rule are
 * `apple/constants.ts`'s: the app shows a 4xx's message verbatim, and reads a 5xx as retryable. `null` marks a
 * code that only ever arrives inside the stream, as an `error` event.
 */
export const FAILURES = {
  invalid_request: {
    status: 400,
    message: "The assistant couldn't read that request. Update the app and try again.",
  },
  consent_required: { status: 403, message: 'Turn on the assistant first.' },
  over_quota: {
    status: 429,
    message: "You've used today's assistant allowance. It resets at midnight UTC.",
  },
  conversation_outdated: { status: 409, message: 'The assistant has been updated. Start a new chat.' },
  conversation_full: { status: 413, message: 'This chat is long. Start a new one.' },
  model_unavailable: {
    status: 424,
    message: "The assistant isn't available right now. Try again in a minute.",
  },
  refused: { status: null, message: "The assistant can't help with that." },
  turn_limit: { status: null, message: 'That took too many steps. Try asking in smaller parts.' },
  // A server without a key or with a bad setting: the operator's mistake, not the user's, so no 4xx.
  chat_not_configured: { status: 500, message: "The assistant isn't set up on the server." },
} as const;

export const EFFORTS: readonly string[] = ['low', 'medium', 'high', 'xhigh', 'max'];

/**
 * Step 6's six kinds, then step 7b's eight, which wait only when a mark says so, task 49 step 4's
 * `set_note` and task 56 step 2's five, which do too, then step 7c's choose card. The app's own list (`CARD_KINDS` in
 * `src/lib/chatApi/constants.ts`) is the same, in the same order: `protocol/index.test.ts` compares
 * them, since a kind missing here refuses the tap on its card as `invalid_request`.
 */
export const CARD_KINDS: readonly unknown[] = [
  'invite',
  'set_role',
  'remove_member',
  'leave_list',
  'withdraw_invitation',
  'block',
  'delete_items',
  'delete_list',
  'accept',
  'unblock',
  'add_items',
  'rename_item',
  'rename_list',
  'create_list',
  'set_note',
  'tick_items',
  'untick_items',
  'restore_items',
  'restore_list',
  'decline',
  'choose',
];

/** A confirmation card's answers. A choose card takes `cancel` or a row's real id (step 7c). */
export const DECISIONS: readonly unknown[] = ['confirm', 'cancel'];

export const SCREENS: readonly unknown[] = [
  'Lists',
  'ListDetail',
  'Sharing',
  'Account',
  'Notifications',
  'BlockedPeople',
];
export const ROLES: readonly unknown[] = ['reader', 'writer', 'owner'];
export const THEMES: readonly unknown[] = ['day', 'night', 'auto'];
export const DIRECTIONS: readonly unknown[] = ['asc', 'desc'];
