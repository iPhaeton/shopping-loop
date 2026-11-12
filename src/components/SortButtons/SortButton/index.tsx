import { useLingui } from '@lingui/react';
import { Pressable, Text } from 'react-native';

import { useTheme } from '../../../state/ThemeContext/useTheme';
import { ArrowDownIcon, ArrowUpIcon } from '../../icons';
import { useStyles } from './styles';
import type { Props } from './types';
import { describe, labelFor } from './utils';

export function SortButton({ sortKey: key, sort, onPress }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  // The copy comes from `labelFor` and `describe`, outside render; reading the context re-renders
  // the buttons when the language changes.
  useLingui();
  const { on, face, value, arrow } = describe(sort, key);
  const ink = on ? colors.onPrimary : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={labelFor(key)}
      accessibilityValue={{ text: value }}
      onPress={() => onPress(key)}
      style={({ pressed }) => [styles.button, on && styles.buttonOn, pressed && styles.pressed]}>
      <Text numberOfLines={1} style={[styles.face, on && styles.faceOn]}>
        {face}
      </Text>
      {arrow === 'up' ? <ArrowUpIcon color={ink} size={16} /> : null}
      {arrow === 'down' ? <ArrowDownIcon color={ink} size={16} /> : null}
    </Pressable>
  );
}

