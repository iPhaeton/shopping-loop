import { Platform, RefreshControl } from 'react-native';

import { useTheme } from '../../state/ThemeContext/useTheme';
import { useStyles } from './styles';
import type { Props } from './types';

/**
 * Pull to refresh (task 48 step 2): the platform's own control — iOS's spinner, Android's circle — for
 * a screen's `FlatList` or `ScrollView` `refreshControl`, with its state from `usePullToRefresh`.
 *
 * **Where the spinner turns.** Every screen that has it scrolls from the very top of the display, under
 * the status bar, and iOS draws the spinner in the top 60 pt of the scroll view: behind the Dynamic
 * Island, and under the sky List detail, Sharing and `Backdrop` draw over the status bar. `offset`
 * moves it down by the header's own status-bar padding (`progressViewOffset`, honoured on iOS as on
 * Android), onto the header's sky, and on iOS `styles.above` draws the control over the list's
 * content, which the headers cover opaquely (KB `list-headers-are-pinned-and-opaque`). On Android that
 * `zIndex` would land on the list's outer layout and lift it over the status-bar sky and the chat
 * button, so it stays off there; the circle draws over its children anyway.
 *
 * **Nothing on the web.** react-native-web's `RefreshControl` never pulls: it is a plain `View` that
 * drops these props, and wraps the scroll view in it with only the list's `style`, which these lists
 * leave unset, so the list would lose its size. The scroll view goes back to the web unwrapped.
 *
 * Sky lies behind the spinner on every screen (the owner, 2026-11-26), so it takes `text`, as the
 * spinners on Notifications do.
 */
export function PullRefresh({ refreshing, onRefresh, offset, style, children }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();

  if (Platform.OS === 'web') return <>{children}</>;

  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      progressViewOffset={offset}
      tintColor={colors.text}
      colors={[colors.text]}
      progressBackgroundColor={colors.surface}
      style={Platform.OS === 'ios' ? [style, styles.above] : style}>
      {children}
    </RefreshControl>
  );
}
