import { useLingui } from '@lingui/react/macro';
import { Pressable, Text, View } from 'react-native';

import { ChevronIcon } from '../../icons';
import { FOLDED_LINES } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';
import { useItemNote } from './useItemNote';

/**
 * The note under an item's title (task 49), folded to two lines unless `expanded`. Past two lines it
 * is one button — the whole note is the toggle, chevron included — and it sits outside the
 * checkbox's `Pressable`, so a tap on it never ticks the item. At two lines or fewer it is plain
 * text: there is nothing to unfold, so nothing to tap.
 *
 * `aria-expanded` and `aria-hidden` rather than `accessibilityState` and
 * `accessibilityElementsHidden`: React Native maps them to those on the phone, and react-native-web
 * reads only the `aria-` forms.
 */
export function ItemNote({ itemId, note, expanded, ink, onToggle }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { overflows, onTextLayout, onLayout } = useItemNote();

  const body = (
    <>
      <View style={styles.text}>
        <Text style={[styles.note, { color: ink }]} numberOfLines={expanded ? undefined : FOLDED_LINES}>
          {note}
        </Text>
        <View style={styles.measure} pointerEvents="none" aria-hidden>
          <Text style={styles.note} onTextLayout={onTextLayout} onLayout={onLayout}>
            {note}
          </Text>
        </View>
      </View>
      <View style={styles.slot}>
        {overflows ? <ChevronIcon direction={expanded ? 'up' : 'down'} color={ink} size={16} /> : null}
      </View>
    </>
  );

  if (!overflows) return <View style={styles.block}>{body}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      // The whole note, whatever is shown: folded, the screen reader still reads every word.
      accessibilityLabel={note}
      aria-expanded={expanded}
      accessibilityHint={
        expanded
          ? t({ comment: "VoiceOver only: the hint on an item's note shown in full, saying what a tap does.", message: 'Folds the note to two lines' })
          : t({ comment: "VoiceOver only: the hint on an item's note folded to its first two lines, saying what a tap does.", message: 'Shows the whole note' })
      }
      onPress={() => onToggle(itemId)}
      style={({ pressed }) => [styles.block, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}
