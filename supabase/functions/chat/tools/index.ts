import type { ToolCall, ToolSpec } from '../adapters/types.ts';
import { getAccount } from './account.ts';
import type { Waiting } from './cards/types.ts';
import { offerChoice } from './choose/index.ts';
import { openScreen, openSitePage, setSort, setTheme } from './device/index.ts';
import { HANDLE } from './handles/constants.ts';
import { MarkingStore } from './handles/MarkingStore.ts';
import type { HandleStore } from './handles/types.ts';
import { addItems, listItems, renameItemTool, setItemsDeleted, setItemsDone } from './items/index.ts';
import { createList, listLists, renameListTool, setListDeletedTool } from './lists/index.ts';
import { findItemsByNoteTool, readNotes, setItemNoteTool } from './notes/index.ts';
import { answerInvitation, listBlockedPeople, listNotifications, unblockPerson } from './notifications/index.ts';
import { SessionRevoked } from './outcome/SessionRevoked.ts';
import {
  findPeople,
  invite,
  leaveListTool,
  listMembers,
  removeMemberTool,
  setMemberRoleTool,
  withdrawInvitationTool,
} from './people/index.ts';
import { askQuarantinedModel } from './quarantined/index.ts';
import { Resolver } from './Resolver.ts';
import { validate } from './schema/index.ts';
import type { Tool, ToolContext } from './tool/types.ts';
import type { Ran, Resolution, Resolved } from './types.ts';

/**
 * Every tool the model may call, in one fixed order. The order is part of the cached prompt prefix
 * and of `promptVersion()`, so changing it, or any tool's description or schema, ends every open
 * conversation (`conversation_outdated`). Only these custom tools: no server tools, no MCP (D3).
 *
 * Together they are every action the signed-in UI offers (D4) **except signing out, signing out
 * everywhere, deleting the account and changing the name**, which the user does on Account (task 36
 * step 6: request 6, and the owner's word for the name).
 * Six calls wait behind a confirmation card (`cards/index.ts`): invite, role change, remove a member, leave
 * a list, withdraw an invitation, and a block. Since step 7b eight more wait when a mark says so:
 * binning items or a list, accepting an invitation, unblocking, and the four calls that write text
 * into a list; since task 49 step 4, a ninth, `set_item_note`. Everything else runs at once.
 *
 * Task 49 step 4's three note tools follow the item tools: `read_notes` and `find_items_by_note`
 * (reads) and `set_item_note` (a strict write).
 *
 * `ask_quarantined_model` (step 7b) is the one tool that calls the quarantined model. It sits before
 * the device tools, and so does `offer_choice` (step 7c, design point 11), whose call always waits on
 * a choose card: the user picks one of the rows the model offers, or none.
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
  readNotes,
  findItemsByNoteTool,
  setItemNoteTool,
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
  askQuarantinedModel,
  offerChoice,
  setTheme,
  setSort,
  openScreen,
  openSitePage,
];

export function toolSpecs(): ToolSpec[] {
  return TOOLS.map(({ spec }) => spec);
}

/** The tools whose calls can wait for the user's tap: every one with a `card`, `offer_choice` included. */
export const WAITING: readonly string[] = TOOLS.filter(({ card }) => card).map(({ spec }) => spec.name);

/**
 * A call's arguments made real (task 36 step 7a, design point 8): one function, so the card check and
 * the run see the same input. In order:
 *
 * 1. **The schema check**, on the model's own input: no tool by that name is `unknown_tool`, and an
 *    input the schema refuses is `invalid_input`. An id property takes the handle pattern of its kind,
 *    so a raw UUID or a handle of another kind is refused here: the main model never has an id.
 * 2. **Id arguments** take one handle each and become its real id; `after` becomes its page's keyset.
 *    A handle the map doesn't hold, never read or dropped since, is `look_up_first`, naming the read
 *    that gives it again.
 * 3. **Text arguments** (a title, a name, a query) have every handle swapped in one pass
 *    (`swapText`): a list, item, person or email handle becomes its name, an invitation or page handle
 *    is `invalid_input`, and an unknown one `look_up_first`.
 * 4. **The tool's own `check`**, on the swapped input: not blank, and a name or title at most 100
 *    characters once its handles are names (design point 10).
 *
 * Step 7b: `markedText` records whether a text argument held a marked handle, which makes the four
 * calls that write text into a list wait for a card (design point 8), and `set_item_note` since task 49
 * step 4. `ask_quarantined_model` keeps
 * its handles (`Tool.keepsHandles`): it turns them into the quarantined model's row numbers itself.
 *
 * The tools themselves take real ids and real text, as before. A paused call keeps the model's input
 * in `pending` and is resolved again when the user confirms it.
 */
