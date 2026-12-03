import type { ToolSpec } from '../../adapters/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { everyToolSpec, resolve, runTool } from '../index.ts';
import type { ToolContext } from '../tool/types.ts';
import { FIND_INTRO } from './constants.ts';
import { findTools } from './index.ts';

const spec = (name: string): ToolSpec => ({
  name,
  strict: false,
  description: `${name}'s description.`,
  inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
});

const DEFERRED = [
  { spec: spec('rename_list'), summary: 'Renames a list.' },
  { spec: spec('invite'), summary: 'Invites a person to a list with a role.' },
];

function context(loaded: string[]): ToolContext {
  return {
    db: null as never,
    newId: () => 'id',
    userId: 'u1',
    email: null,
    turn: { searches: 0 },
    handles: new HandleMap(),
    quarantinedModel: () => Promise.resolve({ error: 'turn_limit' }),
    loaded,
  };
}

describe('find_tools', () => {
  it('lists each tool it is built from, with its summary, after its intro', () => {
    expect(findTools(DEFERRED).spec.description).toBe(
      `${FIND_INTRO}\n- rename_list: Renames a list.\n- invite: Invites a person to a list with a role.`
    );
  });

  it('returns each definition, in the order asked, and adds each name to the loaded set', async () => {
    const loaded = ['rename_list'];
    const output = await findTools(DEFERRED).run({ names: ['invite'] }, context(loaded), null);
    expect(output).toEqual({
      content: { tools: [{ name: 'invite', description: "invite's description.", inputSchema: spec('invite').inputSchema }] },
      wrote: false,
    });
    expect(loaded).toEqual(['rename_list', 'invite']);
  });

  it('answers already_loaded for a tool loaded before, and for a name given twice', async () => {
    const loaded = ['rename_list'];
    const output = await findTools(DEFERRED).run({ names: ['rename_list', 'invite', 'invite'] }, context(loaded), null);
    expect(output.content).toEqual({
      tools: [
        { name: 'rename_list', status: 'already_loaded' },
        expect.objectContaining({ name: 'invite', description: "invite's description." }),
        { name: 'invite', status: 'already_loaded' },
      ],
    });
    expect(loaded).toEqual(['rename_list', 'invite']);
  });

  it('refuses an empty list', () => {
    expect(findTools(DEFERRED).check?.({ names: [] })).toBe('names must name at least one tool');
    expect(findTools(DEFERRED).check?.({ names: ['invite'] })).toBeNull();
  });

  // Through the registry, as the loop calls it.
  it('refuses an empty list, a core tool and an unknown name before it runs', () => {
    const refusal = (names: unknown) => {
      const resolution = resolve({ id: 'c1', name: 'find_tools', input: { names } }, new HandleMap());
      return resolution.ok ? null : resolution.content;
    };
    expect(refusal([])).toEqual({ error: 'invalid_input', message: 'names must name at least one tool' });
    expect(refusal(['list_lists'])).toEqual(expect.objectContaining({ error: 'invalid_input' }));
    expect(refusal(['delete_account'])).toEqual(expect.objectContaining({ error: 'invalid_input' }));
  });

  it("gives a deferred tool's definition exactly as the registry declares it", async () => {
    const loaded: string[] = [];
    const resolution = resolve({ id: 'c1', name: 'find_tools', input: { names: ['set_item_note'] } }, new HandleMap());
    if (!resolution.ok) throw new Error('refused');
    const { result, wrote } = await runTool(resolution, context(loaded));
    const declared = everyToolSpec().find(({ name }) => name === 'set_item_note')!;
    expect(result).toEqual({
      callId: 'c1',
      content: { tools: [{ name: 'set_item_note', description: declared.description, inputSchema: declared.inputSchema }] },
      isError: false,
    });
    expect(wrote).toBe(false);
    expect(loaded).toEqual(['set_item_note']);
  });
});
