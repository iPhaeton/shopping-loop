import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type Props = {
  refreshing: boolean;
  onRefresh: () => void;
  /**
   * How far down the spinner is drawn: the status-bar padding at the top of the screen's header, so
   * the spinner turns on the header's sky rather than behind the status bar.
   */
  offset: number;
  /** Set by the scroll view itself, on Android and the web, which wrap the list in this control. */
  style?: StyleProp<ViewStyle>;
  /** The scroll view, on Android and the web. */
  children?: ReactNode;
};
