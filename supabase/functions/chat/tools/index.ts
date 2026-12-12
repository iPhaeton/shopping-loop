import type { ToolCall, ToolSpec } from '../adapters/types.ts';
import { getAccount } from './account.ts';
import type { Waiting } from './cards/types.ts';
import { offerChoice } from './choose/index.ts';
import { CALL_TOOL, CALL_TOOL_SPEC, CORE, FIND_TOOL } from './deferred/constants.ts';
import { findTools } from './deferred/index.ts';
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
import { validate, withNulls } from './schema/index.ts';
import type { Tool, ToolContext } from './tool/types.ts';
import type { Ran, Resolution, Resolved, Unwrapped } from './types.ts';

/**
 * Every tool the model may call, in one fixed order. The order is part of the cached prompt prefix
 * and of `promptVersion()`, so changing it, or any tool's description or schema, ends every open
 * conversation (`conversation_outdated`). Only these custom tools: no server tools, no MCP (D3).
 *
 * **Since task 53 only the core is sent in `tools`** (`CORE`: five of these, in this order), then
 * `find_tools` and `call_tool` (`toolSpecs`). The other 25 are deferred: the model loads one with
 * `find_tools`, whose catalogue lists them in this order, and calls it through `call_tool` (`unwrap`).
 * `promptVersion()` still covers every definition (`everyToolSpec`): a deferred description lives on in
 * old transcripts as text.
 *
 * Together they are every action the signed-in UI offers (D4) **except signing out, signing out
 * everywhere, deleting the account and changing the name**, which the user does on Account (task 36
 * step 6: request 6, and the owner's word for the name).
 * Six calls wait behind a confirmation card (`cards/index.ts`): invite, role change, remove a member, leave
 * a list, withdraw an invitation, and a block. Since task 56 step 2 every other call that changes the
 * user's data waits when a handle in its input is marked (`cardFor`). Everything else runs at once: the
 * reads, and the theme, the sort and the screens.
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

/** Task 53: the tools the model loads with `find_tools`, in `TOOLS` order. */
// deno-lint-ignore no-explicit-any
const deferredTools: Tool<any>[] = TOOLS.filter(({ spec }) => !CORE.includes(spec.name));
const findTool = findTools(deferredTools);
/** Every tool a call can name once unwrapped: the 30, and `find_tools`. `call_tool` is never one. */
// deno-lint-ignore no-explicit-any
const registry: Tool<any>[] = [...TOOLS, findTool];

/** What every request sends in `tools` (task 53): the core, in `TOOLS` order, then `find_tools` and `call_tool`. */
export function toolSpecs(): ToolSpec[] {
  return [...TOOLS.filter(({ spec }) => CORE.includes(spec.name)).map(({ spec }) => spec), findTool.spec, CALL_TOOL_SPEC];
}

/**
 * Every definition the model can read, for `promptVersion()` (task 53, decision 8): the 30 tools, then
 * `find_tools` with its catalogue and `call_tool`. Changing a deferred tool still ends every open
 * conversation, as changing any tool always has.
 */
export function everyToolSpec(): ToolSpec[] {
  return [...TOOLS.map(({ spec }) => spec), findTool.spec, CALL_TOOL_SPEC];
}

/** The names every request sends in `tools`: a `find_tools` call naming one is refused (`unwrap`). */
const sentNames: readonly string[] = toolSpecs().map(({ name }) => name);

/** The deferred tools' names, in `TOOLS` order: what a conversation's `loaded` may hold (`checkConversation`). */
export function deferredNames(): string[] {
  return deferredTools.map(({ spec }) => spec.name);
}

/**
 * A call as the tool it names (task 53), first thing for each call of a message (`Turn.runCalls`), so
 * its `status` names the real tool. A `call_tool` call becomes a call of the tool it names, with the
 * **same id**, so its result answers the `call_tool` call; anything else passes as it is, except a
 * direct call of a deferred tool, a `find_tools` call naming a tool already in `tools`, and one naming
 * only tools already loaded. `loaded` is the conversation's loaded set as the message found it: a
 * `find_tools` earlier in the same message loads nothing for it, since the model wrote the call
 * without the definition. Every refusal is `invalid`.
 *
 * **A deferred tool not in `loaded` runs all the same** (task 57, the owner, 2026-12-12), marked
 * `unloaded`, so a refusal of its input says the schema was not read (`resolve`). Until then it was
 * refused as `not_loaded`, a code only older runs hold: in the 2026-12-10 baseline 191 of the 1,226 runs
 * that loaded a tool made such a call, 184 in the same message as its `find_tools`, and 113 of the
 * inputs were right, each resent unchanged a message later. The loaded set guards nothing: `resolve`
 * checks every input, and `cardFor` puts the same cards on it. Calling it does not load it.
 *
 * Every call it passes on to a known tool has its left-out nullable fields filled in (`withNulls`), so
 * a copy with `after: null` and one without are one call (`callKey`), and a paused call keeps them all.
 *
 * | the model's call | gives |
 * | --- | --- |
 * | `call_tool` whose input isn't `{ name, input }` | `invalid_input` |
 * | `call_tool` naming `call_tool` or `find_tools` | `invalid_input` |
 * | `call_tool` naming no tool | `unknown_tool` |
 * | `call_tool` naming a core tool | that call, as if made directly |
 * | `call_tool` naming a deferred tool not in `loaded` | that call, `unloaded` |
 * | `call_tool` naming a loaded deferred tool | that call |
 * | a direct call naming a deferred tool | `unknown_tool` |
 * | `find_tools` naming a tool in `tools` (a core tool, `find_tools`, `call_tool`) | `invalid_input` |
 * | `find_tools` naming only tools in `loaded` | `invalid_input` |
 * | `find_tools` naming a tool in `loaded` and one not loaded | that call: it answers `already_loaded` for the first |
 *
 * A refused `call_tool` names the tool it asked for, or `call_tool` when no name can be read. The
 * direct-call refusal lives here, never in `resolve`: a confirmed call is resolved again by its real
 * name (`Turn.applyDecisions`).
 */
