export type JsonSchema =
  | {
      type: 'object';
      properties: Record<string, JsonSchema>;
      required: string[];
      additionalProperties: false;
      description?: string;
    }
  /**
   * Task 53: an object of any shape, `call_tool`'s `input` alone. `validate` reads one only when
   * `unwrap` checks a `call_tool` call's own input; `Resolver` never walks one, since a call is
   * unwrapped before it is resolved.
   */
  | { type: 'object'; description?: string }
  /** `pattern`: a handle of one kind (`HANDLE_PATTERN` in `tools/handles/constants.ts`), never a real id. */
  | { type: 'string'; pattern?: string; enum?: readonly string[]; description?: string }
  | { type: 'boolean'; description?: string }
  /** Only in the quarantined model's answer (step 7b): its row numbers. No tool input takes one. */
  | { type: 'integer'; description?: string }
  | { type: 'null' }
  | { type: 'array'; items: JsonSchema; description?: string }
  | { anyOf: JsonSchema[]; description?: string };
