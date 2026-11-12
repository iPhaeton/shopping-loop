import { Text, View } from 'react-native';

import { Card } from '../../../../components/Card';
import type { CardOutcomeData } from '../../../../components/CardOutcome/types';
import { ChooseCard } from '../../../../components/ChooseCard';
import { ConfirmCard } from '../../../../components/ConfirmCard';
import { ErrorBanner } from '../../../../components/ErrorBanner';
import { PillButton } from '../../../../components/PillButton';
import { serverMessage } from '../../../../lib/serverMessages';
import type { ChatCardOutcome } from '../../../../lib/chatApi/types';
import { useStyles as useParentStyles } from '../../styles';
import type { Props } from '../types';
import { useStyles } from './styles';

export function EntryBody({ entry, hint, busy, newChatLabel, onNewChat, onDecide }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();

  switch (entry.kind) {
    case 'user':
      return (
        <View style={styles.userRow}>
          <View style={styles.bubble}>
            <Text style={styles.userText}>{entry.text}</Text>
          </View>
        </View>
      );
    case 'assistant':
      return (
        <Card style={styles.reply}>
          <Text style={parentStyles.replyText}>{entry.text}</Text>
        </Card>
      );
    case 'aside':
      return <Text style={[parentStyles.quiet, styles.aside, { color: hint }]}>{entry.text}</Text>;
    case 'note':
      return <Text style={[parentStyles.quiet, styles.note, { color: hint }]}>{entry.text}</Text>;
    case 'error':
      return <ErrorBanner message={entry.text} style={styles.error} />;
    case 'notice':
      return (
        <Card style={styles.notice}>
          <Text style={styles.noticeText}>{entry.text}</Text>
          {entry.newChat ? (
            <PillButton
              label={newChatLabel}
              variant="filled"
              size="md"
              disabled={busy}
              onPress={onNewChat}
              style={styles.noticeAction}
            />
          ) : null}
        </Card>
      );
    case 'card': {
      const { card, decision } = entry;
      if (!card) return null;
      const outcome = entry.outcome && outcomeOf(entry.outcome);
      if (card.kind === 'choose') {
        return (
          <ChooseCard
            question={card.question ?? ''}
            rows={card.rows ?? []}
            answer={decision}
            outcome={outcome}
            busy={busy}
            onPick={(rowId) => onDecide(card.id, rowId)}
            onCancel={() => onDecide(card.id, 'cancel')}
          />
        );
      }
      return (
        <ConfirmCard
          card={{ ...card, kind: card.kind }}
          decision={decision === 'confirm' || decision === 'cancel' ? decision : undefined}
          outcome={outcome}
          busy={busy}
          onDecide={(answer) => onDecide(card.id, answer)}
        />
      );
    }
  }
}

/**
 * A card's outcome as the card shows it: the database's own words where they came, translated where
 * this app knows them, and a batch's counts (step 7c).
 */
function outcomeOf({ status, code, message, counts }: ChatCardOutcome): CardOutcomeData {
  return {
    status,
    reason: message ? serverMessage({ code, message }) : null,
    ...(counts ? { counts } : {}),
  };
}