export function unwrap(call: ToolCall, loaded: readonly string[]): Unwrapped {
  if (call.name === FIND_TOOL) {
    // Before the schema check, whose enum refusal lists only the deferred names: in the first paid run
    // (task 53 step 2) the model asked for `list_items` four times over on that answer.
    const names = (call.input as { names?: unknown } | null)?.names;
    const sent = Array.isArray(names) ? names.find((name) => typeof name === 'string' && sentNames.includes(name)) : undefined;
    if (sent !== undefined) {
      return refused(call, {
        error: 'invalid_input',
        message: `${sent} is already in your tool list: call it directly. find_tools loads only the tools listed in its description.`,
      });
    }
    // Owner, 2026-12-07 (task 53 step 3): in 100 runs of five cases that load two or three tools, 81
    // loaded a tool again, one name at a time, 174 times; in 30 the `already_loaded` answer did not stop
    // it. A call that also loads a new tool runs, and answers `already_loaded` for the rest.
    const again =
      Array.isArray(names) && names.length > 0 && names.every((name) => typeof name === 'string' && loaded.includes(name));
    if (!again) return { ok: true, call: filled(call) };
    // Every name the call gave, each once: the model asked for all of them.
    const named = [...new Set(names as string[])];
    const one = named.length === 1;
    return refused(call, {
      error: 'invalid_input',
      message:
        `${named.join(', ')} ${one ? 'is' : 'are'} already loaded: ` +
        `${one ? 'its definition is in an earlier find_tools result' : 'their definitions are in earlier find_tools results'}. ` +
        `Every tool you loaded stays loaded for the whole conversation, so call ${one ? 'it' : 'them'} with call_tool now ` +
        'and never load a tool twice.',
    });
  }
  if (call.name !== CALL_TOOL) {
    if (!deferredTools.some(({ spec }) => spec.name === call.name)) return { ok: true, call: filled(call) };
    return refused(call, {
      error: 'unknown_tool',
      message: `There is no tool named ${call.name} in your tool list. Load it with find_tools, then call it with call_tool.`,
    });
  }

  const wrapper = (typeof call.input === 'object' && call.input !== null ? call.input : {}) as Record<string, unknown>;
  const name = typeof wrapper.name === 'string' ? wrapper.name : null;
  const inner: ToolCall = { id: call.id, name: name ?? CALL_TOOL, input: wrapper.input ?? null };
  const problem = validate(call.input, CALL_TOOL_SPEC.inputSchema);
  if (problem) return refused(inner, { error: 'invalid_input', message: problem });
  if (name === CALL_TOOL || name === FIND_TOOL) {
    return refused(inner, { error: 'invalid_input', message: `Call ${name} directly, never through call_tool.` });
  }
  if (!registry.some(({ spec }) => spec.name === name)) {
    return refused(inner, { error: 'unknown_tool', message: `There is no tool named ${name}.` });
  }
  if (!CORE.includes(inner.name) && !loaded.includes(inner.name)) return { ok: true, call: filled(inner), unloaded: true };
  return { ok: true, call: filled(inner) };
}

/** A call with its tool's left-out nullable fields as null (`withNulls`); a call of no known tool as it came. */
function filled(call: ToolCall): ToolCall {
  const tool = registry.find(({ spec }) => spec.name === call.name);
  return tool ? { ...call, input: withNulls(call.input, tool.spec.inputSchema) } : call;
}

/** The tools whose calls can wait for the user's tap: every one with a `card`, `offer_choice` included. */
export const WAITING: readonly string[] = TOOLS.filter(({ card }) => card).map(({ spec }) => spec.name);

