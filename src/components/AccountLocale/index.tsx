import { useAccountLocale } from '../../state/useAccountLocale';

/** Saves the app's language on the signed-in account, for the sign-in code email. Draws nothing. */
export function AccountLocale() {
  useAccountLocale();
  return null;
}
