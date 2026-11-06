import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { assistantName } from '../../../components/assistantName';
import { Card } from '../../../components/Card';
import { ErrorBanner } from '../../../components/ErrorBanner';
import { SwitchTrack } from '../../../components/SwitchTrack';
import { useChat } from '../../../state/ChatContext/useChat';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The AI assistant on or off (task 36, D9): whether this account has agreed to it. Off withdraws the
 * consent and clears the conversation at once, with no confirm, since turning it back on asks again.
 * On opens the consent sheet; only its `Turn on` turns the assistant on.
 */
export function AssistantCard({ onTurnOn }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { t } = useLingui();
  const { consented, turnOff } = useChat();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = assistantName();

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

  return (
    <Card style={[parentStyles.card, styles.assistantCard]}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={name}
        accessibilityState={{ checked: consented, disabled: pending }}
        disabled={pending}
        onPress={() => void toggle()}
        style={({ pressed }) => [parentStyles.nameRow, pressed && parentStyles.pressed]}>
        <View style={parentStyles.nameText}>
          <Text style={parentStyles.label}>{name}</Text>
          <Text style={parentStyles.value}>
            {consented
              ? t({ context: 'setting', comment: "The AI assistant's state on Account, under its name: turned on. A short word.", message: 'On' })
              : t({ context: 'setting', comment: "The AI assistant's state on Account, under its name: turned off. A short word.", message: 'Off' })}
          </Text>
        </View>
        <SwitchTrack checked={consented} />
      </Pressable>
      {error ? <ErrorBanner message={error} style={styles.assistantError} /> : null}
      <Text style={[parentStyles.confirmText, styles.assistantNote]}>
        {t({
          comment:
            'Under the AI assistant switch on Account: where messages go, and what turning it off does. Anthropic is a company name: never translate it.',
          message: 'Your messages, and what the assistant reads to answer them, go to Anthropic. Turning it off clears the chat.',
        })}
      </Text>
    </Card>
  );
}
