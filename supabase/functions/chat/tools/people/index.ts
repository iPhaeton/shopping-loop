import { waitFor } from '../cards/index.ts';
import type { Named, Waiting } from '../cards/types.ts';
import {
  invitationsOf,
  inviteToList,
  leaveList,
  membersOf,
  removeMember,
  searchPeople,
  setMemberRole,
  withdrawInvitation,
} from '../db/index.ts';
import type { HandleStore } from '../handles/types.ts';
import { nullable, orNull } from '../schema/index.ts';
import { matches, readFailed, trimmed, userFields, written } from '../tool/index.ts';
import type { Tool } from '../tool/types.ts';
import { INVITATION_ID, LIST_ID, MAX_SEARCHES, MIN_QUERY, ROLE, USER_ID } from './constants.ts';
import type { InvitationRow, MemberRow } from './types.ts';

/**
 * The people and sharing tools, in the order the registry declares them: the Sharing screen's reads
 * and writes, each the call its twin in `src/lib/membersApi/index.ts` makes.
 *
 * **Every write here waits behind a card** (task 36 step 6, `cards/index.ts`): the three Sharing confirms
 * first, and invite and role change, which reach another person picked by a fuzzy name search. A card
 * names its targets from the handles map, which the reads here and elsewhere fill (step 7a); the
 * database still decides.
 */

