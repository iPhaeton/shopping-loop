import { waitFor } from '../cards/index.ts';
import type { Waiting } from '../cards/types.ts';
import {
  acceptInvitation,
  blockedPage,
  blockInviter,
  declineInvitation,
  notificationPage,
  unblockUser,
} from '../db/index.ts';
import type { DbResult } from '../db/types.ts';
import type { HandleStore, Page } from '../handles/types.ts';
import { AFTER } from '../lists/constants.ts';
import { writeStatus } from '../outcome/index.ts';
import { nullable } from '../schema/index.ts';
import { handleFields, listFields, matches, nextOf, readFailed, trimmed, userFields, written } from '../tool/index.ts';
import type { Tool, ToolOutput } from '../tool/types.ts';
import { ANSWERS, INVITATION_ID, KINDS, USER_ID } from './constants.ts';
import type { Answer, NotificationRow } from './types.ts';

/**
 * The notification and block tools, in the order the registry declares them: the Notifications and
 * Blocked people screens' reads and writes, each the call its twin in `src/lib/notificationsApi/index.ts`
 * makes.
 *
 * **Reading notifications here marks nothing read.** The Notifications screen marks what it shows,
 * because that is what the person saw; the model reading a page is not the person seeing it, so the
 * bell stays until the screen is opened (task 36 step 3, request 2).
 */

export const listNotifications: Tool<{ query: string | null; exact: boolean; after: Page | null }> = {
  summary: "Reads the user's notifications: invitations to lists, and others' answers to the user's invitations.",
  spec: {
    name: 'list_notifications',
    strict: false,
    description:
      "Reads the user's notifications, 100 per page, newest first: invitations to a list, and " +
      "answers to the user's own invitations. Reading them marks none read. Returns { notifications: " +
      '[{ kind, createdAt, read, actor: { id, name }, list: { id, name }, invitation: ' +
      '{ id, role, status, available } | null }], next }. `actor` is the person who sent it and `list` ' +
      'its list: in each, `id` and `name` hold the same handle; write `name` in a reply to show ' +
      "the person's or the list's name. Always use `name` to refer to the person or the list in your " +
      "reply, instead of the user's words, because user's words may have typos. `id` should never " +
      'be used in the reply - it is useless for ' +
      'the user, `id` is only for passing to other tools. `invitation.id` is the handle of the ' +
      'invitation. `kind` is ' +
      'list_invitation, invitation_accepted or invitation_declined; ' +
      '`invitation` is set on a list_invitation only. `status` is pending, accepted or declined; a ' +
      'pending invitation can be answered only while `available` is true. `next` is null on the last ' +
      'page; otherwise pass it as `after` to read the next page, with the same `query` and `exact`.',
    inputSchema: {
      type: 'object',
      properties: {
        query: nullable(
          "Only notifications whose list's name or sender's name contains this text: the way to find an " +
            "invitation to a list the user is not on yet, which list_lists can't. It may hold handles, each searched " +
            "for as its text, such as ⟦P3⟧ for a sender's name or ⟦L3⟧ for a list's name. " +
            'Ignores case but not accents. The page is searched, so a page may match nothing while `next` ' +
            'is not null. null reads them all.'
        ),
        // The whole-name search task 53 step 10 gave the other name searches (the owner, 2026-12-11).
        exact: {
          type: 'boolean',
          description:
            "true finds only notifications whose list's or sender's whole name is `query`, ignoring case; false " +
            'also finds names that contain it. Use true when the user gave the whole name, and search again with ' +
            'false if it finds nothing. Ignored when `query` is null.',
        },
        after: AFTER,
      },
      required: ['query', 'exact', 'after'],
      additionalProperties: false,
    },
  },
  async run({ query, exact, after }, { db, handles }) {
    if (after !== null && after.stream !== 'notifications') return badCursor();

    const page = await notificationPage(db, after && { at: after.at, id: after.id });
    if (page.error) return readFailed(page);

    // `my_notifications` takes no search, as `fetchNotifications` calls it, so the page is matched
    // here. `next` still comes from every row read, so the model can search the next page.
    const rows = (page.data ?? []) as NotificationRow[];
    const search = query === null ? null : trimmed(query);
    const shown =
      search === null
        ? rows
        : rows.filter((row) => matches(row.list_name, search, exact) || matches(row.actor_name, search, exact));
    return {
      content: {
        notifications: shown.flatMap((row) => notification(row, handles)),
        // From the rows as read, before any is dropped, as `fetchNotifications` takes its cursor.
        next: nextOf(rows, 'notifications', (row) => ({ at: row.created_at, id: row.id }), handles),
      },
      wrote: false,
    };
  },
};

