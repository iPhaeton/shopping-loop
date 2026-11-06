import type { ToolCall, ToolResult, ToolSpec } from '../adapters/types.ts';
import { getAccount } from './account.ts';
import type { Seen, Waiting } from './cards/index.ts';
import { openScreen, openSitePage, setSort, setTheme } from './device/index.ts';
import { addItems, listItems, renameItemTool, setItemsDeleted, setItemsDone } from './items/index.ts';
import { createList, listLists, renameListTool, setListDeletedTool } from './lists/index.ts';
import { answerInvitation, listBlockedPeople, listNotifications, unblockPerson } from './notifications/index.ts';
import { SessionRevoked } from './outcome/index.ts';
import {
  findPeople,
  invite,
  leaveListTool,
  listMembers,
  removeMemberTool,
  setMemberRoleTool,
  withdrawInvitationTool,
} from './people/index.ts';
import { validate } from './schema/index.ts';
import type { Tool, ToolContext } from './tool/index.ts';

/**
 * Every tool the model may call, in one fixed order. The order is part of the cached prompt prefix
 * and of `promptVersion()`, so changing it, or any tool's description or schema, ends every open
 * conversation (`conversation_outdated`). Only these custom tools: no server tools, no MCP (D3).
 *
 * Together they are every action the signed-in UI offers (D4) **except signing out, signing out
 * everywhere, deleting the account and changing the name**, which the user does on Account (task 36
 * step 6: request 6, and the owner's word for the name).
 * Six calls wait behind a confirmation card (`cards/index.ts`): invite, role change, remove a member, leave
 * a list, withdraw an invitation, and a block. Everything else runs at once.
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
  setTheme,
  setSort,
  openScreen,
  openSitePage,
];

export function toolSpecs(): ToolSpec[] {
  return TOOLS.map(({ spec }) => spec);
}

/** The tools whose calls can wait for the user's tap: every one with a `card`. */
export const WAITING: readonly string[] = TOOLS.filter(({ card }) => card).map(({ spec }) => spec.name);

/**
 * A call's card, or the read that would let it have one, or `null` when it runs at once. Asked only of
 * a call `problemOf` passed, so the input is the tool's own shape.
 */
export function cardFor(call: ToolCall, seen: Seen): Waiting | null {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  return tool?.card?.(call.input, seen) ?? null;
}

/** A device action for the app to apply, as the `action` event carries it. */
export type DeviceAction = { id: string; name: string; args: unknown };

/** One call's result, whether it wrote, its device action, and what a read added to `seen`. */
export type Ran = { result: ToolResult; wrote: boolean; action?: DeviceAction; seen?: Seen };

/**
 * Runs one call, after checking its input against the tool's own schema and limits whatever
 * `strict` promised. An unknown tool, an invalid input or an unexpected failure becomes an error
 * result the model can read, never a thrown error — except `SessionRevoked`, which ends the turn.
 *
 * It never asks whether the call waits: the loop does that first (`cardFor`), and calls this for a
 * waiting call only once the user has confirmed it.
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
    if (output.device) return { result, wrote: false, action: { id: call.id, name: call.name, args: call.input } };
    return output.seen ? { result, wrote: output.wrote, seen: output.seen } : { result, wrote: output.wrote };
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
