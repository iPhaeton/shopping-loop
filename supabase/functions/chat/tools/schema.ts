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
export type JsonSchema =
  | {
      type: 'object';
      properties: Record<string, JsonSchema>;
      required: string[];
      additionalProperties: false;
      description?: string;
    }
  | { type: 'string'; format?: 'uuid'; enum?: readonly string[]; description?: string }
  | { type: 'boolean'; description?: string }
  | { type: 'null' }
  | { type: 'array'; items: JsonSchema; description?: string }
  | { anyOf: JsonSchema[]; description?: string };

/** A UUID as the database returns it: lowercase, hyphenated. Anything else is refused. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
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
    case 'string':
      if (typeof value !== 'string') return `${path} must be a string`;
      if (schema.enum && !schema.enum.includes(value)) return `${path} must be one of ${schema.enum.join(', ')}`;
      return schema.format === 'uuid' && !isUuid(value) ? `${path} must be an id from a tool result` : null;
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
