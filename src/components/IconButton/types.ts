import type { ReactNode } from 'react';

export type Props = {
  label: string;
  /** Read after the label as its `accessibilityValue` — what the magnifier's dot stands for. */
  value?: string;
  fill?: string;
  /** A 1pt ring in this color — the back button's outlined look, matching `PillButton`. */
  outline?: string;
  /** Faded as a whole, glyph and circle together — Sharing's remove for the sole owner. */
  disabled?: boolean;
  /**
   * A `primary` dot on the top-right of the ring: something here wants a look — a search or sort in
   * effect behind the magnifier, unread notifications behind the bell. Decoration only; `value` is
   * what a screen reader hears.
   */
  dot?: boolean;
  onPress: () => void;
  children: ReactNode;
};
