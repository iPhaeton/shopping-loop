export type Props = {
  itemId: string;
  /** Never blank: a row with no note draws no `ItemNote`. */
  note: string;
  /** Whether the note shows in full rather than folded to `FOLDED_LINES`. The screen decides. */
  expanded: boolean;
  /** The band's ink, as the title's: no dimmer colour clears AA on every band (task 49 step 2). */
  ink: string;
  onToggle: (itemId: string) => void;
};
