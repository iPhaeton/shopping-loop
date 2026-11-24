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
  /**
   * The label shrinks, down to `FIT_MIN_SCALE` of its size, rather than be cut — only when it would not
   * fit, so a label that fits keeps the mockups' size. For a button whose width is fixed and whose
   * label a translation may outgrow: the confirmation card's halves. The phone only: web keeps the `…`.
   */
  fit?: boolean;
  /** Drawn before the text — the G on `Continue with Google`. */
  icon?: ReactNode;
  /** Layout only — `flex`, margins, alignment. */
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
};
