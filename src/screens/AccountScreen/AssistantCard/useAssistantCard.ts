import { useState } from 'react';

import { useChat } from '../../../state/ChatContext/useChat';
import type { Props } from './types';

export function useAssistantCard({ onTurnOn }: Props) {
  const { consented, turnOff } = useChat();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (!consented) {
      onTurnOn();
      return;
    }
    setPending(true);
    setError(null);
    const { error: failure } = await turnOff();
    setPending(false);
    setError(failure);
  }

  return { consented, pending, error, toggle };
}
