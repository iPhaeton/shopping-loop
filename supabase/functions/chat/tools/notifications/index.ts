import { waitFor } from '../cards/index.ts';
import type { Waiting } from '../cards/types.ts';
import { MAX_ROWS, PAGE } from '../db/constants.ts';
import {
  acceptInvitation,
  blockedPage,
  blockInviter,
  declineInvitation,
  notificationPage,
  unblockUser,
} from '../db/index.ts';
import type { DbResult, Keyset } from '../db/types.ts';
import type { HandleStore, Page } from '../handles/types.ts';
import { AFTER } from '../lists/constants.ts';
import { writeStatus } from '../outcome/index.ts';
import { QUERY_WHOLE_NAME } from '../schema/constants.ts';
import { nullable } from '../schema/index.ts';
import { byMatch, readWhole, rowsAfter, searchNext, searchPage, strayPage } from '../search/index.ts';
import {
  handleFields,
  holds,
  listFields,
  nextOf,
  readFailed,
  trimmed,
  userFields,
  wholeMatch,
  written,
} from '../tool/index.ts';
import type { Tool, ToolOutput } from '../tool/types.ts';
import { ANSWERS, INVITATION_ID, KINDS, USER_ID } from './constants.ts';
import type { Answer, BlockedRow, NotificationRow } from './types.ts';

/**
 * The notification and block tools, in the order the registry declares them: the Notifications and
 * Blocked people screens' reads and writes, each the call its twin in `src/lib/notificationsApi/index.ts`
 * makes.
 *
 * **Reading notifications here marks nothing read.** The Notifications screen marks what it shows,
 * because that is what the person saw; the model reading a page is not the person seeing it, so the
 * bell stays until the screen is opened (task 36 step 3, request 2).
 */

/**
 * A search (task 56 step 1) reads every notification and matches them here, since `my_notifications`
 * takes no search. One is an exact match when its list's or its sender's whole name is the query. One
 * whose list's name only contains it is a loose match; one whose sender's name only does, a loose
 * match when nothing matched exactly.
 */
export const listNotifications: Tool<{ query: string | null; after: Page | null }> = {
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
      'pending invitation can be answered only while `available` is true. With a `query`, ' +
      "`exactMatches` and `otherMatches` come in place of `notifications`: those whose list's or sender's " +
      'whole name is the query, ignoring case, and those where either name only contains it. One exact match ' +
      'is the notification meant, whatever else matches, unless the user asks for several. `next` is null ' +
      'on the last page; otherwise pass it as `after`, with the same `query`, to read the next page.',
    inputSchema: {
      type: 'object',
      properties: {
        query: nullable(
          "Only notifications whose list's name or sender's name is or contains this text: the way to find an " +
            `invitation to a list the user is not on yet, which list_lists can't. ${QUERY_WHOLE_NAME} ` +
            'It may hold handles, each searched ' +
            "for as its text, such as ⟦P3⟧ for a sender's name or ⟦L3⟧ for a list's name. " +
            'Ignores case but not accents: try another spelling if nothing matches. null reads them all.'
        ),
        after: AFTER,
      },
      required: ['query', 'after'],
      additionalProperties: false,
    },
  },
  async run({ query, after }, { db, handles }) {
    const search = query === null ? null : trimmed(query);
    if (strayPage(after, 'notifications', search !== null)) return badCursor();

    if (search === null) {
      const page = await notificationPage(db, after && { at: after.at, id: after.id });
      if (page.error) return readFailed(page);
      const rows = (page.data ?? []) as NotificationRow[];
      return {
        content: {
          notifications: rows.filter(isShown).map((row) => notification(row, handles)),
          // From the rows as read, before any is dropped, as `fetchNotifications` takes its cursor.
          next: nextOf(rows, 'notifications', notificationKey, handles),
        },
        wrote: false,
      };
    }

    const read = await readWhole<NotificationRow>((before) => notificationPage(db, before, MAX_ROWS), notificationKey);
    if ('failed' in read) return readFailed(read.failed);

    const rows = read.rows.filter(isShown);
    const exact = rows.filter((row) => isExact(row, search));
    // A sender's name that only contains the query counts when nothing matched exactly.
    const senders = exact.length === 0;
    const loose = rows.filter(
      (row) => !isExact(row, search) && (holds(row.list_name, search) || (senders && holds(row.actor_name, search)))
    );
    const page = await searchPage<NotificationRow>(
      async (part, from, limit) => ({
        data: rowsAfter(part === 'exact' ? exact : loose, from, notificationKey).slice(0, limit),
        error: null,
        status: 200,
      }),
      after
    );
    if ('failed' in page) return readFailed(page.failed);

    const matches = byMatch(
      page.rows,
      (row) => isExact(row, search),
      (row) => notification(row, handles),
      // Only the name that matched: an accept waits when the invitation, its list or its sender is
      // marked, so marking the sender of a loose match would put a card on their exact one too.
      (shown, row) => {
        if (shown.invitation) handles.mark(shown.invitation.id);
        if (holds(row.list_name, search)) handles.mark(shown.list.id);
        if (senders && holds(row.actor_name, search)) handles.mark(shown.actor.id);
      }
    );
    return { content: { ...matches, next: searchNext(page, 'notifications', notificationKey, handles) }, wrote: false };
  },
};