export const listMembers: Tool<{ listId: string; query: string | null; exact: boolean }> = {
  summary: 'Reads who is on a list, and who has been invited to it.',
  spec: {
    name: 'list_members',
    strict: false,
    description:
      'Reads who is on a list and, for an owner, who has been invited and not answered yet. Returns ' +
      '{ members: [{ userId, userName, role, you }], invitations: [{ invitationId, userId, ' +
      'userName, role, createdAt }] }; `userId` and `userName` each hold the ' +
      "person's handle: write `userName` in a reply to show the person's name. Always use " +
      "`userName` to refer to the person in your reply, instead of the user's words, because user's " +
      'words may have typos. `userId` should ' +
      'never be used in the reply - it is useless for the user, `userId` is only for passing to ' +
      'other tools. `invitationId` is the ' +
      "invitation's handle, and `you` is true on the user's own row. `invitations` is empty unless " +
      'the user owns the list.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        query: nullable(
          'Only people whose name contains this text, members and invitations alike. It may hold handles, each ' +
            "searched for as its text, such as ⟦P3⟧ for a person's name from find_people or another list, or ⟦A3⟧ " +
            "for an answer's text. " +
            'Ignores case but not accents: try another spelling if nothing matches. null reads everyone.'
        ),
        // Task 53 step 10 (the owner, 2026-12-09): every search tool lets the model ask for whole names only.
        exact: {
          type: 'boolean',
          description:
            'true finds only people whose whole name is `query`, ignoring case; false also finds names that ' +
            'contain it. Use true when the user gave the whole name, and search again with false if it finds ' +
            'no one. Ignored when `query` is null.',
        },
      },
      required: ['listId', 'query', 'exact'],
      additionalProperties: false,
    },
  },
  async run({ listId, query, exact }, { db, userId, handles }) {
    const roster = await membersOf(db, listId);
    if (roster.error) return readFailed(roster);

    // `?? []`, as `fetchMembers` reads a null body. The caller's own row is always in a roster they
    // can see, so no row of theirs means a list they are not on.
    const rows = (roster.data ?? []) as MemberRow[];
    const own = rows.find((row) => row.user_id === userId);
    if (!own) {
      return {
        content: { error: 'not_found', message: 'No list with this handle is visible to the user.' },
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

    // The roster is read whole, as `fetchMembers` reads it, and matched here on the name the model's
    // handle stands for. Only what matches gets a handle: the map holds what the model was shown.
    const search = query === null ? null : trimmed(query);
    const shown = search === null ? rows : rows.filter((row) => matches(row.name ?? row.email, search, exact));
    if (search !== null) invitations = invitations.filter((row) => matches(row.name, search, exact));

    // `displayNameFor` in `SharingScreen`: the email only stands in for a missing name.
    const members = shown.map((row) => ({
      ...userFields(handles.handle('person', row.user_id, row.name ?? row.email)),
      role: row.role,
      you: row.user_id === userId,
    }));
    // The list came in as a handle, so the map holds it; an invitation's entry names it by that handle.
    const list = handles.handleOf('list', listId) as string;
    return {
      content: {
        members,
        invitations: invitations.map((row) => {
          const person = handles.handle('person', row.user_id, row.name);
          return {
            invitationId: handles.invitation(row.invitation_id, list, person),
            ...userFields(person),
            role: row.role,
            createdAt: row.created_at,
          };
        }),
      },
      wrote: false,
    };
  },
};

export const findPeople: Tool<{ query: string; exact: boolean; listId: string | null }> = {
  summary: 'Finds other people by name.',
  spec: {
    name: 'find_people',
    strict: false,
    description:
      'Finds up to 5 other people by name only: those whose name contains `query`, or with `exact` true ' +
      'the one whose name is `query`. `query` needs at least ' +
      `${MIN_QUERY} characters; at most ${MAX_SEARCHES} searches a turn. With a list the user owns, ` +
      'its members and the people already invited to it are left out. Returns { people: [{ userId, ' +
      'userName, exact }] }: `userId` and `userName` each hold the ' +
      "person's handle: write `userName` in a reply to show the person's name. Always use " +
      "`userName` to refer to the person in your reply, instead of the user's words, because user's " +
      'words may have typos. `userId` should ' +
      'never be used in the reply - it is useless for the user, `userId` is only for passing to ' +
      'other tools. `exact` is true ' +
      'when the whole name is `query`, ignoring case. One exact match is the person meant, even when ' +
      'other names contain `query`.',
    inputSchema: {
      type: 'object',
      properties: {
        // The user's own handle (2026-11-13, the owner): `swapText` has always turned a handle in a `query`
        // into its text, but nothing told the model so. Asked for people with a name like the user's, Haiku
        // held the user's handle from `get_account` and asked the user to type the name instead, or searched
        // with it and then called the search meaningless (`people-like-mine-en`, 3 of 3 runs, prompt
        // `20df3ca0e7df6d37`). Every search's `query` said so in one shared sentence until task 53 step 4.
        query: {
          type: 'string',
          description:
            `The name, or part of it, at least ${MIN_QUERY} characters. It may hold handles, each searched ` +
            "for as its text, such as ⟦P3⟧ for a person's name, the user's own from get_account too.",
        },
        // Task 53 step 10 (the owner, 2026-12-09): asked to invite a person by their full name, Haiku searched
        // by the first name alone in 14 of 60 runs since the tools were deferred, against 1 in about 300 before.
        exact: {
          type: 'boolean',
          description:
            'true finds only the person whose whole name is `query`, ignoring case; false also finds people ' +
            'whose name contains it. Use true when the user gave the whole name, and search again with false ' +
            'if it finds no one.',
        },
        listId: orNull(
          { type: 'string', pattern: LIST_ID.pattern },
          'The list the person is to be invited to, or null when not inviting.'
        ),
      },
      required: ['query', 'exact', 'listId'],
      additionalProperties: false,
    },
  },
  check: ({ query }) =>
    query.trim().length < MIN_QUERY ? `query must have at least ${MIN_QUERY} characters` : null,
  async run({ query, exact, listId }, { db, turn, handles }) {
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
    // With `exact` (step 10), only the person whose name is the query: names are unique ignoring case, so
    // one at most. The search is the database's (`search_users_by_name`, 5 rows ordered by name), so the
    // exact person is missed when 5 other names hold theirs and sort before it.
    const people = rows
      .filter((row) => !exact || nameKey(row.name) === typed)
      .map((row) => ({
        ...userFields(handles.handle('person', row.user_id, row.name)),
        exact: nameKey(row.name) === typed,
      }));
    return { content: { people }, wrote: false };
  },
};

/** A name as `search_users_by_name` compares it: trimmed and lower case. */
function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * A card on one list and one person, named from the map. `resolve` has already refused a handle the
 * map doesn't hold, so the reads named here are only a guard. `personFrom` names the read that finds
 * this person — `find_people` for someone not on the list yet, `list_members` for someone on it.
 */
function listAndPerson(
  handles: HandleStore,
  listId: string,
  userId: string,
  personFrom: string,
  card: (list: Named, person: Named) => Waiting
): Waiting {
  const list = handles.named('list', listId);
  if (!list) return { lookUp: 'list_lists' };
  const person = handles.named('person', userId);
  if (!person) return { lookUp: personFrom };
  return card(list, person);
}

const roleOf = (role: string) => role as 'reader' | 'writer' | 'owner';

export const invite: Tool<{ listId: string; userId: string; role: string }> = {
  summary: 'Invites a person to a list with a role.',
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
  lookUp: { P: 'find_people' },
  card: ({ listId, userId, role }, handles) =>
    listAndPerson(handles, listId, userId, 'find_people', (list, person) =>
      waitFor('invite', { list, person, role: roleOf(role) })
    ),
  run: ({ listId, userId, role }, { db }) => written(inviteToList(db, listId, userId, role)),
};

export const setMemberRoleTool: Tool<{ listId: string; userId: string; role: string }> = {
  summary: "Changes a member's role on a list.",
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
  card: ({ listId, userId, role }, handles) =>
    listAndPerson(handles, listId, userId, 'list_members', (list, person) =>
      waitFor('set_role', { list, person, role: roleOf(role) })
    ),
  run: ({ listId, userId, role }, { db }) => written(setMemberRole(db, listId, userId, role)),
};

export const removeMemberTool: Tool<{ listId: string; userId: string }> = {
  summary: 'Removes a person from a list.',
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
  card: ({ listId, userId }, handles) =>
    listAndPerson(handles, listId, userId, 'list_members', (list, person) => waitFor('remove_member', { list, person })),
  run: ({ listId, userId }, { db }) => written(removeMember(db, listId, userId)),
};

export const leaveListTool: Tool<{ listId: string }> = {
  summary: 'Takes the user off a list.',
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
  card: ({ listId }, handles) => {
    const list = handles.named('list', listId);
    return list ? waitFor('leave_list', { list }) : { lookUp: 'list_lists' };
  },
  run: ({ listId }, { db }) => written(leaveList(db, listId)),
};

export const withdrawInvitationTool: Tool<{ listId: string; invitationId: string }> = {
  summary: 'Withdraws an invitation to a list that has not been answered yet.',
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
        invitationId: INVITATION_ID,
      },
      required: ['listId', 'invitationId'],
      additionalProperties: false,
    },
  },
  lookUp: { V: 'list_members' },
  // The card names the invitation's own list and person, as `list_members` read them: the call sends
  // the invitation alone, so the model's `listId` is not what would happen, and is not shown.
  card: ({ invitationId }, handles) => {
    const invitation = handles.invitationOf(invitationId);
    return invitation
      ? waitFor('withdraw_invitation', { list: invitation.list, person: invitation.person })
      : { lookUp: 'list_members' };
  },
  run: ({ invitationId }, { db }) => written(withdrawInvitation(db, invitationId)),
};
