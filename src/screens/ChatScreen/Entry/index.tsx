import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { ConfirmCard } from '../../../components/ConfirmCard';
import { ErrorBanner } from '../../../components/ErrorBanner';
import { PillButton } from '../../../components/PillButton';
import { serverMessage } from '../../../lib/serverMessages';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

export function Entry({ entry, hint, busy, newChatLabel, onNewChat, onDecide }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();

  const body = (() => {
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
        const { card, outcome } = entry;
        if (!card) return null;
        return (
          <ConfirmCard
            card={card}
            decision={entry.decision}
            // The database's own words where they came, translated where this app knows them.
            outcome={
              outcome && {
                status: outcome.status,
                reason: outcome.message ? serverMessage({ code: outcome.code, message: outcome.message }) : null,
              }
            }
            busy={busy}
            onDecide={(decision) => onDecide(card.id, decision)}
          />
        );
      }
    }
  })();

  return entry.dim ? <View style={styles.dim}>{body}</View> : body;
}
