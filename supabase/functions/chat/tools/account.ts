import { profileOf } from './db/index.ts';
import { readFailed } from './tool/index.ts';
import type { Tool } from './tool/types.ts';

/**
 * The account tool: what Account shows. The chat reads the name but cannot change it (the owner,
 * task 36 step 6): the user does that on Account, as they sign out there.
 */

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