export function resolve(call: ToolCall, handles: HandleStore): Resolution {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  if (!tool) return refused(call, { error: 'unknown_tool', message: `There is no tool named ${call.name}.` });
  const problem = validate(call.input, tool.spec.inputSchema);
  if (problem) return refused(call, { error: 'invalid_input', message: problem });

  let input = call.input;
  let markedText = false;
  if (!tool.keepsHandles) {
    const resolver = new Resolver(tool, handles);
    input = resolver.value(call.input, tool.spec.inputSchema, 'input');
    const failed = resolver.idProblem ?? resolver.textProblem;
    if (failed) return { ok: false, call, ...failed };
    markedText = resolver.markedText;
  }

  const checked = tool.check?.(input) ?? null;
  if (checked) return refused(call, { error: 'invalid_input', message: checked });
  return { ok: true, call, input, markedText };
}

/**
 * A resolved call's card, or the read that would let it have one, or `null` when it runs at once.
 * The card names its targets from the map (`cards/index.ts`), and a step 7b card waits only on a mark.
 */
export function cardFor({ call, input, markedText }: Resolved, handles: HandleStore): Waiting | null {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  return tool?.card?.(input, handles, { text: markedText }) ?? null;
}

/**
 * Runs one resolved call. An unexpected failure becomes an error result the model can read, never a
 * thrown error — except `SessionRevoked`, which ends the turn.
 *
 * It never asks whether the call waits: the loop does that first (`cardFor`), and calls this for a
 * waiting call only once the user has confirmed it.
 *
 * A device tool runs nothing: it hands back the call as an `action` for the loop to send, with its
 * arguments resolved, so the app gets a list's real id, never its handle.
 *
 * **It spreads marks** (step 7b, design point 4): when any handle in the model's input is marked — an
 * id, a handle inside text, a `next` — the tool gets a view of the map that marks every handle its
 * output mints or reuses.
 */
export async function runTool({ call, input }: Resolved, context: ToolContext): Promise<Ran> {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name)!;
  const marked = handlesIn(call.input).some((handle) => context.handles.entry(handle)?.marked === true);
  const handles = marked ? new MarkingStore(context.handles) : context.handles;

  try {
    const output = await tool.run(input, { ...context, handles }, call.input);
    const result = { callId: call.id, content: output.content, isError: output.isError ?? false };
    if (output.device) return { result, wrote: false, action: { id: call.id, name: call.name, args: input } };
    return { result, wrote: output.wrote };
  } catch (failure) {
    if (failure instanceof SessionRevoked) throw failure;
    console.error(`chat tool ${call.name}: ${(failure as Error)?.name ?? 'error'}`);
    return {
      result: { callId: call.id, content: { error: 'failed', message: 'The tool failed unexpectedly.' }, isError: true },
      wrote: false,
    };
  }
}

/** Every handle anywhere in a call's input: ids, handles inside text, and `next`. */
function handlesIn(input: unknown): string[] {
  return [...JSON.stringify(input ?? null).matchAll(HANDLE)].map(([handle]) => handle);
}

/** A call the model got wrong: no such tool, or an input refused. Its `status` event says so. */
function refused(call: ToolCall, content: { error: 'unknown_tool' | 'invalid_input'; message: string }): Resolution {
  return { ok: false, call, content, isError: true, invalid: true };
}