/**
 * `toNotification`'s rule: a kind this code predates, or an invitation missing its own fields, is
 * dropped. The notification's own id goes (step 7a): no tool takes it.
 */
function notification(row: NotificationRow, handles: HandleStore) {
  if (!KINDS.includes(row.kind)) return [];
  const invitation = row.kind === 'list_invitation';
  if (invitation && (row.invitation_id === null || row.role === null || row.status === null)) return [];
  const actor = handles.handle('person', row.actor_id, row.actor_name);
  const list = handles.handle('list', row.list_id, row.list_name);
  return [
    {
      kind: row.kind,
      createdAt: row.created_at,
      read: row.read_at !== null && row.read_at !== undefined,
      actor: handleFields(actor),
      list: handleFields(list),
      invitation: invitation
        ? {
            id: handles.invitation(row.invitation_id as string, list, actor),
            role: row.role,
            status: row.status,
            available: row.available === true,
          }
        : null,
    },
  ];
}

export const answerInvitation: Tool<{ invitationId: string; answer: Answer }> = {
  summary: 'Accepts or declines an invitation to a list, or declines it and blocks its sender.',
  spec: {
    name: 'answer_invitation',
    strict: true,
    description:
      "Answers an invitation to a list. accept joins the list with the invitation's role. decline " +
      'turns it down. block turns it down and blocks the person who sent it: their other invitations ' +
      'and their notifications are hidden until the user unblocks them. The sender is told of an ' +
      'accept or a decline, and of a block as a decline. Returns { status, code, message, listId, ' +
      'listName }. After an applied accept, `listId` and `listName` each hold ' +
      "the joined list's handle: write `listName` in a reply to show the list's name. Always use " +
      "`listName` to refer to the list in your reply, instead of the user's words, because user's " +
      'words may have typos. `listId` ' +
      'should never be used in the reply - it is useless for the user, `listId` is only for passing ' +
      'to other tools. Otherwise both are null.',
    inputSchema: {
      type: 'object',
      properties: {
        invitationId: INVITATION_ID,
        answer: { type: 'string', enum: ANSWERS, description: 'accept, decline or block.' },
      },
      required: ['invitationId', 'answer'],
      additionalProperties: false,
    },
  },
  card: ({ invitationId, answer }, handles) => invitationCard(invitationId, answer, handles),
  async run({ invitationId, answer }, { db, handles }) {
    const call: Record<Answer, () => PromiseLike<DbResult>> = {
      accept: () => acceptInvitation(db, invitationId),
      decline: () => declineInvitation(db, invitationId),
      block: () => blockInviter(db, invitationId),
    };
    const result = await call[answer]();
    const outcome = writeStatus(result);
    // The joined list is the invitation's own, which `list_notifications` put in the map.
    const listId =
      answer === 'accept' && outcome.status === 'applied' && typeof result.data === 'string'
        ? handles.handleOf('list', result.data)
        : null;
    return { content: { ...outcome, ...listFields(listId) }, wrote: outcome.status === 'applied' };
  },
};

/**
 * A search by name (task 53 step 12, the owner, 2026-12-09). Until then it had none: in task 36 step
 * 7d's paid run Haiku matched "unblock Bob Test" by asking the quarantined model, which marked Bob and
 * made the unblock wait for a card, so the description sent a search by name to `find_people` (the
 * owner, 2026-11-12). Run `-2026-12-09-123625` showed that was not enough. With Bob and Celina
 * blocked, 14 of 20 runs still asked the quarantined model which one was Bob, and 1 offered a choice.
 * With only Bob blocked, "unblock Celina Test" made 3 of 20 runs unblock Bob. 15 others found Celina
 * with `find_people` and "unblocked" her, though she was never blocked: `find_people` can't tell who
 * is blocked, and `unblock_user` succeeds for anyone. The page is matched here, as
 * `list_notifications` matches its own.
 */