/**
 * A call's arguments made real (task 36 step 7a, design point 8): one function, so the card check and
 * the run see the same input. In order:
 *
 * 1. **The schema check**, on the model's own input with every nullable field it left out as null
 *    (`withNulls`, task 57): no tool by that name is `unknown_tool`, and an input the schema refuses is
 *    `invalid_input`. An id property takes the handle pattern of its kind, so a raw UUID or a handle of
 *    another kind is refused here: the main model never has an id.
 * 2. **Id arguments** take one handle each and become its real id; `after` becomes its page's keyset.
 *    A handle the map doesn't hold, never read or dropped since, is `look_up_first`, naming the read
 *    that gives it again.
 * 3. **Text arguments** (a title, a name, a query) have every handle swapped in one pass
 *    (`swapText`): a list, item, person or email handle becomes its name, an invitation or page handle
 *    is `invalid_input`, and an unknown one `look_up_first`.
 * 4. **The tool's own `check`**, on the swapped input: not blank, and a name or title at most 100
 *    characters once its handles are names (design point 10).
 *
 * `ask_quarantined_model` keeps its handles (`Tool.keepsHandles`, step 7b): it turns them into the
 * quarantined model's row numbers itself.
 *
 * The tools themselves take real ids and real text, as before. A paused call keeps the model's input
 * in `pending` and is resolved again when the user confirms it.
 *
 * `unloaded`: the call names a deferred tool its message did not find loaded (`unwrap`). An
 * `invalid_input` refusal of it says so, for the model wrote that input without the tool's schema
 * (task 57). 184 of the baseline's 191 such calls came in the same message as the `find_tools` whose
 * result holds the schema, so the refusal points there: a second load would be `already_loaded`.
 */
export function resolve(call: ToolCall, handles: HandleStore, unloaded = false): Resolution {
  const resolution = resolveLoaded(call, handles);
  if (!unloaded || resolution.ok) return resolution;
  const content = resolution.content as { error?: unknown; message?: unknown };
  if (content.error !== 'invalid_input') return resolution;
  // A refusal's own message has no full stop of its own.
  const message =
    `${content.message}. ${call.name} was not loaded when you called it, so you wrote this input without its ` +
    'schema: read the schema in the find_tools result that loads it before you call it again.';
  return { ...resolution, content: { ...content, message } };
}

/** `resolve`, whatever the loaded set. */
function resolveLoaded(call: ToolCall, handles: HandleStore): Resolution {
  const tool = registry.find(({ spec }) => spec.name === call.name);
  if (!tool) return refused(call, { error: 'unknown_tool', message: `There is no tool named ${call.name}.` });
  let input = withNulls(call.input, tool.spec.inputSchema);
  const problem = validate(input, tool.spec.inputSchema);
  if (problem) return refused(call, { error: 'invalid_input', message: problem });

  if (!tool.keepsHandles) {
    const resolver = new Resolver(tool, handles);
    input = resolver.value(input, tool.spec.inputSchema, 'input');
    const failed = resolver.idProblem ?? resolver.textProblem;
    if (failed) return { ok: false, call, ...failed };
  }

  const checked = tool.check?.(input) ?? null;
  if (checked) return refused(call, { error: 'invalid_input', message: checked });
  return { ok: true, call, input };
}

/**
 * A resolved call's card, or the read that would let it have one, or `null` when it runs at once.
 * The card names its targets from the map (`cards/index.ts`). But for the six calls that always wait, a
 * call waits only when a handle in the model's input is marked, an id or one in a text alike: the test
 * `runTool` spreads marks by (task 56 step 2, the owner, 2026-12-11).
 */
export function cardFor({ call, input }: Resolved, handles: HandleStore): Waiting | null {
  const tool = registry.find(({ spec }) => spec.name === call.name);
  return tool?.card?.(input, handles, holdsMark(call.input, handles)) ?? null;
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
 * output mints or reuses. A read of a list's items is let off for the list itself (`Tool.listKeepsMark`):
 * its items take the mark from the list, and lose it with the list's (`HandleMap.isMarked`).
 */
export async function runTool({ call, input }: Resolved, context: ToolContext): Promise<Ran> {
  const tool = registry.find(({ spec }) => spec.name === call.name)!;
  const spreading = tool.listKeepsMark ? withoutList(call.input) : call.input;
  const handles = holdsMark(spreading, context.handles) ? new MarkingStore(context.handles) : context.handles;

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

/** Whether any handle anywhere in a call's input is marked: ids, handles inside text, and `next`. */
function holdsMark(input: unknown, handles: HandleStore): boolean {
  return [...JSON.stringify(input ?? null).matchAll(HANDLE)].some(([handle]) => handles.isMarked(handle));
}

/** A read's input but for the list it reads. */
function withoutList(input: unknown): unknown {
  const { listId: _, ...rest } = input as Record<string, unknown>;
  return rest;
}

/** A call the model got wrong: no such tool, or an input refused. Its `status` event says so. */
function refused(
  call: ToolCall,
  content: { error: 'unknown_tool' | 'invalid_input'; message: string }
): Extract<Resolution, { ok: false }> {
  return { ok: false, call, content, isError: true, invalid: true };
}
