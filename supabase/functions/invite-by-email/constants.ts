/**
 * This function's own refusal, in the app's words: `EDGE_FUNCTIONS` in
 * `src/lib/serverMessages/constants.ts` maps the code, and its drift test reads this block. Every
 * other refusal is the RPC's, passed back. Its own code, not `_shared/apple`'s `invalid_request`,
 * which the app shows as Apple's sentence.
 */
export const FAILURES = {
  invalid_invitation: { status: 400, message: "That invitation couldn't be sent. Try again." },
} as const;

export const FROM = { name: 'ShoppingLoop', address: 'no-reply@invite.shopping-loop.com' };
export const SEND_TIMEOUT_MS = 10_000;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ROLES = ['reader', 'writer', 'owner'];
