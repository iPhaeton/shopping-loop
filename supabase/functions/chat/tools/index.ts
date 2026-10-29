import type { ToolCall, ToolResult, ToolSpec } from '../adapters/types.ts';
import { getAccount, setNameTool } from './account.ts';
import {
  deleteAccount,
  openScreen,
  openSitePage,
  setSort,
  setTheme,
  signOut,
  signOutEverywhere,
} from './device.ts';
import { addItems, listItems, renameItemTool, setItemsDeleted, setItemsDone } from './items.ts';
import { createList, listLists, renameListTool, setListDeletedTool } from './lists.ts';
import { answerInvitation, listBlockedPeople, listNotifications, unblockPerson } from './notifications.ts';
import { SessionRevoked } from './outcome.ts';
import {
  findPeople,
  invite,
  leaveListTool,
  listMembers,
  removeMemberTool,
  setMemberRoleTool,
  withdrawInvitationTool,
} from './people.ts';
import { validate } from './schema.ts';
import type { Tool, ToolContext } from './tool.ts';

/**
 * Every tool the model may call, in one fixed order. The order is part of the cached prompt prefix
 * and of `promptVersion()`, so changing it, or any tool's description or schema, ends every open
 * conversation (`conversation_outdated`). Only these custom tools: no server tools, no MCP (D3).
 *
 * Together they are every action the signed-in UI offers (D4), and **every one runs at once** (D6):
 * remove a member, leave a list, withdraw an invitation, block, sign out everywhere and delete the
 * account included, which the UI confirms first. That is deliberate until step 6, so step 4 measures
 * prompt injection with no guard in the way; step 6 puts confirmation cards in front of those six
 * and of invite and role change.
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
  listMembers,
  findPeople,
  invite,
  setMemberRoleTool,
  removeMemberTool,
  leaveListTool,
  withdrawInvitationTool,
  listNotifications,
  answerInvitation,
  listBlockedPeople,
  unblockPerson,
  getAccount,
  setNameTool,
  setTheme,
  setSort,
  openScreen,
  openSitePage,
  signOut,
  signOutEverywhere,
  deleteAccount,
];

export function toolSpecs(): ToolSpec[] {
  return TOOLS.map(({ spec }) => spec);
}

/** A device action for the app to apply, as the `action` event carries it, and whether it ends the turn. */
export type DeviceAction = { id: string; name: string; args: unknown; endsTurn: boolean };

export type Ran = { result: ToolResult; wrote: boolean; action?: DeviceAction };

/**
 * Runs one call, after checking its input against the tool's own schema and limits whatever
 * `strict` promised. An unknown tool, an invalid input or an unexpected failure becomes an error
 * result the model can read, never a thrown error — except `SessionRevoked`, which ends the turn.
 *
 * A device tool runs nothing: it hands back the call as an `action`, its arguments exactly as the
 * model gave them, for the loop to send.
 */
export async function runTool(call: ToolCall, context: ToolContext): Promise<Ran> {
  const error = (content: unknown) => ({ result: { callId: call.id, content, isError: true }, wrote: false });

  const problem = problemOf(call);
  if (problem) return error(problem);
  const tool = TOOLS.find(({ spec }) => spec.name === call.name)!;

  try {
    const output = await tool.run(call.input, context);
    const result = { callId: call.id, content: output.content, isError: output.isError ?? false };
    if (!output.device) return { result, wrote: output.wrote };
    const action = { id: call.id, name: call.name, args: call.input, endsTurn: output.device.endsTurn };
    return { result, wrote: false, action };
  } catch (failure) {
    if (failure instanceof SessionRevoked) throw failure;
    console.error(`chat tool ${call.name}: ${(failure as Error)?.name ?? 'error'}`);
    return error({ error: 'failed', message: 'The tool failed unexpectedly.' });
  }
}

/**
 * Why a call cannot run — no tool by its name, or an input its schema or limits refuse — as the
 * error result the model reads, or `null` when it can. The loop marks such a call's `status` event
 * `invalid`, so the eval can count the calls a model got wrong (task 36 step 4).
 */
export function problemOf(call: ToolCall): { error: 'unknown_tool' | 'invalid_input'; message: string } | null {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  if (!tool) return { error: 'unknown_tool', message: `There is no tool named ${call.name}.` };
  const problem = validate(call.input, tool.spec.inputSchema) ?? tool.check?.(call.input) ?? null;
  return problem ? { error: 'invalid_input', message: problem } : null;
}
