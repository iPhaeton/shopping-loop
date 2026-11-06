export type Palette = {
  /**
   * The sky, top of the screen → near the horizon. A flat screen background uses `skyTop`.
   * `app.json`'s splash `backgroundColor` (and its `dark` twin) repeats `skyTop` by hand — native
   * config cannot import `src/theme`.
   */
  skyTop: string;
  skyHorizon: string;
  /** Inputs, cards, rows. */
  surface: string;
  surfaceOutline: string;
  /** The sync banner, one step apart from `surface`. */
  bannerSurface: string;
  /**
   * A card's own fill, laid over the blurred sky or land behind it (`Card`): `surface`, a quarter
   * see-through. Sampled from the step-5 mockups, where both themes composite at ~74%.
   */
  cardFill: string;
  /** A text field inside a card — a shade apart from the card around it. */
  fieldFill: string;
  fieldOutline: string;
  /** The track of a segmented control and the circle behind a card's icon button: a faint tint of
   * the ink over whatever surface holds them. */
  controlFill: string;
  text: string;
  /** Placeholders, disabled text, and decoration (the birds). Not for body copy: by day it falls
   * short of AA on every surface. */
  textMuted: string;
  /** Hints and field labels — the quieter body text. Passes AA on every surface of its theme. */
  textSecondary: string;
  /** Filled buttons and checked controls. Inverts between themes: dark on light, light on dark. */
  primary: string;
  /** A label or tick on `primary`. */
  onPrimary: string;
  primaryDisabled: string;
  /** Outlined pills and buttons. */
  outline: string;
  switchTrack: string;
  switchKnob: string;
  /** The sun by day, the moon by night. */
  celestial: string;
  /** Horizon bands, top → bottom: the rows of Lists and of List detail, through `bandAt`. */
  bands: readonly [string, string, string, string, string, string];
  iconButtonFill: string;
  /**
   * The icon-button fill under an `onPrimary` glyph — a row-index band dark enough to need the
   * light ink also needs a much fainter circle, or the glyph loses the 3:1 icon-contrast floor
   * against it (measured: `iconButtonFill` composited under `onPrimary` falls to ~1.8–2.3:1 on the
   * darkest day bands). Paired with `onPrimary` in `bandAt` (`src/state/bands/index.ts`).
   */
  iconButtonFillInverse: string;
  /** A light top-edge highlight drawn into each horizon band's wave, so two rows holding the same
   * ramp step past `bands.length` still read as separate bands. */
  bandRim: string;
  divider: string;
  /**
   * The soft shadow under the Add bar pill. Both day mockups draw one; by night the pill sits dark
   * on dark and the mockups draw none, so it is fully transparent there rather than a black smudge.
   */
  barShadow: string;
  /** Passes AA as text on every surface of its own theme. */
  error: string;
  /** A label on an `error` fill. */
  onError: string;
};

export type ThemeName = 'day' | 'night';