export const listBlockedPeople: Tool<{ query: string | null; exact: boolean; after: Page | null }> = {
  summary: 'Reads the people the user has blocked, or finds them by name.',
  spec: {
    name: 'list_blocked_people',
    strict: false,
    description:
      'Reads the people the user has blocked, 100 per page, newest block first, or finds them by name. ' +
      'Returns { people: [{ userId, userName, blockedAt }], next }; `userId` and `userName` each ' +
      "hold the person's handle: write `userName` in a reply to show the person's name. Always use " +
      "`userName` to refer to the person in your reply, instead of the user's words, because user's " +
      'words may have typos. `userId` ' +
      'should never be used in the reply - it is useless for the user, `userId` is only for passing ' +
      'to other tools. ' +
      '`next` is null on the last page; otherwise pass it as `after` to read the next page, with the ' +
      'same `query` and `exact`. To unblock a person the user names, search here by their name: no ' +
      'match on the last page means no blocked person has that name, so unblock no one and say so.',
    inputSchema: {
      type: 'object',
      properties: {
        query: nullable(
          'Only blocked people whose name contains this text. It may hold handles, each searched for as its ' +
            "text, such as ⟦P3⟧ for a person's name from find_people. Ignores case but not accents. The page " +
            'is searched, so a page may match nothing while `next` is not null. null reads them all.'
        ),
        // Task 53 step 12: the whole-name search step 10 gave the other name searches, in their words.
        exact: {
          type: 'boolean',
          description:
            'true finds only people whose whole name is `query`, ignoring case; false also finds names that ' +
            'contain it. Use true when the user gave the whole name, and search again with false if it finds ' +
            'no one. Ignored when `query` is null.',
        },
        after: AFTER,
      },
      required: ['query', 'exact', 'after'],
      additionalProperties: false,
    },
  },
  async run({ query, exact, after }, { db, handles }) {
    if (after !== null && after.stream !== 'blocked') return badCursor();

    const page = await blockedPage(db, after && { at: after.at, id: after.id });
    if (page.error) return readFailed(page);

    // `my_blocked_users` takes no search, as `fetchBlockedUsers` calls it, so the page is matched here.
    // Only what matches gets a handle: the map holds what the model was shown.
    const rows = (page.data ?? []) as { user_id: string; name: string; blocked_at: string }[];
    const search = query === null ? null : trimmed(query);
    const shown = search === null ? rows : rows.filter((row) => matches(row.name, search, exact));
    return {
      content: {
        people: shown.map((row) => ({
          ...userFields(handles.handle('person', row.user_id, row.name)),
          blockedAt: row.blocked_at,
        })),
        // From the rows as read, before any is dropped, so the model can search the next page.
        next: nextOf(rows, 'blocked', (row) => ({ at: row.blocked_at, id: row.user_id }), handles),
      },
      wrote: false,
    };
  },
};

export const unblockPerson: Tool<{ userId: string }> = {
  summary: 'Unblocks a person.',
  spec: {
    name: 'unblock_person',
    strict: true,
    description:
      'Unblocks a person. Their notifications show again, and each of their invitations still open ' +
      'comes back as an unread notification. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: { userId: USER_ID },
      required: ['userId'],
      additionalProperties: false,
    },
  },
  lookUp: { P: 'list_blocked_people' },
  // Unblocking a person the quarantined model saw waits (step 7b), with a card naming them.
  card: ({ userId }, handles) => {
    if (!handles.marked('person', userId)) return null;
    const person = handles.named('person', userId);
    return person ? waitFor('unblock', { person }) : { lookUp: 'list_blocked_people' };
  },
  run: ({ userId }, { db }) => written(unblockUser(db, userId)),
};

/**
 * A block always waits (task 36 step 6): Notifications confirms it first. It names the person who
 * sent the invitation, as `list_notifications` read them.
 *
 * An accept waits when the invitation, its list or its person is marked (step 7b, the owner,
 * 2026-11-10): an invitation has no text of its own, so the quarantined model is shown its list and
 * its person, and their marks are what planted text in them leaves. The card names both. A decline
 * never waits.
 */
function invitationCard(invitationId: string, answer: Answer, handles: HandleStore): Waiting | null {
  if (answer === 'decline') return null;
  const invitation = handles.invitationOf(invitationId);
  if (!invitation) return { lookUp: 'list_notifications' };
  if (answer === 'block') return waitFor('block', { person: invitation.person });
  const marked =
    handles.marked('invitation', invitationId) ||
    handles.marked('list', invitation.list.id) ||
    handles.marked('person', invitation.person.id);
  return marked ? waitFor('accept', { list: invitation.list, person: invitation.person }) : null;
}

function badCursor(): ToolOutput {
  return {
    content: { error: 'invalid_input', message: 'after must be a next value this tool returned' },
    isError: true,
    wrote: false,
  };
}
