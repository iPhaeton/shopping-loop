import type { Tool } from '../tool/types.ts';
import { FIND_INTRO, FIND_TOOL } from './constants.ts';
import type { Deferred, FindInput, Found } from './types.ts';

/**
 * Deferred tools (task 53). Every request's `tools` is the same for the whole conversation: the core
 * (`CORE`), `find_tools` and `call_tool`. The other tools' definitions enter the conversation as
 * `find_tools`' result, and the model calls one through `call_tool`, which the loop unwraps (`unwrap`
 * in `tools/index.ts`). One mechanism on every provider (the owner's decision 1, 2026-12-02): adding a
 * loaded tool to `tools` would rewrite the cached prefix and drop Haiku 5.5's preserved thinking at
 * every load, and Anthropic's own `defer_loading` is Anthropic's alone.
 *
 * `find_tools` is built from the deferred tools the registry hands in, so this folder never imports
 * the registry. Its catalogue — one `- name: summary` line per tool, in registry order — is generated,
 * never written by hand. A loaded tool stays loaded for the rest of the conversation: nothing unloads.
 */
export function findTools(deferred: readonly Deferred[]): Tool<FindInput> {
  return {
    spec: {
      name: FIND_TOOL,
      strict: false,
      description: [FIND_INTRO, ...deferred.map(({ spec, summary }) => `- ${spec.name}: ${summary}`)].join('\n'),
      inputSchema: {
        type: 'object',
        properties: {
          names: {
            type: 'array',
            items: { type: 'string', enum: deferred.map(({ spec }) => spec.name) },
            description: 'The tools to load, by their names in the list above.',
          },
        },
        required: ['names'],
        additionalProperties: false,
      },
    },
    check: ({ names }) => (names.length === 0 ? 'names must name at least one tool' : null),
    run: ({ names }, context) =>
      Promise.resolve({ content: { tools: load(names, deferred, context.loaded) }, wrote: false }),
  };
}

/**
 * Each name's answer, in order: a tool not loaded yet gives its definition and joins `loaded`; one
 * already loaded, earlier or by this same call naming it twice, gives `already_loaded`.
 */
function load(names: string[], deferred: readonly Deferred[], loaded: string[]): Found[] {
  return names.map((name): Found => {
    if (loaded.includes(name)) return { name, status: 'already_loaded' };
    // `resolve` has held each name to the schema's enum, which is exactly the deferred names.
    const { spec } = deferred.find((tool) => tool.spec.name === name)!;
    loaded.push(name);
    return { name, description: spec.description, inputSchema: spec.inputSchema };
  });
}
