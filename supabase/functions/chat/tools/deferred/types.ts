import type { JsonSchema } from '../schema/types.ts';
import type { Tool } from '../tool/types.ts';

/** `find_tools`' input, as the model writes it: deferred tools' names. */
export type FindInput = { names: string[] };

/** One name's answer: the tool's definition, the first time it is loaded, or that it already was. */
export type Found =
  | { name: string; description: string; inputSchema: JsonSchema }
  | { name: string; status: 'already_loaded' };

/** What `find_tools` is built from: each deferred tool's spec and its catalogue line. */
export type Deferred = Pick<Tool, 'spec' | 'summary'>;
