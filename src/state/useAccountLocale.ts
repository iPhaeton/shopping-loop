import { useLingui } from '@lingui/react';
import { useEffect } from 'react';

import { isAppLocale } from '../i18n/locales';
import { saveUserMetadata } from '../lib/userMetadata';
import { useSession } from './SessionContext/useSession';

/**
 * Keeps the account's `user_metadata.locale` at the language the app shows. The sign-in code email is
 * written in that language, and GoTrue renders it before anyone is signed in. The template's only
 * per-user data is the metadata (`supabase/templates/otp-code.html`). A new address carries the
 * language in its code request (`SessionContext`'s `requestCode`). This covers every account after
 * that.
 *
 * It writes when a session starts and again when the language changes, and only when the saved value
 * differs.
 * - **A failed write** is not retried until the next session start. A miss costs one email in the
 *   previous language.
 * - **After a success,** the `USER_UPDATED` carries the new value, so nothing more is written.
 *   `SessionContext` keeps its signed-in state as it is.
 *
 * The accepted limit: a signed-out person's next email is in the language of their last session. The
 * first email after they change the device's language arrives in the old one.
 */
export function useAccountLocale() {
  const { state } = useSession();
  const { i18n } = useLingui();
  const session = state.status === 'signedIn' || state.status === 'nameRequired' ? state.session : null;
  const userId = session?.user.id;
  const saved: unknown = session?.user.user_metadata?.locale;
  const active = i18n.locale;

  useEffect(() => {
    if (!userId || !isAppLocale(active) || saved === active) return;
    void saveUserMetadata({ locale: active });
  }, [userId, active, saved]);
}
