export type JsonSchema =
  | {
      type: 'object';
      properties: Record<string, JsonSchema>;
      required: string[];
      additionalProperties: false;
      description?: string;
    }
  /** `pattern`: a handle of one kind (`HANDLE_PATTERN` in `tools/handles/constants.ts`), never a real id. */
  | { type: 'string'; pattern?: string; enum?: readonly string[]; description?: string }
  | { type: 'boolean'; description?: string }
  | { type: 'null' }
  | { type: 'array'; items: JsonSchema; description?: string }
  | { anyOf: JsonSchema[]; description?: string };
