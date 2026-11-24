/**
 * How old an invitation by address is before *Invited* suggests looking the person up by name
 * (task 47, D9): an address nobody has signed up with yet may be one they never will, having signed
 * up with another. Measured from the screen's read, as `Invited …` is.
 */
export const INVITE_HINT_AFTER_DAYS = 3;
export const DAY_MS = 24 * 60 * 60 * 1000;
