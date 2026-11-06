/** Not secret: the team the `.p8` belongs to, and the App ID the codes are bound to. */
export const TEAM_ID = 'YZ75T58P4Z';
export const BUNDLE_ID = 'com.shoppingloop.app';

export const APPLE = 'https://appleid.apple.com';
export const TIMEOUT_MS = 10_000;

/**
 * Every answer either function gives besides its success, with the sentence the app shows.
 *
 * The statuses are 4xx on purpose: the app's `resultFor` reads a 4xx as `permanent` and shows the
 * message verbatim, while a 5xx reads as `retryable` and shows the offline sentence instead. That is
 * why an unreachable Apple is 424, not 502.
 */
export const FAILURES = {
  invalid_request: { status: 400, message: "Apple's sign-in code is missing. Try again." },
  apple_not_linked: { status: 400, message: "This account doesn't sign in with Apple." },
  apple_code_rejected: { status: 400, message: "Apple didn't confirm it's you. Try again." },
  apple_account_mismatch: {
    status: 403,
    message: "That Apple ID isn't the one this account signs in with.",
  },
  apple_unavailable: { status: 424, message: "Apple couldn't be reached. Try again in a minute." },
  // A server without the key: the operator's mistake, not the user's, so it is no 4xx.
  apple_not_configured: { status: 500, message: "Sign in with Apple isn't set up on the server." },
} as const;
