import { useLingui } from '@lingui/react/macro';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { ChevronIcon } from '../icons';
import { IconButton } from '../IconButton';
import { HEADER_GAP } from './constants';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * The drawn header of a pushed screen — Account, Notifications, Blocked people: an outlined round
 * Back, then the screen's name in the serif, as List detail draws its own. `right` sits opposite
 * Back in the same 36pt row — Notifications' `Blocked people` pill. The native header is hidden on
 * every screen (`RootNavigator`); back still works without it — the edge swipe on iOS and the
 * hardware back on Android belong to the stack, not the header.
 */
export function ScreenHeader({ title, onBack, right }: Props) {
  const styles = useStyles();
  const { t } = useLingui();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ paddingTop: insets.top + HEADER_GAP }}>
      <View style={styles.row}>
        <IconButton
          label={t({ comment: 'VoiceOver only: the round arrow button that goes back to the previous screen.', message: 'Back' })}
          outline={colors.outline}
          onPress={onBack}>
          <ChevronIcon direction="left" color={colors.text} size={18} />
        </IconButton>
        {right}
      </View>
      <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}
