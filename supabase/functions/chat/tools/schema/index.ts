import { KIND_WORD, PATTERN_LETTER } from '../handles/constants.ts';
import type { Letter } from '../handles/types.ts';
import { UUID } from './constants.ts';
import type { JsonSchema } from './types.ts';

/**
 * The JSON Schema subset the tools declare, and a validator for exactly that subset.
 *
 * Strict tool use promises that the model's input matches the schema, but every input is checked
 * here again before a tool runs, whatever `strict` promised. A failure becomes an error result the
 * model can read and correct, never a thrown error.
 *
 * Strict tool use does not support `minItems`, `maxItems` or `minLength`, so the schemas never carry
 * them. Each tool states its limits in its description and checks them itself (`Tool.check`).
 */

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/** The kind letter of an id property's schema, or `null` for any other schema. */
export function handleLetter(schema: JsonSchema): Letter | null {
  if (!('type' in schema) || schema.type !== 'string' || !schema.pattern) return null;
  return (PATTERN_LETTER.exec(schema.pattern)?.[1] as Letter | undefined) ?? null;
}

/** A string, or null: how an optional input is declared, since every property is required. */
export function nullable(description: string): JsonSchema {
  return orNull({ type: 'string' }, description);
}

/** `schema`, or null: a nullable id, choice or flag. */
export function orNull(schema: JsonSchema, description: string): JsonSchema {
  return { anyOf: [schema, { type: 'null' }], description };
}

/** The first way `value` breaks `schema`, as a sentence naming the path, or `null` when it fits. */
export function validate(value: unknown, schema: JsonSchema, path = 'input'): string | null {
  if ('anyOf' in schema) {
    return schema.anyOf.some((option) => validate(value, option, path) === null)
      ? null
      : `${path} has the wrong type`;
  }

  switch (schema.type) {
    case 'null':
      return value === null ? null : `${path} must be null`;
    case 'boolean':
      return typeof value === 'boolean' ? null : `${path} must be true or false`;
    case 'integer':
      return Number.isInteger(value) ? null : `${path} must be a whole number`;
    case 'string':
      if (typeof value !== 'string') return `${path} must be a string`;
      if (schema.enum && !schema.enum.includes(value)) return `${path} must be one of ${schema.enum.join(', ')}`;
      if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) {
        const letter = handleLetter(schema);
        return `${path} must be ${letter ? `a ${KIND_WORD[letter]} handle` : 'a handle'} from a tool result, such as ⟦${letter ?? 'L'}1⟧`;
      }
      return null;
    case 'array': {
      if (!Array.isArray(value)) return `${path} must be an array`;
      for (const [index, item] of value.entries()) {
        const problem = validate(item, schema.items, `${path}[${index}]`);
        if (problem) return problem;
      }
      return null;
    }
    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return `${path} must be an object`;
      }
      if (!('properties' in schema)) return null;
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (!(key in schema.properties)) return `${path}.${key} is not an input of this tool`;
      }
      for (const key of schema.required) {
        if (!(key in record)) return `${path}.${key} is missing`;
      }
      for (const [key, property] of Object.entries(schema.properties)) {
        if (key in record) {
          const problem = validate(record[key], property, `${path}.${key}`);
          if (problem) return problem;
        }
      }
      return null;
    }
  }
}
