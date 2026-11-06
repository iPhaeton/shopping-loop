import type { Action } from '../types';

/** How a page read ended. `skipped`: nothing to read — no cursor, or a page already in flight. */
export type PageOutcome = 'loaded' | 'failed' | 'skipped';

/**
 * How completing a stream ended. `complete`: its cursor is `null`, every live row is held. `failed`:
 * a page failed, and the loop stopped there. `capped`: {@link COMPLETION_CAP} rows are held. `stopped`:
 * the screen that asked stopped needing it, or the provider unmounted.
 */
export type Completion = 'complete' | 'failed' | 'capped' | 'stopped';

/** The page actions, which all fold the same way. */
export type PageAction = Extract<
  Action,
  { type: 'lists/pageLoaded' } | { type: 'items/pageLoaded' } | { type: 'items/firstPageLoaded' }
>;
