import type { ToolCall, ToolSpec } from '../adapters/types.ts';
import { getAccount } from './account.ts';
import { lookUpFirst } from './cards/index.ts';
import type { Waiting } from './cards/types.ts';
import { openScreen, openSitePage, setSort, setTheme } from './device/index.ts';
import { READ_WITH } from './handles/constants.ts';
import { swapText } from './handles/index.ts';
import type { HandleStore, Letter } from './handles/types.ts';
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
import { handleLetter, validate } from './schema/index.ts';
import type { JsonSchema } from './schema/types.ts';
import type { Tool, ToolContext } from './tool/types.ts';
import type { Ran, Refusal, Resolution, Resolved } from './types.ts';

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
 * The tools themselves take real ids and real text, as before. A paused call keeps the model's input
 * in `pending` and is resolved again when the user confirms it.
 */
export function resolve(call: ToolCall, handles: HandleStore): Resolution {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  if (!tool) return refused(call, { error: 'unknown_tool', message: `There is no tool named ${call.name}.` });
  const problem = validate(call.input, tool.spec.inputSchema);
  if (problem) return refused(call, { error: 'invalid_input', message: problem });

  const resolver = new Resolver(tool, handles);
  const input = resolver.value(call.input, tool.spec.inputSchema, 'input');
  const failed = resolver.idProblem ?? resolver.textProblem;
  if (failed) return { ok: false, call, ...failed };

  const checked = tool.check?.(input) ?? null;
  if (checked) return refused(call, { error: 'invalid_input', message: checked });
  return { ok: true, call, input };
}

/**
 * A resolved call's card, or the read that would let it have one, or `null` when it runs at once.
 * The card names its targets from the map (`cards/index.ts`).
 */
export function cardFor({ call, input }: Resolved, handles: HandleStore): Waiting | null {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name);
  return tool?.card?.(input, handles) ?? null;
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
 */
export async function runTool({ call, input }: Resolved, context: ToolContext): Promise<Ran> {
  const tool = TOOLS.find(({ spec }) => spec.name === call.name)!;

  try {
    const output = await tool.run(input, context, call.input);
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

/** A call the model got wrong: no such tool, or an input refused. Its `status` event says so. */
function refused(call: ToolCall, content: { error: 'unknown_tool' | 'invalid_input'; message: string }): Resolution {
  return { ok: false, call, content, isError: true, invalid: true };
}

/**
 * Walks a schema-valid input beside its schema, turning each handle into what it stands for, and
 * keeps the first id problem and the first text problem: an id's comes first (`resolve`, step 2).
 */
class Resolver {
  idProblem: Refusal | null = null;
  textProblem: Refusal | null = null;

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
    if ('text' in swapped) return swapped.text;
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
    return entry.kind === 'page' ? { stream: entry.stream, at: entry.at, id: entry.id } : entry.id;
  }

  /** A handle the chat no longer knows: read it again, with this tool's read for its kind. */
  private lookUp(letter: Letter): Refusal {
    const tool = this.tool.lookUp?.[letter] ?? READ_WITH[letter] ?? this.tool.spec.name;
    return { content: lookUpFirst(tool), isError: false, invalid: false };
  }
}
