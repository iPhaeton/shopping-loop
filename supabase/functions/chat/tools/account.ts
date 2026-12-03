import { profileOf } from './db/index.ts';
import { readFailed } from './tool/index.ts';
import type { Tool } from './tool/types.ts';

/**
 * The account tool: what Account shows. The chat reads the name but cannot change it (the owner,
 * task 36 step 6): the user does that on Account, as they sign out there.
 *
 * The model gets the user as a person handle and the address as an email handle (step 7a): a reply
 * that writes them shows the name and the address.
 */

export const getAccount: Tool<Record<string, never>> = {
  summary: "Reads the user's own name and sign-in email address.",
  spec: {
    name: 'get_account',
    strict: false,
    description:
      "Reads the user's own name and sign-in email address. Returns { you, email }: `you` holds the " +
      "user's person handle, and `email` the handle of their address, or null when the account has " +
      'none. To tell the user their name, write the handle that `you` holds in the reply, not the ' +
      'word "you"; to show their address, write the handle that `email` holds.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  async run(_, { db, userId, email, handles }) {
    const profile = await profileOf(db, userId);
    if (profile.error) return readFailed(profile);
    const name = (profile.data as { name: string | null } | null)?.name ?? null;
    // `list_members` reads a person's name as `name ?? email`, so the user's own row has the same one.
    return {
      content: {
        you: handles.handle('person', userId, name ?? email ?? ''),
        email: email === null ? null : handles.handle('email', userId, email),
      },
      wrote: false,
    };
  },
};
