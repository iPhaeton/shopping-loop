import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Linking, Pressable, Text } from 'react-native';

import { streamChat } from '../../lib/chatApi';
import type { ChatEvent, ChatOutcome, ChatRequest } from '../../lib/chatApi/types';
import { deviceTimeZone } from '../../lib/deviceTimeZone';
import { saveUserMetadata } from '../../lib/userMetadata';
import { navigationRef } from '../../navigation/navigationRef';
import { ChatProvider } from './index';
import { useChat } from './useChat';
import { useLists } from '../ListsContext/useLists';
import { useNotifications } from '../NotificationsContext/useNotifications';
import { useSession } from '../SessionContext/useSession';
import { useSorts } from '../SortContext/useSorts';
import { useTheme } from '../ThemeContext/useTheme';

/**
 * `ChatProvider` with `chatApi` mocked at its module seam, and every context it reads stubbed, so
 * each test says exactly what the stream sends and checks what the provider did with it.
 */
jest.mock('../../lib/chatApi', () => ({ streamChat: jest.fn(), localIso: () => '2026-10-30T13:00:00+01:00' }));
jest.mock('../../lib/userMetadata', () => ({ saveUserMetadata: jest.fn() }));
jest.mock('../../lib/deviceTimeZone', () => ({ deviceTimeZone: jest.fn() }));
jest.mock('../../navigation/navigationRef', () => ({
  navigationRef: { isReady: jest.fn(), getRootState: jest.fn(), navigate: jest.fn() },
}));
jest.mock('../ListsContext/useLists', () => ({ useLists: jest.fn() }));
jest.mock('../NotificationsContext/useNotifications', () => ({ useNotifications: jest.fn() }));
jest.mock('../SessionContext/useSession', () => ({ useSession: jest.fn() }));
jest.mock('../SortContext/useSorts', () => ({ useSorts: jest.fn() }));
jest.mock('../ThemeContext/useTheme', () => ({ useTheme: jest.fn() }));

const LIST = { id: 'l1', name: 'Groceries', role: 'owner', deletedAt: null };
const CONVERSATION = { v: 1, model: 'fake:scripted', prompt: 'p1', transcript: ['turn 1'], lastInputTokens: 0 };
const USAGE = { todayUsd: 0.01, limitUsd: 0.25 };

const refresh = jest.fn(async () => {});
const refreshUnread = jest.fn(async () => {});
const setPreference = jest.fn();
const setListSort = jest.fn();
const setItemSort = jest.fn();
const signOut = jest.fn();
const signOutEverywhere = jest.fn();
const deleteAccount = jest.fn();
const navigate = jest.mocked(navigationRef.navigate);

let pending = 0;
let consent: unknown = { version: 4, at: '2026-10-30T10:00:00Z' };

function stubContexts() {
  jest.mocked(useLists).mockImplementation(() => ({ lists: [LIST], pending, refresh }) as never);
  jest.mocked(useNotifications).mockReturnValue({ unread: 0, refreshUnread });
  jest.mocked(useTheme).mockReturnValue({ preference: 'auto', setPreference } as never);
  jest.mocked(useSorts).mockReturnValue({
    listSort: { az: null, date: 'asc' },
    itemSortFor: () => ({ todo: 'first', az: null, date: 'desc' }),
    setListSort,
    setItemSort,
  });
  jest.mocked(useSession).mockImplementation(
    () =>
      ({
        state: { status: 'signedIn', name: 'Alice', session: { user: { id: 'u1', user_metadata: { ai_chat_consent: consent } } } },
        signOut,
        signOutEverywhere,
        deleteAccount,
      }) as never
  );
}

/** The provider's value, as of the last render. */
let chat: ReturnType<typeof useChat>;

/** Every entry as one line, `kind: text`, so a test reads the conversation in order. */
function Probe() {
  chat = useChat();
  return (
    <>
      {chat.entries.map((entry) => (
        <Text key={entry.id}>{`${entry.kind}${entry.dim ? ' (dim)' : ''}${entry.newChat ? ' [New chat]' : ''}: ${entry.text}`}</Text>
      ))}
      {chat.working ? <Text>{`working: ${chat.working}`}</Text> : null}
    </>
  );
}

