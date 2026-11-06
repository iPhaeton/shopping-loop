import { TextInput } from 'react-native';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The pill text field every form uses: 52 tall, 17pt sans, and the three native colors — the
 * placeholder, the keyboard, the caret — taken from the theme so no call site can forget one.
 * Everything else, the accessibility label included, is passed straight through; `style` is laid
 * over the pill (the code field's centered, spaced digits).
 */
export function TextField({ style, ...props }: Props) {
  const styles = useStyles();
  const { colors, scheme } = useTheme();

  return (
    <TextInput
      {...props}
      style={[styles.field, style]}
      placeholderTextColor={colors.textMuted}
      keyboardAppearance={scheme}
      selectionColor={colors.primary}
    />
  );
}
