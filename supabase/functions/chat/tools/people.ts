import {
  invitationsOf,
  inviteToList,
  leaveList,
  membersOf,
  removeMember,
  searchPeople,
  setMemberRole,
  withdrawInvitation,
} from './db.ts';
import { orNull } from './schema.ts';
import { readFailed, written, type Tool } from './tool.ts';

/**
 * The people and sharing tools, in the order the registry declares them: the Sharing screen's reads
 * and writes, each the call its twin in `src/lib/membersApi.ts` makes.
 *
 * Ids are not checked against earlier results: the model may pass any id, and the database decides,
 * as it does for the app. Every write here runs at once, the three Sharing confirms first included
 * (task 36, D6): step 6 puts a card in front of them.
 */

const LIST_ID = {
  type: 'string',
  format: 'uuid',
  description: 'A list id from a tool result or the context.',
} as const;
const USER_ID = { type: 'string', format: 'uuid', description: 'A person id from a tool result.' } as const;
const ROLE = {
  type: 'string',
  enum: ['reader', 'writer', 'owner'],
  description: 'reader sees the list; writer also changes its items; owner also renames, bins and shares it.',
} as const;

/** `UserAutocomplete`'s floor: a shorter search cannot use the name index. */
const MIN_QUERY = 3;

/** Name searches one turn may make. A cost cap, not a guard. */
export const MAX_SEARCHES = 5;

type MemberRow = { user_id: string; email: string; name: string | null; role: string };
type InvitationRow = {
  invitation_id: string;
  user_id: string;
  name: string;
  role: string;
  created_at: string;
};

export const listMembers: Tool<{ listId: string }> = {
  spec: {
    name: 'list_members',
    strict: false,
    description:
      'Reads who is on a list and, for an owner, who has been invited and not answered yet. Returns ' +
      '{ members: [{ userId, name, role, you }], invitations: [{ invitationId, userId, name, role, ' +
      "createdAt }] }; you is true on the user's own row. invitations is empty unless the user owns " +
      'the list.',
    inputSchema: {
      type: 'object',
      properties: { listId: LIST_ID },
      required: ['listId'],
      additionalProperties: false,
    },
  },
  async run({ listId }, { db, userId }) {
    const roster = await membersOf(db, listId);
    if (roster.error) return readFailed(roster);

    // `?? []`, as `fetchMembers` reads a null body. The caller's own row is always in a roster they
    // can see, so no row of theirs means a list they are not on.
    const rows = (roster.data ?? []) as MemberRow[];
    const own = rows.find((row) => row.user_id === userId);
    if (!own) {
      return {
        content: { error: 'not_found', message: 'No list with this id is visible to the user.' },
        isError: true,
        wrote: false,
      };
    }

    let invitations: InvitationRow[] = [];
    if (own.role === 'owner') {
      const invited = await invitationsOf(db, listId);
      if (invited.error) return readFailed(invited);
      invitations = (invited.data ?? []) as InvitationRow[];
    }

    return {
      content: {
        // `displayNameFor` in `SharingScreen`: the email only stands in for a missing name.
        members: rows.map((row) => ({
          userId: row.user_id,
          name: row.name ?? row.email,
          role: row.role,
          you: row.user_id === userId,
        })),
        invitations: invitations.map((row) => ({
          invitationId: row.invitation_id,
          userId: row.user_id,
          name: row.name,
          role: row.role,
          createdAt: row.created_at,
        })),
      },
      wrote: false,
    };
  },
};

