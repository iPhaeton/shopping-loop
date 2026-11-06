import { personIn, type Seen } from '../cards/index.ts';
import { decodeCursor } from '../cursor/index.ts';
import {
  acceptInvitation,
  blockedPage,
  blockInviter,
  declineInvitation,
  notificationPage,
  unblockUser,
  type DbResult,
} from '../db/index.ts';
import { writeStatus } from '../outcome/index.ts';
import { nullable } from '../schema/index.ts';
import { nextOf, readFailed, written, type Tool, type ToolOutput } from '../tool/index.ts';

/**
 * The notification and block tools, in the order the registry declares them: the Notifications and
 * Blocked people screens' reads and writes, each the call its twin in `src/lib/notificationsApi/index.ts`
 * makes.
 *
 * **Reading notifications here marks nothing read.** The Notifications screen marks what it shows,
 * because that is what the person saw; the model reading a page is not the person seeing it, so the
 * bell stays until the screen is opened (task 36 step 3, request 2).
 */

type NotificationRow = {
  id: string;
  kind: string;
  created_at: string;
  read_at: string | null;
  actor_id: string;
  actor_name: string;
  list_id: string;
  list_name: string;
  invitation_id: string | null;
  role: string | null;
  status: string | null;
  available: boolean | null;
};

const KINDS: readonly string[] = ['list_invitation', 'invitation_accepted', 'invitation_declined'];

export const listNotifications: Tool<{ after: string | null }> = {
  spec: {
    name: 'list_notifications',
    strict: false,
    description:
      "Reads the user's notifications, 100 per page, newest first: invitations to a list, and " +
      "answers to the user's own invitations. Reading them marks none read. Returns { notifications: " +
      '[{ id, kind, createdAt, read, actor: { userId, name }, list: { id, name }, invitation: { id, ' +
      'role, status, available } | null }], next }. kind is list_invitation, invitation_accepted or ' +
      'invitation_declined; invitation is set on a list_invitation only. status is pending, accepted ' +
      'or declined; a pending invitation can be answered only while available is true. next is null ' +
      'on the last page; otherwise pass it as after to read the next page.',
    inputSchema: {
      type: 'object',
      properties: { after: nullable('The next value of the previous page, or null for the first page.') },
      required: ['after'],
      additionalProperties: false,
    },
  },
  async run({ after }, { db }) {
    const keyset = after === null ? null : decodeCursor(after, 'notifications');
    if (after !== null && !keyset) return badCursor();

    const page = await notificationPage(db, keyset);
    if (page.error) return readFailed(page);

    const rows = (page.data ?? []) as NotificationRow[];
    const notifications = rows.flatMap(notification);
    const seen: Seen = { lists: {}, people: {}, invitations: {} };
    for (const { actor, list, invitation } of notifications) {
      seen.lists![list.id] = list.name;
      seen.people![actor.userId] = actor.name;
      if (invitation) seen.invitations![invitation.id as string] = { userId: actor.userId, listId: list.id };
    }
    return {
      content: {
        notifications,
        // From the rows as read, before any is dropped, as `fetchNotifications` takes its cursor.
        next: nextOf(rows, 'notifications', (row) => ({ at: row.created_at, id: row.id })),
      },
      wrote: false,
      seen,
    };
  },
};

/**
 * `toNotification`'s rule: a kind this code predates, or an invitation missing its own fields, is
 * dropped.
 */
function notification(row: NotificationRow) {
  if (!KINDS.includes(row.kind)) return [];
  const invitation = row.kind === 'list_invitation';
  if (invitation && (row.invitation_id === null || row.role === null || row.status === null)) return [];
  return [
    {
      id: row.id,
      kind: row.kind,
      createdAt: row.created_at,
      read: row.read_at !== null && row.read_at !== undefined,
      actor: { userId: row.actor_id, name: row.actor_name },
      list: { id: row.list_id, name: row.list_name },
      invitation: invitation
        ? { id: row.invitation_id, role: row.role, status: row.status, available: row.available === true }
        : null,
    },
  ];
}

