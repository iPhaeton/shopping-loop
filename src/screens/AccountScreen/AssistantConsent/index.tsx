import { useLingui } from '@lingui/react/macro';
import { Linking } from 'react-native';

import { ConsentSheet } from '../../../components/ConsentSheet';
import { siteUrl } from '../../../lib/siteLinks';
import type { Props } from './types';
import { useAssistantConsent } from './useAssistantConsent';

/** The consent sheet over Account: `Turn on` saves the consent and closes it; `Not now` leaves it off. */
export function AssistantConsent({ onClose }: Props) {
  const { i18n } = useLingui();
  const { pending, error, pressTurnOn } = useAssistantConsent({ onClose });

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