async function renderProvider() {
  return render(
    <ChatProvider>
      <Probe />
    </ChatProvider>
  );
}

const lines = () => chat.entries.map((entry) => `${entry.kind}${entry.dim ? ' (dim)' : ''}: ${entry.text}`);

/** The next turn sends these events, then ends so. */
function answer(events: ChatEvent[], outcome: ChatOutcome) {
  jest.mocked(streamChat).mockImplementationOnce(async (_request, { onEvent }) => {
    for (const event of events) onEvent(event);
    return outcome;
  });
}

const done = (overrides: Partial<Extract<ChatOutcome, { kind: 'done' }>> = {}): ChatOutcome => ({
  kind: 'done',
  conversation: CONVERSATION,
  wrote: false,
  usage: USAGE,
  error: null,
  ...overrides,
});

const refused = (status: number, code: string | null, retryable = false, message = 'words'): ChatOutcome => ({
  kind: 'refused',
  status,
  retryable,
  error: { code, message, sessionRevoked: code === '42501' && message === 'this device has been signed out' },
});

async function send(text: string, openListId?: string) {
  await act(async () => {
    await chat.send(text, openListId);
  });
}

/** Starts a send without waiting for its turn to end. */
async function start(text: string) {
  await act(async () => {
    void chat.send(text);
  });
}

const requestOf = (call: number): ChatRequest => jest.mocked(streamChat).mock.calls[call][0];

