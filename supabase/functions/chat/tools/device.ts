import type { ToolSpec } from '../adapters/types.ts';
import type { JsonSchema } from './schema.ts';
import { orNull } from './schema.ts';
import type { Tool } from './tool.ts';

/**
 * The device actions, in the order the registry declares them: settings and moves that live on the
 * phone, not in the database — the theme, the sorts, which screen is open, the site pages, and the
 * session. `chat` runs none of them. The loop sends each call to the app as an `action` event the
 * moment the model makes it, and the model hears `sent_to_device`; the app applies it at once
 * (step 5).
 *
 * **The three session actions end the turn** (`endsTurn`): the message's other calls run first, then
 * the action goes out, then `done`, with no further model call, since signing out or deleting the
 * account unmounts the conversation. If the app's call fails, the app shows the error; the model
 * learns of it only if the user says so.
 *
 * **The account deletion runs on the app**, through `SessionContext.deleteAccount`, not here: that
 * keeps the Apple revoke in `delete-account` and the forced sign-out the one path every deletion
 * takes. Step 6 keeps it on the app, behind a card. Until then every one of these runs at once (D6).
 */

const SENT = { status: 'sent_to_device' } as const;
const EMPTY: JsonSchema = { type: 'object', properties: {}, required: [], additionalProperties: false };

function deviceTool<Input>(
  spec: ToolSpec,
  options: { endsTurn?: boolean; check?: (input: Input) => string | null } = {}
): Tool<Input> {
  const device = { endsTurn: options.endsTurn ?? false };
  return { spec, check: options.check, run: async () => ({ content: SENT, wrote: false, device }) };
}

const DIRECTION = ['asc', 'desc'] as const;

export const setTheme = deviceTool<{ theme: 'day' | 'night' | 'auto' }>({
  name: 'set_theme',
  strict: false,
  description:
    "Sets the app's theme on this phone: day, night, or auto (follows sunrise and sunset). Returns { " +
    "status: 'sent_to_device' }: the app applies it at once.",
  inputSchema: {
    type: 'object',
    properties: {
      theme: { type: 'string', enum: ['day', 'night', 'auto'], description: 'day, night or auto.' },
    },
    required: ['theme'],
    additionalProperties: false,
  },
});

export const setSort = deviceTool<{
  listId: string | null;
  todo: 'first' | 'last' | null;
  az: 'asc' | 'desc' | null;
  date: 'asc' | 'desc';
}>(
  {
    name: 'set_sort',
    strict: false,
    description:
      "Sets how this phone sorts the lists (listId null) or one list's items, as a whole: every key " +
      'at once, starting from the current sort in the context. todo puts items still to buy first or ' +
      'last, and applies to items only. az sorts by name or title. date sorts by when a list was ' +
      "joined or an item added. A null key is off. Returns { status: 'sent_to_device' }: the app " +
      'applies it at once.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: orNull(
          { type: 'string', format: 'uuid' },
          "A list id to sort that list's items, or null to sort the lists."
        ),
        todo: orNull(
          { type: 'string', enum: ['first', 'last'] },
          'first, last, or null for off. Must be null when listId is null.'
        ),
        az: orNull({ type: 'string', enum: DIRECTION }, 'asc, desc, or null for off.'),
        date: { type: 'string', enum: DIRECTION, description: 'asc or desc.' },
      },
      required: ['listId', 'todo', 'az', 'date'],
      additionalProperties: false,
    },
  },
  {
    check: ({ listId, todo }) =>
      listId === null && todo !== null
        ? 'todo must be null when listId is null: the lists have no to-do sort'
        : null,
  }
);

const SCREENS = ['Lists', 'ListDetail', 'Sharing', 'Account', 'Notifications', 'BlockedPeople'] as const;
const NEEDS_LIST: readonly string[] = ['ListDetail', 'Sharing'];

export const openScreen = deviceTool<{
  screen: (typeof SCREENS)[number];
  listId: string | null;
  showDeleted: boolean | null;
}>(
  {
    name: 'open_screen',
    strict: false,
    description:
      "Opens a screen of the app on this phone: Lists, ListDetail (one list's items), Sharing (one " +
      "list's members and invitations), Account, Notifications or BlockedPeople. Returns { status: " +
      "'sent_to_device' }: the app opens it at once.",
    inputSchema: {
      type: 'object',
      properties: {
        screen: { type: 'string', enum: SCREENS, description: 'The screen to open.' },
        listId: orNull(
          { type: 'string', format: 'uuid' },
          'The list to open: required for ListDetail and Sharing, ignored by the others.'
        ),
        showDeleted: orNull(
          { type: 'boolean' },
          "true opens the screen's bin instead of its live rows. Lists and ListDetail only; null elsewhere."
        ),
      },
      required: ['screen', 'listId', 'showDeleted'],
      additionalProperties: false,
    },
  },
  {
    check: ({ screen, listId }) =>
      NEEDS_LIST.includes(screen) && listId === null ? `listId is required for ${screen}` : null,
  }
);

export const openSitePage = deviceTool<{ page: 'privacy' | 'terms' | 'support' }>({
  name: 'open_site_page',
  strict: false,
  description:
    "Opens a page of ShoppingLoop's website in the phone's browser: the privacy policy, the terms of " +
    'use, or support (answers to common questions and how to reach a person). Returns { status: ' +
    "'sent_to_device' }: the app opens it at once.",
  inputSchema: {
    type: 'object',
    properties: {
      page: { type: 'string', enum: ['privacy', 'terms', 'support'], description: 'privacy, terms or support.' },
    },
    required: ['page'],
    additionalProperties: false,
  },
});

export const signOut = deviceTool<Record<string, never>>(
  {
    name: 'sign_out',
    strict: false,
    description: "Signs the user out on this phone. Ends the chat. Returns { status: 'sent_to_device' }.",
    inputSchema: EMPTY,
  },
  { endsTurn: true }
);

export const signOutEverywhere = deviceTool<Record<string, never>>(
  {
    name: 'sign_out_everywhere',
    strict: false,
    description:
      'Signs the user out on every device, this phone included. Ends the chat. Returns { status: ' +
      "'sent_to_device' }.",
    inputSchema: EMPTY,
  },
  { endsTurn: true }
);

export const deleteAccount = deviceTool<Record<string, never>>(
  {
    name: 'delete_account',
    strict: false,
    description:
      "Deletes the user's account and every list the user alone owns. Ends the chat. Returns { " +
      "status: 'sent_to_device' }.",
    inputSchema: EMPTY,
  },
  { endsTurn: true }
);
