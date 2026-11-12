import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { Card } from '../Card';
import { CardOutcome } from '../CardOutcome';
import { PillButton } from '../PillButton';
import { ChooseRow } from './ChooseRow';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * A choose card (task 36 step 7c, design point 11), drawn to step 7c's `chat-screen-choose*` images:
 * when the user's words match more than one row ("which Lidl?"), the assistant offers them here
 * instead of asking in text, inline where it made the call, as a confirmation card sits.
 *
 * - **The question** is the model's own text, its handles swapped for names as in a reply.
 * - **Each row is a button** showing its name alone (point 11), never cut, since the user picks by
 *   it: two rows with one name look alike, which is accepted gap 3. A tap answers with the row's id.
 * - **Cancel**, half a row, picks none.
 * - **Once tapped**, every button is disabled until the server answers every card of the message:
 *   the picked row filled, with a check, the others faded. Once the pick is answered, Cancel goes;
 *   once cancelled, every row is faded, and the outcome line says so.
 */
export function ChooseCard({ question, rows, answer, outcome, busy, onPick, onCancel }: Props) {
  const styles = useStyles();
  const { t } = useLingui();

  const answered = answer !== undefined || outcome !== undefined;
  const picked = outcome === undefined || outcome.status === 'chosen' ? answer : undefined;
  // Cancelled, or a pick the server could not take: the outcome line says so.
  const ended = outcome !== undefined && outcome.status !== 'chosen' ? outcome : null;
  const hint = t({ comment: 'VoiceOver only: the hint on a row of an AI assistant choose card, saying what a tap does.', message: 'Answers the assistant with this one' });

  return (
    <Card style={styles.card}>
      <Text style={styles.question}>{question}</Text>
      <View style={styles.rows}>
        {rows.map((row) => (
          <ChooseRow key={row.id} row={row} picked={picked} answered={answered} disabled={answered || busy} hint={hint} onPick={onPick} />
        ))}
      </View>
      {ended ? (
        <View style={styles.ending}>
          <CardOutcome outcome={ended} />
        </View>
      ) : outcome === undefined ? (
        <View style={styles.cancelRow}>
          <View style={styles.half}>
            <PillButton
              label={t({ comment: 'VoiceOver only: the Cancel button of an AI assistant choose card: none of the rows is picked.', message: "Don't pick any" })}
              visibleLabel={t({
                comment: 'Button (verb) on an AI assistant confirmation card: the action does not happen. Fits about 12 characters (11 in Cyrillic), half of a row.',
                message: 'Cancel',
              })}
              size="md"
              disabled={answered || busy}
              onPress={onCancel}
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