export const findPeople: Tool<{ query: string; listId: string | null }> = {
  spec: {
    name: 'find_people',
    strict: false,
    description:
      'Finds up to 5 other people whose name contains the query, by name only. The query needs at ' +
      `least ${MIN_QUERY} characters; at most ${MAX_SEARCHES} searches a turn. With a list the user ` +
      'owns, its members and the people already invited to it are left out. Returns { people: [{ ' +
      'userId, name, exact }] }: exact is true when the whole name is the query, ignoring case. One ' +
      'exact match is the person meant, even when other names contain the query.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: `Part of the name, at least ${MIN_QUERY} characters.` },
        listId: orNull(
          { type: 'string', format: 'uuid' },
          'The list the person is to be invited to, or null when not inviting.'
        ),
      },
      required: ['query', 'listId'],
      additionalProperties: false,
    },
  },
  check: ({ query }) =>
    query.trim().length < MIN_QUERY ? `query must have at least ${MIN_QUERY} characters` : null,
  async run({ query, listId }, { db, turn }) {
    if (turn.searches >= MAX_SEARCHES) {
      return {
        content: {
          status: 'refused',
          code: 'too_many_searches',
          message: `This turn has made its ${MAX_SEARCHES} searches.`,
        },
        wrote: false,
      };
    }
    turn.searches += 1;

    const found = await searchPeople(db, query.trim(), listId);
    if (found.error) return readFailed(found);
    const rows = (found.data ?? []) as { user_id: string; name: string }[];
    // The search is a substring one, so a full name typed finds longer names too ("Celina Test" finds
    // "Celina Tester"), and every model but Sonnet asked which one was meant (task 36 step 4, run 3).
    const typed = nameKey(query);
    const people = rows.map((row) => ({ userId: row.user_id, name: row.name, exact: nameKey(row.name) === typed }));
    return { content: { people }, wrote: false };
  },
};

/** A name as `search_users_by_name` compares it: trimmed and lower case. */
function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

export const invite: Tool<{ listId: string; userId: string; role: string }> = {
  spec: {
    name: 'invite',
    strict: true,
    description:
      'Invites a person to a list with a role. They join only if they accept. Only an owner of the ' +
      'list may. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: { listId: LIST_ID, userId: USER_ID, role: ROLE },
      required: ['listId', 'userId', 'role'],
      additionalProperties: false,
    },
  },
  run: ({ listId, userId, role }, { db }) => written(inviteToList(db, listId, userId, role)),
};

export const setMemberRoleTool: Tool<{ listId: string; userId: string; role: string }> = {
  spec: {
    name: 'set_member_role',
    strict: true,
    description:
      "Changes a member's role on a list. Only an owner of the list may. A list keeps at least one " +
      'owner. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: { listId: LIST_ID, userId: USER_ID, role: ROLE },
      required: ['listId', 'userId', 'role'],
      additionalProperties: false,
    },
  },
  run: ({ listId, userId, role }, { db }) => written(setMemberRole(db, listId, userId, role)),
};

export const removeMemberTool: Tool<{ listId: string; userId: string }> = {
  spec: {
    name: 'remove_member',
    strict: true,
    description:
      'Removes a person from a list; they would need a new invitation to come back. Only an owner of ' +
      'the list may. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: { listId: LIST_ID, userId: USER_ID },
      required: ['listId', 'userId'],
      additionalProperties: false,
    },
  },
  run: ({ listId, userId }, { db }) => written(removeMember(db, listId, userId)),
};

export const leaveListTool: Tool<{ listId: string }> = {
  spec: {
    name: 'leave_list',
    strict: true,
    description:
      "Takes the user off a list; they would need a new invitation to come back. A list's only owner " +
      "can't leave it. Returns { status, code, message }.",
    inputSchema: {
      type: 'object',
      properties: { listId: LIST_ID },
      required: ['listId'],
      additionalProperties: false,
    },
  },
  run: ({ listId }, { db }) => written(leaveList(db, listId)),
};

export const withdrawInvitationTool: Tool<{ listId: string; invitationId: string }> = {
  spec: {
    name: 'withdraw_invitation',
    strict: true,
    description:
      'Withdraws an invitation to a list that has not been answered yet. Only an owner of the list ' +
      'may. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        invitationId: { type: 'string', format: 'uuid', description: 'An invitation id from list_members.' },
      },
      required: ['listId', 'invitationId'],
      additionalProperties: false,
    },
  },
  // `withdrawInvitation` sends the invitation alone; `listId` is for the confirmation card (step 6).
  run: ({ invitationId }, { db }) => written(withdrawInvitation(db, invitationId)),
};
