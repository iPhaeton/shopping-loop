import { useEffect, useState } from 'react';

import { useSession } from '../../state/SessionContext/useSession';
import type { Result } from '../../state/SessionContext/types';
import { CODE_LENGTH, RESEND_COOLDOWN_SECONDS } from './constants';

export function useSignInScreen() {
  const { requestCode, verifyCode, signInWithGoogle, signInWithApple, state } = useSession();

  const [phase, setPhase] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const address = email.trim();

  const canSend = email.trim().length > 0 && !pending;
  const canVerify = code.trim().length === CODE_LENGTH && !pending;
  const canResend = cooldown === 0 && !pending;

  async function send() {
    if (!canSend) return;

    setPending(true);
    setError(null);

    const { error: failure } = await requestCode(email);

    setPending(false);
    if (failure) {
      setError(failure);
      return;
    }

    setPhase('code');
    setCooldown(RESEND_COOLDOWN_SECONDS);
  }

  async function verify() {
    if (!canVerify) return;

    setPending(true);
    setError(null);

    const { error: failure } = await verifyCode(email, code);

    // Only touched on failure: success flips the session state, which unmounts this screen.
    // Leaving `pending` set also blocks a second submit while that swap happens.
    if (failure) {
      setPending(false);
      setError(failure);
      setCode('');
    }
  }

  // Google's and Apple's buttons. The guard is what blocks a second press: Apple's native button has
  // no `disabled` prop.
  async function continueWith(signIn: () => Promise<Result>) {
    if (pending) return;

    setPending(true);
    setError(null);

    const { error: failure } = await signIn();

    // Unlike verify(), always cleared: a cancelled sheet returns `{ error: null }` with no state
    // change, and success unmounts this screen anyway, so clearing here is a harmless no-op.
    setPending(false);
    if (failure) setError(failure);
  }

  function startOver() {
    setPhase('email');
    setCode('');
    setError(null);
    setCooldown(0);
  }

  return {
    state,
    signInWithGoogle,
    signInWithApple,
    phase,
    email,
    setEmail,
    code,
    setCode,
    error,
    pending,
    cooldown,
    address,
    canSend,
    canVerify,
    canResend,
    send,
    verify,
    continueWith,
    startOver,
  };
}
