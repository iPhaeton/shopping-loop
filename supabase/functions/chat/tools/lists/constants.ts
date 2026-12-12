import { HANDLE_PATTERN } from '../handles/constants.ts';
import { LEFT_OUT_IS_NULL } from '../schema/constants.ts';
import type { JsonSchema } from '../schema/types.ts';

export const LIST_ID = {
  type: 'string',
  pattern: HANDLE_PATTERN.L,
  description: 'A list handle from a tool result or the context.',
} as const;

/** A page's `next` handle, taken back as `after`: `orNull`'s shape, written out, since a constant imports no `index`. */
export const AFTER: JsonSchema = {
  anyOf: [{ type: 'string', pattern: HANDLE_PATTERN.N }, { type: 'null' }],
  description: `The \`next\` value of the previous page, or null for the first page. ${LEFT_OUT_IS_NULL}`,
};
