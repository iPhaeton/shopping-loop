import type { ToolCall, ToolResult, ToolSpec } from '../adapters/types.ts';
import { addItems, listItems, renameItemTool, setItemsDeleted, setItemsDone } from './items.ts';
import { createList, listLists, renameListTool, setListDeletedTool } from './lists.ts';
import { SessionRevoked } from './outcome.ts';
import { validate } from './schema.ts';
import type { Tool, ToolContext } from './tool.ts';

/**
 * Every tool the model may call, in one fixed order. The order is part of the cached prompt prefix
 * and of `promptVersion()`, so changing it, or any tool's description or schema, ends every open
 * conversation (`conversation_outdated`). Only these custom tools: no server tools, no MCP (D3).
 */
// deno-lint-ignore no-explicit-any
const TOOLS: Tool<any>[] = [
  listLists,
  listItems,
  createList,
  renameListTool,
  setListDeletedTool,
  addItems,
  renameItemTool,
  setItemsDone,
  setItemsDeleted,
];

export function toolSpecs(): ToolSpec[] {
  return TOOLS.map(({ spec }) => spec);
}

/**
 * Runs one call, after checking its input against the tool's own schema and limits whatever
 * `strict` promised. An unknown tool, an invalid input or an unexpected failure becomes an error
 * result the model can read, never a thrown error — except `SessionRevoked`, which ends the turn.
 */
export async function runTool(call: ToolCall, context: ToolContext): Promise<{ result: ToolResult; wrote: boolean }> {
  const error = (content: unknown) => ({ result: { callId: call.id, content, isError: true }, wrote: false });

  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  if (!tool) return error({ error: 'unknown_tool', message: `There is no tool named ${call.name}.` });

  const problem = validate(call.input, tool.spec.inputSchema) ?? tool.check?.(call.input) ?? null;
  if (problem) return error({ error: 'invalid_input', message: problem });

  try {
    const output = await tool.run(call.input, context);
    return { result: { callId: call.id, content: output.content, isError: output.isError ?? false }, wrote: output.wrote };
  } catch (failure) {
    if (failure instanceof SessionRevoked) throw failure;
    console.error(`chat tool ${call.name}: ${(failure as Error)?.name ?? 'error'}`);
    return error({ error: 'failed', message: 'The tool failed unexpectedly.' });
  }
}
