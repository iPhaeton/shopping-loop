import { Pressable, Text } from 'react-native';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { CheckIcon } from '../../icons';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * One row of a choose card: a button shaped as the composer, its name alone, wrapping, never cut,
 * since the user picks by it. VoiceOver reads the name, the hint, and whether it is the one picked.
 */
export function ChooseRow({ row, picked, answered, disabled, hint, onPick }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const on = row.id === picked;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.name}
      accessibilityHint={hint}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={() => onPick(row.id)}
      style={({ pressed }) => [styles.row, on && styles.picked, answered && !on && styles.faded, pressed && styles.pressed]}>
      <Text style={[styles.name, on && styles.pickedName]}>{row.name}</Text>
      {on ? <CheckIcon color={colors.onPrimary} size={16} /> : null}
    </Pressable>
  );
}
