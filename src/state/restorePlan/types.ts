import type { WriteAction } from '../types';

/** The write that is stuck, and the list it was aimed at. */
export type Blocked = { op: WriteAction; listId: string };
