import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { CheckIcon } from '../../icons';
import { useStyles as useParentStyles } from '../styles';
import { useStyles } from './styles';
import type { Props } from './types';

export function Outcome({ outcome }: Props) {
  const styles = useStyles();
  const parentStyles = useParentStyles();
  const { colors } = useTheme();
  const { t } = useLingui();

  if (outcome.status === 'applied') {
    return (
      <View style={styles.outcomeRow}>
        <CheckIcon color={colors.text} size={16} />
        <Text style={[parentStyles.second, styles.done]}>
          {t({ comment: "On an AI assistant confirmation card once confirmed: the action happened. Say it without a subject.", message: 'Done' })}
        </Text>
      </View>
    );
  }
  if (outcome.status === 'cancelled') {
    return (
      <Text style={parentStyles.second}>
        {t({ comment: 'On an AI assistant confirmation card: the user said no, or wrote something else instead, so nothing happened. Say it without a subject.', message: 'Cancelled' })}
      </Text>
    );
  }
  const { reason } = outcome;
  return (
    <Text style={[parentStyles.second, styles.failed]}>
      {reason !== null
        ? t({ comment: "On an AI assistant confirmation card once confirmed: the action didn't happen, and why. {reason} is the server's explanation, already in the user's language.", message: `Not done: ${reason}` })
        : t({ comment: "On an AI assistant confirmation card once confirmed: the action didn't happen. Say it without a subject.", message: 'Not done' })}
    </Text>
  );
}
