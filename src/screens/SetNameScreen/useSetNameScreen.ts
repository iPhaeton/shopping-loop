import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import { useSession } from '../../state/SessionContext/useSession';

export function useSetNameScreen() {
  const { t } = useLingui();
  const { state, setName, retryName, signOut } = useSession();
  const session = state.status === 'nameRequired' ? state.session : null;

  const [name, setNameDraft] = useState(() => prefillFrom(session));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Apple's name lands after the gate may already be up: `appleSignIn` saves it with `updateUser`
  // once `signInWithIdToken` has resolved, and its `USER_UPDATED` refreshes the session in state. A
  // name arriving then fills the field, but only one nobody has typed in yet — never over anything
  // typed, even if it was typed and then cleared.
  const touched = useRef(false);
  const suggested = prefillFrom(session);
  useEffect(() => {
    if (suggested && !touched.current) setNameDraft((draft) => draft || suggested);
  }, [suggested]);

  function editName(text: string) {
    touched.current = true;
    setNameDraft(text);
  }

  // One retry, only for a gate that arrived unconfirmed (a fetch that failed right after a live
  // sign-in, not a database-confirmed empty name) — closes the case where someone opens an
  // already-named account on a new device offline at that exact instant, before they're asked to
  // type a name that would otherwise overwrite it once the submission lands. Deliberately a single
  // shot on mount, not a poll.
  useEffect(() => {
    if (state.status === 'nameRequired' && !state.confirmed) retryName();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canSubmit = name.trim().length >= 3 && !pending;

  async function submit() {
    if (!canSubmit) return;

    setPending(true);
    setError(null);

    const { error: failure, verdict, sessionRevoked } = await setName(name);

    // Only touched on failure: success flips AuthState to signedIn, which unmounts this screen.
    if (failure) {
      if (sessionRevoked) {
        void signOut('revoked');
        return;
      }
      // `failure` is the server's own wording, shown as it arrives.
      setError(
        verdict === 'retryable'
          ? t({ comment: 'Shown when saving the name failed for lack of a connection.', message: 'You need a connection to set your name.' })
          : failure
      );
      setPending(false);
    }
  }

  return { session, name, error, canSubmit, editName, submit };
}

/** `full_name`: Google's OAuth claim, which GoTrue stores there, or the name Apple sent on its first
 * authorization, which `appleSignIn` saves there. A client-side suggestion only, never seeded into
 * the database (see the migration's own comment on why a collision there would be worse). */
function prefillFrom(session: { user: { user_metadata?: Record<string, unknown> } } | null): string {
  const fullName = session?.user.user_metadata?.full_name;
  return typeof fullName === 'string' ? fullName : '';
}
