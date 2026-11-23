/**
 * Whether `text`, trimmed, is an address `invite_by_email` accepts — the database's one validity rule
 * (`supabase/migrations/20261122000000_invite_by_email.sql`, its `22023 that is not an email
 * address`), copied exactly so Sharing never offers an address the database would refuse. Keep the
 * two equal by hand, as `limits.ts` keeps its limits.
 *
 * The length counts code points, as Postgres `length()` does, not UTF-16 units. The database trims
 * and lowercases before it checks; the caller sends the trimmed, lowercased text, so the two agree.
 *
 * Its own module, as `limits.ts` is: the suites that render `UserAutocomplete` mock `membersApi` with
 * a factory, and a check read from there would be the mock's.
 */
export function isEmailAddress(text: string): boolean {
  const address = text.trim();
  return [...address].length <= MAX_ADDRESS_LENGTH && ADDRESS.test(address);
}

const MAX_ADDRESS_LENGTH = 254;
const ADDRESS = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
