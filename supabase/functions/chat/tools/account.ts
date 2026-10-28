import { profileOf, setName } from './db.ts';
import { readFailed, trimmed, written, type Tool } from './tool.ts';

/** The account tools, in the order the registry declares them: what Account shows and changes. */

export const getAccount: Tool<Record<string, never>> = {
  spec: {
    name: 'get_account',
    strict: false,
    description: "Reads the user's own name and sign-in email address. Returns { name, email }.",
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  async run(_, { db, userId, email }) {
    const profile = await profileOf(db, userId);
    if (profile.error) return readFailed(profile);
    const name = (profile.data as { name: string | null } | null)?.name ?? null;
    return { content: { name, email }, wrote: false };
  },
};

export const setNameTool: Tool<{ name: string }> = {
  spec: {
    name: 'set_name',
    strict: true,
    description:
      "Changes the user's name, which other people find them by. Names are unique, with at least 3 " +
      'characters. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'The new name, as the user gave it.' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  check: ({ name }) => (trimmed(name) === null ? 'name must not be empty' : null),
  run: ({ name }, { db }) => written(setName(db, name)),
};
