import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type Props = {
  label: string;
  visibleLabel?: string;
  variant?: 'outline' | 'filled' | 'danger';
  /** Only for `outline`: error-coloured text on the usual ring. */
  tone?: 'default' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  /** Drawn before the text — the G on `Continue with Google`. */
  icon?: ReactNode;
  /** Layout only — `flex`, margins, alignment. */
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
};
