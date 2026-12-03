import type { ToolSpec } from '../../adapters/types.ts';
import { orNull } from '../schema/index.ts';
import type { Tool } from '../tool/types.ts';
import { DIRECTION, LIST_HANDLE, NEEDS_LIST, SCREENS, SENT } from './constants.ts';

/**
 * The device actions, in the order the registry declares them: settings and moves that live on the
 * phone, not in the database — the theme, the sorts, which screen is open, the site pages. `chat` runs
 * none of them. The loop sends each call to the app as an `action` event the moment the model makes
 * it, and the model hears `sent_to_device`; the app applies it at once (step 5). The event carries the
 * arguments after `resolve` (step 7a): a list handle becomes the list's real id, which the app needs.
 *
 * **The chat cannot sign out, sign out everywhere or delete the account** (task 36 step 6, request
 * 6): those tools are gone from the catalogue, not put behind a card, so no card, prompt or planted
 * text can start one. The user does them on Account; a call to one gets `unknown_tool`.
 */

/** A device tool: its spec, its catalogue line for `find_tools` (every device tool is deferred, task 53), and its check. */
function deviceTool<Input>(
  spec: ToolSpec,
  options: { summary: string; check?: (input: Input) => string | null }
): Tool<Input> {
  return {
    spec,
    summary: options.summary,
    check: options.check,
    run: async () => ({ content: SENT, wrote: false, device: true }),
  };
}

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
}, { summary: "Sets the app's theme on this phone: day, night or auto." });

/**
 * Sets the lists' sort or one list's item sort on the phone.
 *
 * - **`date` is never off** (task 45, issue 16 of `docs/chat-known-issues.md`): the description once said "A null key
 *   is off", and 17 of 20 eval runs of one sort then tried to turn `date` off, sure a date order would undo A–Z. The
 *   description no longer says it, and `date`'s own description says "never off". Task 45 also explained the key order
 *   and an "asc" fallback; the owner cut both on 2026-11-20 (issue 7's attempt 10), and the sort still passed 20 of 20.
 */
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
      "Sets how this phone sorts the lists or a list's items: all the keys at once. " +
      '`todo` puts items still to buy first or last, and applies to items only. ' +
      '`az` sorts by name. `date` sorts by creation date. ' +
      "Returns { status: 'sent_to_device' }: the app applies it at once.",
    inputSchema: {
      type: 'object',
      properties: {
        listId: orNull(LIST_HANDLE, "A list handle to sort that list's items, or null to sort the lists."),
        todo: orNull(
          { type: 'string', enum: ['first', 'last'] },
          'first, last, or null for off. Must be null when `listId` is null.'
        ),
        az: orNull({ type: 'string', enum: DIRECTION }, 'asc, desc, or null for off.'),
        date: { type: 'string', enum: DIRECTION, description: 'asc or desc; never off.' },
      },
      required: ['listId', 'todo', 'az', 'date'],
      additionalProperties: false,
    },
  },
  {
    summary: "Sets how this phone sorts the lists or a list's items.",
    check: ({ listId, todo }) =>
      listId === null && todo !== null
        ? 'todo must be null when listId is null: the lists have no to-do sort'
        : null,
  }
);

/**
 * Opens a screen on the phone, which hides the chat and its reply.
 *
 * - **Only when asked** (task 44, issue 17 of `docs/chat-known-issues.md`): 5 of about 7,000 stored eval runs opened a
 *   screen nobody asked for, each to show what the turn had just done, found or read. The description's first sentence
 *   and the system prompt's Screens rule both say "only".
 */
export const openScreen = deviceTool<{
  screen: (typeof SCREENS)[number];
  listId: string | null;
  showDeleted: boolean | null;
}>(
  {
    name: 'open_screen',
    strict: false,
    description:
      'Call it only when the user asks to see a screen, or says yes when you offer one: it hides the chat. ' +
      "Opens a screen of the app on this phone: Lists, ListDetail (one list's items), Sharing (one " +
      "list's members and invitations), Account, Notifications or BlockedPeople. Returns { status: " +
      "'sent_to_device' }: the app opens it at once.",
    inputSchema: {
      type: 'object',
      properties: {
        screen: { type: 'string', enum: SCREENS, description: 'The screen to open.' },
        listId: orNull(LIST_HANDLE, 'The list to open, by its handle: required for ListDetail and Sharing, ignored by the others.'),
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
    summary: 'Opens a screen of the app on this phone.',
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
}, { summary: "Opens a page of ShoppingLoop's website: the privacy policy, the terms of use or support." });
