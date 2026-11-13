/** Longer values are cut here, with a note of how much was left out. */
export const MAX_VALUE_CHARS = 8_000;

/** JSON that fits this many characters on its line stays on one line; longer JSON opens up a level. */
export const LINE_WIDTH = 100;

/**
 * A tool call's id longer than `MAX_ID_CHARS` (Anthropic's run to 30) is shown by its last
 * `SHORT_ID_CHARS` only, enough to pair it with its result; a shorter one (the fake's) whole.
 */
export const MAX_ID_CHARS = 12;
export const SHORT_ID_CHARS = 6;

export const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
} as const;

export const ROLE_LABELS = { main: 'main model', quarantined: 'quarantined model' } as const;

export const ROLE_COLOURS = { main: ANSI.cyan, quarantined: ANSI.magenta } as const;
