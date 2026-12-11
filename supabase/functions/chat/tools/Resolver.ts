import { lookUpFirst } from './cards/index.ts';
import { READ_WITH } from './handles/constants.ts';
import { swapText } from './handles/index.ts';
import type { HandleStore, Letter } from './handles/types.ts';
import { handleLetter, validate } from './schema/index.ts';
import type { JsonSchema } from './schema/types.ts';
import type { Tool } from './tool/types.ts';
import type { Refusal } from './types.ts';

/**
 * Walks a schema-valid input beside its schema, turning each handle into what it stands for, and
 * keeps the first id problem and the first text problem: an id's comes first (`resolve`, step 2).
 * `markedText` (step 7b, design point 8) records whether any handle swapped into a text argument was
 * marked: the four calls that write text into a list then wait for a card.
 */
export class Resolver {
  idProblem: Refusal | null = null;
  textProblem: Refusal | null = null;
  markedText = false;

  // deno-lint-ignore no-explicit-any
  constructor(private readonly tool: Tool<any>, private readonly handles: HandleStore) {}

  value(value: unknown, schema: JsonSchema, path: string): unknown {
    if ('anyOf' in schema) {
      const option = schema.anyOf.find((each) => validate(value, each) === null) ?? schema.anyOf[0];
      return this.value(value, option, path);
    }
    switch (schema.type) {
      case 'string':
        return this.string(value as string, schema, path);
      case 'array':
        return (value as unknown[]).map((each, index) => this.value(each, schema.items, `${path}[${index}]`));
      case 'object':
        if (!('properties' in schema)) return value;
        return Object.fromEntries(
          Object.entries(value as Record<string, unknown>).map(([key, each]) => [
            key,
            this.value(each, schema.properties[key], `${path}.${key}`),
          ])
        );
      default:
        return value;
    }
  }

  private string(value: string, schema: JsonSchema, path: string): unknown {
    const letter = handleLetter(schema);
    if (letter) return this.id(value, letter);
    if ('enum' in schema && schema.enum) return value;

    const swapped = swapText(value, this.handles);
    if ('text' in swapped) {
      this.markedText ||= swapped.marked;
      return swapped.text;
    }
    this.textProblem ??=
      swapped.code === 'invalid_input'
        ? {
            content: {
              error: 'invalid_input',
              message: `${path} holds ${swapped.handle}: an invitation or next handle stands for no text`,
            },
            isError: true,
            invalid: true,
          }
        : this.lookUp(swapped.letter);
    return value;
  }

  private id(handle: string, letter: Letter): unknown {
    const entry = this.handles.entry(handle);
    if (!entry) {
      this.idProblem ??= this.lookUp(letter);
      return handle;
    }
    if (entry.kind === 'page') {
      const { stream, at, id, part } = entry;
      return part === undefined ? { stream, at, id } : { stream, at, id, part };
    }
    // An id schema's pattern names a row's letter, so an answer or a row text never gets here.
    return 'id' in entry ? entry.id : handle;
  }

  /** A handle the chat no longer knows: read it again, with this tool's read for its kind. */
  private lookUp(letter: Letter): Refusal {
    const tool = this.tool.lookUp?.[letter] ?? READ_WITH[letter] ?? this.tool.spec.name;
    return { content: lookUpFirst(tool), isError: false, invalid: false };
  }
}
