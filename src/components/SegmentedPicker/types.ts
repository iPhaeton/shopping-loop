export type SegmentedOption<T extends string> = { value: T; title: string };

export type Props<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  /**
   * How to name one option, so two pickers on the same screen never collide in a query:
   * `Share as reader` in Sharing's header, `Set bob@example.com to writer` on a member row.
   */
  labelFor: (value: T) => string;
  disabled?: boolean;
  /**
   * What the track sits on. `card` (the default) tints whatever card holds it — Account's
   * Appearance, a Sharing member row. `surface` is the invite role's, drawn straight on the sky in
   * Sharing's header, so it takes the invite bar's fill and rim instead.
   */
  track?: 'card' | 'surface';
  /** `compact` is a Sharing member row's, 4pt shorter than the rest. `small` is the invite role's,
   * narrow enough to share the header's horizon strip with the sun and its birds. */
  size?: 'regular' | 'compact' | 'small';
  onChange: (value: T) => void;
};
