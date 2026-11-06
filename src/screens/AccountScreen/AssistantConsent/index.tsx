import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { Linking } from 'react-native';

import { ConsentSheet } from '../../../components/ConsentSheet';
import { siteUrl } from '../../../lib/siteLinks';
import { useChat } from '../../../state/ChatContext/useChat';
import type { Props } from './types';

/** The consent sheet over Account: `Turn on` saves the consent and closes it; `Not now` leaves it off. */
export function AssistantConsent({ onClose }: Props) {
  const { i18n } = useLingui();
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

  return (
    <ConsentSheet
      pending={pending}
      error={error}
      onTurnOn={() => void pressTurnOn()}
      onNotNow={onClose}
      onPrivacyPolicy={() => void Linking.openURL(siteUrl('privacy', i18n.locale)).catch(() => {})}
    />
  );
}
