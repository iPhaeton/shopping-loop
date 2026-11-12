import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { CheckIcon } from '../icons';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The line that takes a card's buttons' place once the server has answered it (task 36 step 6): done,
 * cancelled, or not done with the database's reason. Step 7c: a batch done for only some of its rows
 * says how many, drawn as done, since something did happen; and a choose card uses it too.
 */
export function CardOutcome({ outcome }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useLingui();

  if (outcome.status === 'applied' || (outcome.status === 'partly_applied' && outcome.counts)) {
    // Plain identifiers, as Lingui's placeholders need.
    const done = outcome.counts?.done ?? 0;
    const total = outcome.counts?.total ?? 0;
    return (
      <View style={styles.outcomeRow}>
        <CheckIcon color={colors.text} size={16} />
        <Text style={[styles.text, styles.done]}>
          {outcome.status === 'applied'
            ? t({ comment: "On an AI assistant confirmation card once confirmed: the action happened. Say it without a subject.", message: 'Done' })
            : t({
                comment:
                  'On an AI assistant confirmation card once confirmed: the action happened for only some of its items, {done} of # (the card listed # items). Say it without a subject.',
                message: plural(total, { other: `Done for ${done} of #` }),
              })}
        </Text>
      </View>
    );
  }
  if (outcome.status === 'cancelled') {
    return (
      <Text style={styles.text}>
        {t({ comment: 'On an AI assistant confirmation card: the user said no, or wrote something else instead, so nothing happened. Say it without a subject.', message: 'Cancelled' })}
      </Text>
    );
  }
  const { reason } = outcome;
  return (
    <Text style={[styles.text, styles.failed]}>
      {reason !== null
        ? t({ comment: "On an AI assistant confirmation card once confirmed: the action didn't happen, and why. {reason} is the server's explanation, already in the user's language.", message: `Not done: ${reason}` })
        : t({ comment: "On an AI assistant confirmation card once confirmed: the action didn't happen. Say it without a subject.", message: 'Not done' })}
    </Text>
  );
}
