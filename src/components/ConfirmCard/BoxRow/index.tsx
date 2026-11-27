import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { ArrowRightIcon } from '../../icons';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * One row of a card's box (task 36 step 7c): a title or a text as a bullet, or a rename — the current
 * title in the secondary colour, the new one under it after an arrow. No strikethrough: a ticked item
 * already wears one. A note (task 49 step 4): the item's title in the secondary colour, the note under
 * it in full, line breaks and all, since the card is the user's check on what the assistant writes;
 * `No note` for one it removes.
 */
export function BoxRow({ row }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useLingui();

  if (row.note) {
    return (
      <View>
        <Text style={styles.from}>{row.from}</Text>
        {row.text === '' ? (
          <Text style={[styles.note, styles.removed]}>
            {t({
              comment: "On an AI assistant confirmation card, under an item's title: the card removes the item's note, so it will have none.",
              message: 'No note',
            })}
          </Text>
        ) : (
          <Text style={styles.note}>{row.text}</Text>
        )}
      </View>
    );
  }

  if (row.from === null) {
    return (
      <View style={styles.bullet}>
        <Text style={styles.dot}>•</Text>
        <Text style={styles.text}>{row.text}</Text>
      </View>
    );
  }
  return (
    <View>
      <Text style={styles.from}>{row.from}</Text>
      <View style={styles.to}>
        <View style={styles.arrow}>
          <ArrowRightIcon color={colors.textSecondary} size={16} />
        </View>
        <Text style={styles.text}>{row.text}</Text>
      </View>
    </View>
  );
}
