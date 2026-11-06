import type { ToolResult } from '../protocol/types.ts';
import type { Seen } from './cards/types.ts';

/** A device action for the app to apply, as the `action` event carries it. */
export type DeviceAction = { id: string; name: string; args: unknown };

/** One call's result, whether it wrote, its device action, and what a read added to `seen`. */
export type Ran = { result: ToolResult; wrote: boolean; action?: DeviceAction; seen?: Seen };