const ANSWERS = ['accept', 'decline', 'block'] as const;
type Answer = (typeof ANSWERS)[number];

export const answerInvitation: Tool<{ invitationId: string; answer: Answer }> = {
  spec: {
    name: 'answer_invitation',
    strict: true,
    description:
      "Answers an invitation to a list. accept joins the list with the invitation's role. decline " +
      'turns it down. block turns it down and blocks the person who sent it: their other invitations ' +
      'and their notifications are hidden until the user unblocks them. The sender is told of an ' +
      'accept or a decline, and of a block as a decline. Returns { status, code, message, listId }; ' +
      "listId is the joined list's id after an applied accept, otherwise null.",
    inputSchema: {
      type: 'object',
      properties: {
        invitationId: {
          type: 'string',
          format: 'uuid',
          description: 'An invitation id from list_notifications.',
        },
        answer: { type: 'string', enum: ANSWERS, description: 'accept, decline or block.' },
      },
      required: ['invitationId', 'answer'],
      additionalProperties: false,
    },
  },
  // Only a block waits for a card (task 36 step 6): Notifications confirms it first. It names the
  // person who sent the invitation, as `list_notifications` read them.
  card: ({ invitationId, answer }, seen) => {
    if (answer !== 'block') return null;
    const invitation = seen.invitations?.[invitationId];
    const person = invitation ? personIn(seen, invitation.userId) : null;
    return person ? { card: { kind: 'block', list: null, person, role: null } } : { lookUp: 'list_notifications' };
  },
  async run({ invitationId, answer }, { db }) {
    const call: Record<Answer, () => PromiseLike<DbResult>> = {
      accept: () => acceptInvitation(db, invitationId),
      decline: () => declineInvitation(db, invitationId),
      block: () => blockInviter(db, invitationId),
    };
    const result = await call[answer]();
    const outcome = writeStatus(result);
    const listId =
      answer === 'accept' && outcome.status === 'applied' && typeof result.data === 'string'
        ? result.data
        : null;
    return { content: { ...outcome, listId }, wrote: outcome.status === 'applied' };
  },
};

export const listBlockedPeople: Tool<{ after: string | null }> = {
  spec: {
    name: 'list_blocked_people',
    strict: false,
    description:
      'Reads the people the user has blocked, 100 per page, newest block first. Returns { people: [{ ' +
      'userId, name, blockedAt }], next }. next is null on the last page; otherwise pass it as after ' +
      'to read the next page.',
    inputSchema: {
      type: 'object',
      properties: { after: nullable('The next value of the previous page, or null for the first page.') },
      required: ['after'],
      additionalProperties: false,
    },
  },
  async run({ after }, { db }) {
    const keyset = after === null ? null : decodeCursor(after, 'blocked');
    if (after !== null && !keyset) return badCursor();

    const page = await blockedPage(db, keyset);
    if (page.error) return readFailed(page);

    const rows = (page.data ?? []) as { user_id: string; name: string; blocked_at: string }[];
    return {
      content: {
        people: rows.map((row) => ({ userId: row.user_id, name: row.name, blockedAt: row.blocked_at })),
        next: nextOf(rows, 'blocked', (row) => ({ at: row.blocked_at, id: row.user_id })),
      },
      wrote: false,
      seen: { people: Object.fromEntries(rows.map((row) => [row.user_id, row.name])) },
    };
  },
};

export const unblockPerson: Tool<{ userId: string }> = {
  spec: {
    name: 'unblock_person',
    strict: true,
    description:
      'Unblocks a person. Their notifications show again, and each of their invitations still open ' +
      'comes back as an unread notification. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: {
        userId: { type: 'string', format: 'uuid', description: 'A person id from list_blocked_people.' },
      },
      required: ['userId'],
      additionalProperties: false,
    },
  },
  run: ({ userId }, { db }) => written(unblockUser(db, userId)),
};

function badCursor(): ToolOutput {
  return {
    content: { error: 'invalid_input', message: 'after must be a next value this tool returned' },
    isError: true,
    wrote: false,
  };
}