/** `toNotification`'s rule: a kind this code predates, or an invitation missing its own fields, is dropped. */
function isShown(row: NotificationRow): boolean {
  if (!KINDS.includes(row.kind)) return false;
  return row.kind !== 'list_invitation' || (row.invitation_id !== null && row.role !== null && row.status !== null);
}

/** Whether a search for a name found a notification by its list's or its sender's whole name. */
function isExact(row: NotificationRow, search: string): boolean {
  return wholeMatch(row.list_name, search) || wholeMatch(row.actor_name, search);
}

/** Where a page of notifications ends. */
function notificationKey(row: NotificationRow): Keyset {
  return { at: row.created_at, id: row.id };
}

/** A notification `isShown` lets through, by handles. Its own id goes (step 7a): no tool takes it. */
function notification(row: NotificationRow, handles: HandleStore) {
  const actor = handles.handle('person', row.actor_id, row.actor_name);
  const list = handles.handle('list', row.list_id, row.list_name);
  return {
    kind: row.kind,
    createdAt: row.created_at,
    read: row.read_at !== null && row.read_at !== undefined,
    actor: handleFields(actor),
    list: handleFields(list),
    invitation:
      row.kind === 'list_invitation'
        ? {
            id: handles.invitation(row.invitation_id as string, list, actor),
            role: row.role,
            status: row.status,
            available: row.available === true,
          }
        : null,
  };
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
 * is blocked, and `unblock_user` succeeds for anyone. `my_blocked_users` takes no search, so every
 * blocked person is read and matched here, as `list_notifications` matches its own (task 56 step 1).
 */
export const listBlockedPeople: Tool<{ query: string | null; after: Page | null }> = {
  summary: 'Reads the people the user has blocked, or finds them by name.',
  spec: {
    name: 'list_blocked_people',
    strict: false,
    description:
      'Reads the people the user has blocked, 100 per page, newest block first, or finds them by name. ' +
      'Returns { people: [{ userId, userName, blockedAt }], exact, next }; `userId` and `userName` each ' +
      "hold the person's handle: write `userName` in a reply to show the person's name. Always use " +
      "`userName` to refer to the person in your reply, instead of the user's words, because user's " +
      'words may have typos. `userId` ' +
      'should never be used in the reply - it is useless for the user, `userId` is only for passing ' +
      'to other tools. ' +
      '`exact` comes only with a `query`. It is true when the whole name is the query, ignoring case: ' +
      "that is the person meant. It is false when no one's is, and these are the people whose name " +
      'contains it. ' +
      '`next` is null on the last page; otherwise pass it as `after`, with the same `query`, to read the ' +
      'next page. To unblock a person the user names, search here by their name: no match means no ' +
      'blocked person has that name, so unblock no one and say so.',
    inputSchema: {
      type: 'object',
      properties: {
        query: nullable(
          "Only blocked people whose name is this text or, when no one's is, contains it. " +
            `${QUERY_WHOLE_NAME} It may hold handles, each searched for as its ` +
            "text, such as ⟦P3⟧ for a person's name from find_people. Ignores case but not accents: try " +
            'another spelling if nothing matches. null reads them all.'
        ),
        after: AFTER,
      },
      required: ['query', 'after'],
      additionalProperties: false,
    },
  },
  async run({ query, after }, { db, handles }) {
    // A search's page needs no `part` here: it reads only the exact matches or only the loose ones.
    if (after !== null && after.stream !== 'blocked') return badCursor();
    const keyset = after && { at: after.at, id: after.id };

    const search = query === null ? null : trimmed(query);
    if (search === null) {
      const page = await blockedPage(db, keyset);
      if (page.error) return readFailed(page);
      const rows = (page.data ?? []) as BlockedRow[];
      return {
        content: {
          people: rows.map((row) => blockedPerson(row, handles)),
          next: nextOf(rows, 'blocked', blockedKey, handles),
        },
        wrote: false,
      };
    }

    const read = await readWhole<BlockedRow>((before) => blockedPage(db, before, MAX_ROWS), blockedKey);
    if ('failed' in read) return readFailed(read.failed);

    // Only what matches gets a handle: the map holds what the model was shown.
    const exact = read.rows.some((row) => wholeMatch(row.name, search));
    const fits = exact ? wholeMatch : holds;
    const found = read.rows.filter((row) => fits(row.name, search));
    const rows = rowsAfter(found, keyset, blockedKey).slice(0, PAGE);
    const people = rows.map((row) => blockedPerson(row, handles));
    if (!exact) for (const { userId } of people) handles.mark(userId);
    return { content: { people, exact, next: nextOf(rows, 'blocked', blockedKey, handles) }, wrote: false };
  },
};

function blockedPerson(row: BlockedRow, handles: HandleStore) {
  return { ...userFields(handles.handle('person', row.user_id, row.name)), blockedAt: row.blocked_at };
}

/** Where a page of blocked people ends. */
function blockedKey(row: BlockedRow): Keyset {
  return { at: row.blocked_at, id: row.user_id };
}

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
    content: { error: 'invalid_input', message: 'after must be a next value this tool returned for the same query' },
    isError: true,
    wrote: false,
  };
}
