import type { ToolSpec } from '../../adapters/types.ts';

/** The tool that loads a deferred tool's definition into the conversation (task 53). */
export const FIND_TOOL = 'find_tools';

/** The tool a loaded deferred tool is called through (task 53): the loop unwraps it (`unwrap`). */
export const CALL_TOOL = 'call_tool';

/**
 * The core tools, the five every request carries in `tools` (task 53, the owner's decision 3,
 * 2026-12-02); the other 25 are deferred. There is no real usage data behind the choice — the chat
 * runs only locally and on staging, and the server logs no tool names — so it came from eval counts:
 * in the widest run (86 cases, 2026-11-27) `list_lists` was called in 50 cases, `list_items` in 42,
 * `ask_quarantined_model` in 21 and `add_items` in 16, every other tool in 10 or fewer; `offer_choice`
 * is the ambiguity path for every kind of row. Changing it is the owner's call.
 */
export const CORE: readonly string[] = ['list_lists', 'list_items', 'add_items', 'ask_quarantined_model', 'offer_choice'];

/**
 * `find_tools`' description before its catalogue, which `findTools` generates from the registry. The
 * same-message rule is spelled out (owner, 2026-12-03, task 53 step 2): in the first paid run 9 of the
 * 56 runs that loaded a tool called it in the same message as its `find_tools`, and each paid a retry.
 * The never-changes sentence (owner, 2026-12-07, task 53 step 3) replaced "Call it in your next
 * message; it stays loaded …": in 100 runs of five cases that load two or three tools, 81 loaded a tool
 * again, one name at a time, 174 times, as if a load lasted one message. `unwrap` refuses a repeat.
 */
export const FIND_INTRO =
  "Loads tools that are not in your tool list, by name, and returns each one's description and input schema. " +
  'Wait for this result before you call a tool it loads: a call_tool in the same message as the find_tools ' +
  "that loads its tool is refused. A tool's definition never changes: once loaded, it stays valid for the " +
  'whole conversation, so call it with call_tool whenever you need it and never load it again. ' +
  '`names` may name several. The deferred tools:';

/**
 * `call_tool`: a spec only. No tool runs under this name: the loop unwraps each call into the tool it
 * names (`unwrap` in `tools/index.ts`), and that tool's result answers it, under the same id. `input`
 * is the one open object any schema declares.
 */
export const CALL_TOOL_SPEC: ToolSpec = {
  name: CALL_TOOL,
  strict: false,
  description:
    'Calls a tool that find_tools loaded. `name`: its name. `input`: exactly what its input schema asks ' +
    "for. Returns that tool's result. A tool in your own tool list is called directly.",
  inputSchema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: "The loaded tool's name." },
      input: { type: 'object', description: "The loaded tool's input, as its input schema asks for it." },
    },
    required: ['name', 'input'],
    additionalProperties: false,
  },
};
