import { useState } from 'react';

import { useChat } from '../../../state/ChatContext/useChat';
import type { Props } from './types';

export function useAssistantConsent({ onClose }: Props) {
  const { turnOn } = useChat();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pressTurnOn() {
    setPending(true);
    setError(null);
    const { error: failure } = await turnOn();
    setPending(false);
    if (failure) setError(failure);
    else onClose();
  }

  return { pending, error, pressTurnOn };
}
