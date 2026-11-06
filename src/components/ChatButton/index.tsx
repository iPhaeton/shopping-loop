import { useLingui } from '@lingui/react';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { assistantName } from '../assistantName';
import { ChatIcon } from '../icons';
import { useKeyboardShown } from '../useKeyboardShown';
import { LIFT } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The way into the AI assistant (task 36), the same on all six signed-in screens (request 5): a
 * round `primary` button with a speech bubble, floating 20 from the right and 16 above the safe area,
 * over the screen's content. The owner chose it over a header button: Lists' and List detail's
 * headers have no room for another control in the longer languages.
 *
 * - **A 2 pt `surface` ring,** because by day `primary` is the deepest band's own navy and the disc
 *   alone vanished over List detail's last rows.
 * - **Hidden while the keyboard is up,** where it would sit over the field being typed in.
 *
 * The screen decides the rest, as `App.tsx` does for `StagingMarker`, since a presentational
 * component imports nothing from `lib/`: it renders this only when `chatAvailable()` (never on
 * production, D8), as the last child of its root, outside any `KeyboardAvoidingView`, and `onPress`
 * navigates with its own `navigation` prop.
 */
export function ChatButton({ onPress }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const typing = useKeyboardShown();
  useLingui();

  if (typing) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={assistantName()}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.button, { bottom: insets.bottom + LIFT }, pressed && styles.pressed]}>
      <ChatIcon color={colors.onPrimary} size={24} />
    </Pressable>
  );
}