beforeEach(() => {
  jest.clearAllMocks();
  pending = 0;
  consent = { version: 4, at: '2026-10-30T10:00:00Z' };
  stubContexts();
  jest.mocked(deviceTimeZone).mockReturnValue('Europe/Warsaw');
  jest.mocked(navigationRef.isReady).mockReturnValue(true);
  jest.mocked(navigationRef.getRootState).mockReturnValue({
    index: 2,
    routes: [
      { key: 'a', name: 'Lists' },
      { key: 'b', name: 'ListDetail', params: { listId: 'l1' } },
      { key: 'c', name: 'Chat', params: { listId: 'l1' } },
    ],
  } as never);
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  signOut.mockResolvedValue({ error: null });
  signOutEverywhere.mockResolvedValue({ error: null });
  deleteAccount.mockResolvedValue({ error: null, verdict: 'ok' });
  jest.mocked(saveUserMetadata).mockResolvedValue({ data: {}, error: null } as never);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('a turn', () => {
  it('sends the message with the phone context, streams the reply, and keeps the conversation', async () => {
    await renderProvider();
    answer([{ type: 'text', delta: 'Five things ' }, { type: 'text', delta: 'are left.' }], done());

    await send('  What is left?  ', 'l1');

    expect(lines()).toEqual(['user: What is left?', 'assistant: Five things are left.']);
    expect(requestOf(0)).toEqual({
      conversation: null,
      input: { type: 'message', text: 'What is left?' },
      context: {
        locale: 'en',
        timeZone: 'Europe/Warsaw',
        now: '2026-10-30T13:00:00+01:00',
        screen: 'ListDetail',
        openList: { id: 'l1', name: 'Groceries', role: 'owner' },
        theme: 'auto',
        listSort: { az: null, date: 'asc' },
        itemSort: { todo: 'first', az: null, date: 'desc' },
      },
    });
    expect(chat.phase).toBe('idle');
    expect(chat.usage).toEqual(USAGE);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Five things are left.');

    answer([{ type: 'text', delta: 'Sure.' }], done());
    await send('Thanks');
    expect(requestOf(1).conversation).toEqual(CONVERSATION);
    expect(requestOf(1).context.openList).toBeNull();
    expect(requestOf(1).context.itemSort).toBeNull();
  });

  it('re-reads the lists and the unread count only after a turn that wrote', async () => {
    await renderProvider();
    answer([{ type: 'text', delta: 'Nothing to do.' }], done({ wrote: false }));
    await send('hi');
    expect(refresh).not.toHaveBeenCalled();
    expect(refreshUnread).not.toHaveBeenCalled();

    answer([{ type: 'text', delta: 'Added.' }], done({ wrote: true }));
    await send('add milk');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refreshUnread).toHaveBeenCalledTimes(1);
  });

  it('shows the working line while a tool runs, and makes text written before a tool call an aside', async () => {
    let finish!: (outcome: ChatOutcome) => void;
    let emit!: (event: ChatEvent) => void;
    jest.mocked(streamChat).mockImplementationOnce(
      (_request, { onEvent }) =>
        new Promise((resolve) => {
          emit = onEvent;
          finish = resolve;
        })
    );
    await renderProvider();

    await start('add milk');
    expect(chat.phase).toBe('sending');

    await act(async () => {
      emit({ type: 'text', delta: 'Exact match is Groceries; adding.' });
      emit({ type: 'status', tool: 'list_lists' });
    });
    expect(lines()).toEqual(['user: add milk', 'aside: Exact match is Groceries; adding.']);
    expect(chat.working).toBe('read');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Looking things up…');

    await act(async () => emit({ type: 'status', tool: 'add_items' }));
    expect(chat.working).toBe('write');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Making changes…');

    await act(async () => emit({ type: 'text', delta: '\n\nAdded milk.' }));
    expect(chat.working).toBeNull();
    await act(async () => finish(done({ wrote: true })));

    expect(lines()).toEqual(['user: add milk', 'aside: Exact match is Groceries; adding.', 'assistant: Added milk.']);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Added milk.');
  });

  // Step 7c: asking the quarantined model and offering a choice change nothing; nor, since task 53,
  // does loading a tool.
  it.each(['ask_quarantined_model', 'offer_choice', 'find_tools'])('says it is looking things up while %s runs', async (tool) => {
    let emit!: (event: ChatEvent) => void;
    jest.mocked(streamChat).mockImplementationOnce(
      (_request, { onEvent }) =>
        new Promise(() => {
          emit = onEvent;
        })
    );
    await renderProvider();
    await start('which Lidl?');

    await act(async () => emit({ type: 'status', tool }));
    expect(chat.working).toBe('read');
  });

  it('refuses a second send while one is in flight, and a blank one', async () => {
    jest.mocked(streamChat).mockImplementationOnce(() => new Promise(() => {}));
    await renderProvider();

    await start('first');
    await send('second');
    await send('   ');

    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(lines()).toEqual(['user: first']);
  });
});

describe('the outbox', () => {
  it('waits for queued writes to land before sending', async () => {
    pending = 2;
    const view = await renderProvider();
    answer([{ type: 'text', delta: 'ok' }], done());

    await start('what is left?');
    expect(streamChat).not.toHaveBeenCalled();

    pending = 0;
    await act(async () => {
      view.rerender(
        <ChatProvider>
          <Probe />
        </ChatProvider>
      );
    });

    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(lines()).toEqual(['user: what is left?', 'assistant: ok']);
  });

  it('sends anyway after 5 s, and says the assistant cannot see what is unsaved', async () => {
    jest.useFakeTimers();
    pending = 1;
    await renderProvider();
    answer([{ type: 'text', delta: 'ok' }], done());

    await start('what is left?');
    await act(async () => {
      jest.advanceTimersByTime(4999);
    });
    expect(streamChat).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });

    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(lines()).toEqual([
      'user: what is left?',
      "note: Some changes on this phone aren't saved yet. The assistant can't see them.",
      'assistant: ok',
    ]);
  });
});

describe('device actions', () => {
  async function act_(name: string, args: unknown) {
    answer([{ type: 'action', id: 'c1', name, args }], done());
    await send('do it');
    // Everything but the messages sent: the notes and errors so far.
    return lines().filter((line) => !line.startsWith('user'));
  }

  beforeEach(async () => {
    await renderProvider();
  });

  it('sets the theme', async () => {
    expect(await act_('set_theme', { theme: 'night' })).toEqual(['note: Theme set to Night']);
    expect(setPreference).toHaveBeenCalledWith('night');
  });

  it('sorts the lists, naming the lit button, or by date', async () => {
    expect(await act_('set_sort', { listId: null, todo: null, az: 'asc', date: 'asc' })).toEqual(['note: Lists sorted A–Z']);
    expect(setListSort).toHaveBeenCalledWith({ az: 'asc', date: 'asc' });

    expect(await act_('set_sort', { listId: null, todo: null, az: null, date: 'desc' })).toEqual([
      'note: Lists sorted A–Z',
      'note: Lists sorted by date',
    ]);
  });

  it("sorts a list's items, by the first key it compares", async () => {
    expect(await act_('set_sort', { listId: 'l1', todo: 'first', az: 'desc', date: 'asc' })).toEqual([
      'note: Groceries sorted To Do First',
    ]);
    expect(setItemSort).toHaveBeenCalledWith('l1', { todo: 'first', az: 'desc', date: 'asc' });
  });

  it('opens a list, its bin, its sharing, the lists bin and a screen, going back to one already open', async () => {
    await act_('open_screen', { screen: 'ListDetail', listId: 'l1', showDeleted: null });
    await act_('open_screen', { screen: 'ListDetail', listId: 'l1', showDeleted: true });
    await act_('open_screen', { screen: 'Sharing', listId: 'l1', showDeleted: null });
    await act_('open_screen', { screen: 'Lists', listId: null, showDeleted: true });
    const notes = await act_('open_screen', { screen: 'BlockedPeople', listId: null, showDeleted: null });

    expect(navigate.mock.calls).toEqual([
      ['ListDetail', { listId: 'l1', showDeleted: false }, { pop: true }],
      ['ListDetail', { listId: 'l1', showDeleted: true }, { pop: true }],
      ['Sharing', { listId: 'l1' }, { pop: true }],
      ['Lists', { showDeleted: true }, { pop: true }],
      ['BlockedPeople', undefined, { pop: true }],
    ]);
    expect(notes).toEqual([
      'note: Opened Groceries',
      'note: Opened deleted items in Groceries',
      'note: Opened Sharing for Groceries',
      'note: Opened deleted lists',
      'note: Opened Blocked people',
    ]);
  });

  it('opens a page of the website', async () => {
    expect(await act_('open_site_page', { page: 'terms' })).toEqual(['note: Opened Terms of Use']);
    expect(Linking.openURL).toHaveBeenCalledWith('https://shopping-loop.com/terms');
  });

  // Step 6, request 6: the chat cannot sign out or delete the account. An action by one of those
  // names is unknown here, like any other a server might send.
  it.each(['sign_out', 'sign_out_everywhere', 'delete_account'])('calls nothing on the session for %s', async (name) => {
    expect(await act_(name, {})).toEqual([]);
    expect(signOut).not.toHaveBeenCalled();
    expect(signOutEverywhere).not.toHaveBeenCalled();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('ignores an action it does not know, or one it cannot read', async () => {
    expect(await act_('set_language', { language: 'pl' })).toEqual([]);
    expect(await act_('set_theme', { theme: 'sepia' })).toEqual([]);
    expect(await act_('open_screen', { screen: 'ListDetail', listId: null, showDeleted: null })).toEqual([]);
    expect(setPreference).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows the generic error for a confirm whose cards it can't draw", async () => {
    answer([{ type: 'unexpected', event: 'confirm' }], done());
    await send('remove Bob');

    expect(lines()).toContain("error: The assistant couldn't read that request. Update the app and try again.");
    expect(chat.phase).toBe('idle');
  });
});

// Step 6: calls that wait for the user's tap.
describe('confirmation cards', () => {
  const PAUSED = { ...CONVERSATION, transcript: ['paused'] };
  const card = (id: string, kind: 'remove_member' | 'set_role' = 'remove_member') => ({
    id,
    kind,
    list: { id: 'l1', name: 'Groceries' },
    person: { id: 'p1', name: 'Bob' },
    role: kind === 'set_role' ? ('reader' as const) : null,
    items: null,
    texts: null,
    question: null,
    rows: null,
  });
  const cardsOf = () => chat.entries.filter((entry) => entry.kind === 'card');
  const decide = async (id: string, decision: 'confirm' | 'cancel') => {
    await act(async () => {
      chat.decide(id, decision);
    });
  };

  /** A message whose turn pauses on two cards. */
  async function paused() {
    answer([{ type: 'text', delta: 'Here they are.' }, { type: 'confirm', cards: [card('c1', 'set_role'), card('c2')] }], done({ conversation: PAUSED, wrote: true }));
    await send('make Bob a reader and remove him', 'l1');
  }

  beforeEach(async () => {
    await renderProvider();
  });

  it('shows a card per waiting call, and waits for the user', async () => {
    await paused();

    expect(cardsOf().map((entry) => entry.card)).toEqual([card('c1', 'set_role'), card('c2')]);
    expect(chat.phase).toBe('awaiting');
    // The ready calls of the same message wrote, and the app reads them back now.
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('sends the decisions once every card has one, and shows each outcome', async () => {
    await paused();

    await decide('c1', 'confirm');
    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(cardsOf()[0].decision).toBe('confirm');
    expect(chat.phase).toBe('awaiting');

    answer(
      [
        { type: 'outcome', id: 'c1', outcome: { status: 'applied', code: null, message: null } },
        { type: 'outcome', id: 'c2', outcome: { status: 'cancelled', code: null, message: 'the user cancelled' } },
        { type: 'text', delta: 'Bob is a reader now.' },
      ],
      done({ wrote: true })
    );
    await decide('c2', 'cancel');

    expect(requestOf(1)).toEqual(
      expect.objectContaining({ conversation: PAUSED, input: { type: 'decisions', decisions: { c1: 'confirm', c2: 'cancel' } } })
    );
    expect(requestOf(1).context.openList).toEqual({ id: 'l1', name: 'Groceries', role: 'owner' });
    expect(cardsOf().map((entry) => entry.outcome?.status)).toEqual(['applied', 'cancelled']);
    expect(lines().slice(-1)).toEqual(['assistant: Bob is a reader now.']);
    expect(chat.phase).toBe('idle');
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('takes no second answer for a card, and none for a card it never showed', async () => {
    await paused();
    await decide('c1', 'confirm');
    await decide('c1', 'cancel');
    await decide('c9', 'confirm');

    expect(cardsOf()[0].decision).toBe('confirm');
    expect(streamChat).toHaveBeenCalledTimes(1);
  });

  it('lets the user write instead: the message goes out, and the cards show the cancellation', async () => {
    await paused();
    const instead = { status: 'cancelled', code: null, message: 'the user wrote something else instead' };
    answer(
      [
        { type: 'outcome', id: 'c1', outcome: instead },
        { type: 'outcome', id: 'c2', outcome: instead },
        { type: 'text', delta: 'OK, nothing changed.' },
      ],
      done()
    );

    await send('no, leave Bob alone');

    expect(requestOf(1).input).toEqual({ type: 'message', text: 'no, leave Bob alone' });
    expect(requestOf(1).conversation).toEqual(PAUSED);
    expect(cardsOf().map((entry) => entry.outcome)).toEqual([instead, instead]);
    expect(chat.phase).toBe('idle');
  });

  it('keeps the cards waiting when the message never reached the server', async () => {
    await paused();
    answer([], refused(0, null, true, 'Network request failed'));

    await send('never mind');

    expect(chat.phase).toBe('awaiting');
    expect(cardsOf().every((entry) => entry.outcome === undefined)).toBe(true);
    expect(chat.draft).toBe('never mind');
  });

  it('opens the cards again when the decisions never reached the server', async () => {
    await paused();
    await decide('c1', 'confirm');
    answer([], refused(0, null, true, 'Network request failed'));

    await decide('c2', 'cancel');

    expect(lines()).toContain("error: You're offline. Your message wasn't sent.");
    expect(cardsOf().map((entry) => entry.decision)).toEqual([undefined, undefined]);
    expect(chat.phase).toBe('awaiting');

    // And they can be answered again.
    answer([{ type: 'outcome', id: 'c1', outcome: { status: 'applied', code: null, message: null } }, { type: 'outcome', id: 'c2', outcome: { status: 'applied', code: null, message: null } }], done());
    await decide('c1', 'confirm');
    await decide('c2', 'confirm');
    expect(requestOf(2).input).toEqual({ type: 'decisions', decisions: { c1: 'confirm', c2: 'confirm' } });
  });

  it('takes no answer while a turn runs', async () => {
    await paused();
    jest.mocked(streamChat).mockImplementationOnce(() => new Promise(() => {}));
    await start('one more thing');

    await decide('c1', 'confirm');

    expect(cardsOf()[0].decision).toBeUndefined();
  });

  it('forgets the cards with New chat', async () => {
    await paused();
    await act(async () => {
      chat.newChat();
    });

    expect(chat.entries).toEqual([]);
    expect(chat.phase).toBe('idle');
    await decide('c1', 'confirm');
    expect(streamChat).toHaveBeenCalledTimes(1);
  });

  // Step 7c: a choose card's answer is the picked row's id, or Cancel; it goes with the message's
  // other answers, once every card has one.
  describe('a choose card', () => {
    const CHOOSE = {
      ...card('c3'),
      kind: 'choose' as const,
      list: null,
      person: null,
      question: 'Which Lidl?',
      rows: [
        { id: 'l7', name: 'Lidl' },
        { id: 'l8', name: 'Lidl' },
      ],
    };

    async function pausedOnChoice() {
      answer([{ type: 'confirm', cards: [CHOOSE, card('c2')] }], done({ conversation: PAUSED }));
      await send('add bread to Lidl and remove Bob', 'l1');
    }

    it("sends the picked row's id beside the other card's answer", async () => {
      await pausedOnChoice();
      await act(async () => {
        chat.decide('c3', 'l8');
      });
      expect(cardsOf()[0].decision).toBe('l8');
      expect(streamChat).toHaveBeenCalledTimes(1);

      answer(
        [
          { type: 'outcome', id: 'c3', outcome: { status: 'chosen', code: null, message: null } },
          { type: 'outcome', id: 'c2', outcome: { status: 'applied', code: null, message: null } },
        ],
        done()
      );
      await decide('c2', 'confirm');

      expect(requestOf(1).input).toEqual({ type: 'decisions', decisions: { c3: 'l8', c2: 'confirm' } });
      expect(cardsOf().map((entry) => entry.outcome?.status)).toEqual(['chosen', 'applied']);
    });

    it('sends Cancel for it', async () => {
      await pausedOnChoice();
      answer([], done());
      await decide('c3', 'cancel');
      await decide('c2', 'cancel');

      expect(requestOf(1).input).toEqual({ type: 'decisions', decisions: { c3: 'cancel', c2: 'cancel' } });
    });
  });
});

describe('refused before the turn started', () => {
  beforeEach(async () => {
    await renderProvider();
  });

  it('asks for consent, and gives the text back', async () => {
    answer([], refused(403, 'consent_required'));
    await send('hello');

    expect(chat.consentAsked).toBe(true);
    expect(lines()).toEqual([]);
    expect(chat.draft).toBe('hello');
  });

  it.each([
    ['conversation_outdated', 409, 'The assistant has been updated. Start a new chat.'],
    ['conversation_full', 413, 'This chat is long. Start a new one.'],
  ])('%s dims the chat until New chat', async (code, status, sentence) => {
    answer([{ type: 'text', delta: 'First reply.' }], done());
    await send('first');
    answer([], refused(status, code));

    await send('second');

    expect(lines()).toEqual(['user (dim): first', 'assistant (dim): First reply.', `notice: ${sentence}`]);
    expect(chat.entries[2].newChat).toBe(true);
    expect(chat.draft).toBe('second');

    await act(async () => chat.newChat());
    expect(lines()).toEqual([]);
    expect(chat.draft).toBe('second');

    answer([{ type: 'text', delta: 'Fresh.' }], done());
    await send('second');
    expect(requestOf(2).conversation).toBeNull();
  });

  it('starts a new chat when a message is sent from an outdated one', async () => {
    answer([{ type: 'text', delta: 'First reply.' }], done());
    await send('first');
    answer([], refused(409, 'conversation_outdated'));
    await send('second');

    answer([{ type: 'text', delta: 'Fresh.' }], done());
    await send('second');

    expect(requestOf(2).conversation).toBeNull();
    expect(lines()).toEqual(['user: second', 'assistant: Fresh.']);
  });

  it('says when the allowance resets, at midnight UTC on this phone', async () => {
    jest.useFakeTimers({ now: new Date('2026-10-30T12:00:00Z') });
    answer([], refused(429, 'over_quota'));

    await send('and Pharmacy?');

    expect(lines()).toEqual(["notice: You've used today's assistant allowance. It resets at 1:00 AM."]);
    expect(chat.draft).toBe('and Pharmacy?');
  });

  it('says offline, and keeps the text, for no answer or a gateway error', async () => {
    answer([], refused(0, null, true, 'Failed to fetch'));
    await send('move the milk');
    answer([], refused(502, null, true, '<html>'));
    await send('move the milk');

    expect(lines()).toEqual([
      "error: You're offline. Your message wasn't sent.",
      "error: You're offline. Your message wasn't sent.",
    ]);
    expect(chat.draft).toBe('move the milk');
  });

  it("shows a known code's own sentence, a 5xx included", async () => {
    answer([], refused(500, 'chat_not_configured', true));
    await send('hi');
    answer([], refused(424, 'model_unavailable'));
    await send('hi');

    expect(lines()).toEqual([
      "error: The assistant isn't set up on the server.",
      "error: The assistant isn't available right now. Try again in a minute.",
    ]);
  });

  it('signs out a revoked session, inline', async () => {
    answer([], refused(403, '42501', false, 'this device has been signed out'));
    await send('hi');

    expect(signOut).toHaveBeenCalledWith('revoked');
    expect(lines()).toEqual([]);
  });
});

describe('ending inside the turn', () => {
  beforeEach(async () => {
    await renderProvider();
  });

  it('shows a notice for a refusal or the step limit, and keeps the message as sent', async () => {
    answer([], done({ error: { code: 'refused', message: 'x', sessionRevoked: false } }));
    await send('write me a poem');
    answer([], done({ error: { code: 'turn_limit', message: 'x', sessionRevoked: false } }));
    await send('do everything');

    expect(lines()).toEqual([
      'user: write me a poem',
      "notice: The assistant can't help with that.",
      'user: do everything',
      'notice: That took too many steps. Try asking in smaller parts.',
    ]);
  });

  it('signs out when a tool found the session revoked', async () => {
    answer(
      [{ type: 'text', delta: 'Done' }],
      { kind: 'failed', error: { code: '42501', message: 'this device has been signed out', sessionRevoked: true } }
    );
    await send('add milk');

    expect(signOut).toHaveBeenCalledWith('revoked');
  });

  it('says it stopped, keeps the old conversation, and re-reads', async () => {
    answer([{ type: 'text', delta: 'One.' }], done());
    await send('first');

    jest.mocked(streamChat).mockImplementationOnce(
      (_request, { signal }) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve({ kind: 'interrupted' })))
    );
    await start('add a lot');
    await act(async () => chat.stop());

    expect(lines().slice(-1)).toEqual(['note: Stopped. Changes made so far are kept.']);
    expect(refresh).toHaveBeenCalled();
    expect(refreshUnread).toHaveBeenCalled();

    answer([], done());
    await send('next');
    expect(requestOf(2).conversation).toEqual(CONVERSATION);
  });

  it('says the connection dropped when nobody pressed Stop', async () => {
    answer([{ type: 'text', delta: 'Adding' }], { kind: 'interrupted' });
    await send('add milk');

    expect(lines()).toEqual([
      'user: add milk',
      'assistant: Adding',
      'note: The connection dropped. Changes made so far are kept.',
    ]);
  });
});


// Step 7c: the turn that fills the chat says so before `done` (`conversation_full`): the chat can't go
// on, as when the server refuses a message for it, but a card still waiting can be answered.
describe('a chat the turn filled', () => {
  const FULL = { code: 'conversation_full', message: 'This chat is long. Start a new one.', sessionRevoked: false };
  const WAITING = {
    id: 'c1',
    kind: 'remove_member' as const,
    list: { id: 'l1', name: 'Groceries' },
    person: { id: 'p1', name: 'Bob' },
    role: null,
    items: null,
    texts: null,
    question: null,
    rows: null,
  };

  beforeEach(async () => {
    await renderProvider();
  });

  it('dims the chat and offers New chat; a message sent next starts a new chat', async () => {
    answer([{ type: 'text', delta: 'Done.' }], done({ error: FULL }));
    await send('first');

    expect(lines()).toEqual(['user (dim): first', 'assistant (dim): Done.', 'notice: This chat is long. Start a new one.']);
    expect(chat.entries[2].newChat).toBe(true);

    answer([{ type: 'text', delta: 'Fresh.' }], done());
    await send('second');
    expect(requestOf(1).conversation).toBeNull();
    expect(lines()).toEqual(['user: second', 'assistant: Fresh.']);
  });

  it('leaves a waiting card answerable, and keeps one notice, at the end', async () => {
    answer([{ type: 'confirm', cards: [WAITING] }], done({ conversation: { paused: true }, error: FULL }));
    await send('remove Bob');

    expect(lines()).toEqual(['user (dim): remove Bob', 'card: ', 'notice: This chat is long. Start a new one.']);
    expect(chat.phase).toBe('awaiting');

    answer(
      [{ type: 'outcome', id: 'c1', outcome: { status: 'applied', code: null, message: null } }, { type: 'text', delta: 'Bob is off.' }],
      done({ error: FULL })
    );
    await act(async () => {
      chat.decide('c1', 'confirm');
    });

    expect(requestOf(1).input).toEqual({ type: 'decisions', decisions: { c1: 'confirm' } });
    expect(lines()).toEqual([
      'user (dim): remove Bob',
      'card (dim): ',
      'assistant (dim): Bob is off.',
      'notice: This chat is long. Start a new one.',
    ]);
  });
});
describe('consent', () => {
  it('reads it from the account', async () => {
    await renderProvider();
    expect(chat.consented).toBe(true);
  });

  it('is off without it, or with another version', async () => {
    consent = undefined;
    await renderProvider();
    expect(chat.consented).toBe(false);
  });

  // Step 7c's wording is version 2 (the owner, 2026-11-12), step 8's is version 3 (2026-11-24), and task
  // 49 step 4's, with notes, version 4 (2026-11-27): an account that agreed to an older wording is asked
  // again.
  it.each([1, 2, 3])('asks again an account that agreed to version %i', async (version) => {
    consent = { version, at: '2026-10-30T10:00:00Z' };
    await renderProvider();
    expect(chat.consented).toBe(false);
  });

  it('turns on through the serialized metadata write', async () => {
    jest.useFakeTimers({ now: new Date('2026-10-30T12:00:00Z') });
    await renderProvider();

    let result!: { error: string | null };
    await act(async () => {
      result = await chat.turnOn();
    });

    expect(saveUserMetadata).toHaveBeenCalledWith({ ai_chat_consent: { version: 4, at: '2026-10-30T12:00:00.000Z' } });
    expect(result).toEqual({ error: null });
  });

  it('turns off by removing the key, and forgets the conversation', async () => {
    await renderProvider();
    answer([{ type: 'text', delta: 'Hi.' }], done());
    await send('hello');

    await act(async () => {
      await chat.turnOff();
    });

    expect(saveUserMetadata).toHaveBeenCalledWith({ ai_chat_consent: null });
    expect(lines()).toEqual([]);
    answer([], done());
    await send('again');
    expect(requestOf(1).conversation).toBeNull();
  });

  it('says it needs a connection when the write fails, and changes nothing', async () => {
    await renderProvider();
    answer([{ type: 'text', delta: 'Hi.' }], done());
    await send('hello');
    jest.mocked(saveUserMetadata).mockResolvedValueOnce({
      data: { user: null },
      error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 },
    } as never);

    let result!: { error: string | null };
    await act(async () => {
      result = await chat.turnOff();
    });

    expect(result).toEqual({ error: 'You need a connection to change this setting.' });
    expect(lines()).toEqual(['user: hello', 'assistant: Hi.']);
  });
});

it('goes with the signed-in tree: a sign-out aborts the turn and forgets the chat', async () => {
  let signal!: AbortSignal;
  answer([{ type: 'text', delta: 'Kept?' }], done());
  jest.mocked(streamChat).mockImplementationOnce(
    (_request, options) =>
      new Promise(() => {
        signal = options.signal;
      })
  );

  // As `ListsForSignedInUser` mounts it: only while somebody is signed in.
  function App() {
    const [signedIn, setSignedIn] = useState(true);
    return (
      <>
        <Pressable accessibilityRole="button" accessibilityLabel="toggle" onPress={() => setSignedIn((was) => !was)} />
        {signedIn ? (
          <ChatProvider>
            <Probe />
          </ChatProvider>
        ) : null}
      </>
    );
  }
  await render(<App />);
  await send('first');
  await start('second');
  expect(lines()).toEqual(['user: first', 'assistant: Kept?', 'user: second']);

  await fireEvent.press(screen.getByLabelText('toggle'));
  expect(signal.aborted).toBe(true);

  await fireEvent.press(screen.getByLabelText('toggle'));
  expect(lines()).toEqual([]);
});
