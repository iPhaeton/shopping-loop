import AsyncStorage from '@react-native-async-storage/async-storage';
import { i18n, type Messages } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { ChatCard, ChatCardKind } from '../lib/chatApi/types';
import { fetchLists } from '../lib/listsApi';
import { fetchNotifications, fetchUnreadCount } from '../lib/notificationsApi';
import type { Notification } from '../lib/notificationsApi/types';
import { fetchProfile } from '../lib/profileApi';
import { chatMessage } from '../lib/serverMessages';
import { supabase } from '../lib/supabase';
import type { ChatScreenProps, ListsScreenProps, NotificationsScreenProps } from '../navigation/types';
import { ChatScreen } from '../screens/ChatScreen';
import { voiceNoteText } from '../screens/ChatScreen/utils';
import { ListsScreen } from '../screens/ListsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { useChat } from '../state/ChatContext/useChat';
import type { ChatEntry } from '../state/ChatContext/types';
import { listSortedNote, listsSortedNote, openedNote, openedPageNote, themeNote, unsavedNote } from '../state/chatNotes';
import { ListsProvider } from '../state/ListsContext';
import { NotificationsProvider } from '../state/NotificationsContext';
import { SessionProvider } from '../state/SessionContext';
import { SortProvider } from '../state/SortContext';
import type { List } from '../state/types';
import { LOCALES } from './locales/constants';
import type { AppLocale } from './locales/types';

/**
 * Every shipped catalog renders: Lists and Notifications, the two screens with the most plurals and
 * names, and Chat, with every kind of card the assistant draws, in each of the 21 catalogs. A
 * translation Lingui cannot compile is shown as its raw ICU source rather than thrown, so the check
 * is that no `{` or `plural,` reaches the screen — in text or in what VoiceOver reads. Rows cover each
 * role, the three kinds of notification, and ages in minutes, hours and days; cards cover one and
 * several items, so the plurals render.
 *
 * The mocks are the three screens' own suites', with one provider tree for Lists and Notifications,
 * as `App.tsx` has it. Chat reads only `useChat`, stubbed as its own suite does; a note's text is
 * made when the note is added, so the chat's notes are made here, in the catalog under test.
 */
jest.mock('../lib/listsApi', () => ({
  fetchLists: jest.fn(),
  fetchListCounts: jest.fn(async () => ({ counts: { owned: 2, total: 3 }, error: null })),
  fetchList: jest.fn(async () => ({ list: null, error: null })),
  fetchItems: jest.fn(async () => ({ items: [], next: null, error: null })),
  fetchItem: jest.fn(async () => ({ item: null, error: null })),
}));
jest.mock('../lib/notificationsApi', () => ({
  fetchNotifications: jest.fn(),
  fetchUnreadCount: jest.fn(),
  markNotificationsRead: jest.fn(async () => ({ error: null, verdict: 'ok' })),
  acceptInvitation: jest.fn(),
  declineInvitation: jest.fn(),
  blockInviter: jest.fn(),
}));
jest.mock('../lib/listsChannel', () => ({ subscribeToChanges: jest.fn(() => () => {}) }));
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signInWithOtp: jest.fn(),
      verifyOtp: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));
jest.mock('../lib/googleSignIn', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('../lib/appleSignIn', () => ({ signInWithApple: jest.fn() }));
jest.mock('../lib/profileApi', () => ({ fetchProfile: jest.fn(), setName: jest.fn() }));
jest.mock('../state/ChatContext/useChat', () => ({ useChat: jest.fn() }));

const auth = supabase.auth as unknown as { getSession: jest.Mock; onAuthStateChange: jest.Mock };

const MINUTE = 60_000;
const before = (minutes: number) => new Date(Date.now() - minutes * MINUTE - 5_000).toISOString();

function list(id: string, name: string, role: List['role']): List {
  return { id, name, role, deletedAt: null, joinedAt: before(10), itemsLoaded: false, items: [], nextLive: null, nextBin: null };
}

const LISTS = [list('l1', 'Weekend BBQ', 'owner'), list('l2', 'Camping trip', 'writer'), list('l3', 'Hardware store', 'reader')];

const common = { readAt: null, actorId: 'u2', actorName: 'Maya', listName: 'Weekend BBQ' };
const NOTIFICATIONS: Notification[] = [
  { ...common, id: 'n1', kind: 'list_invitation', createdAt: before(2), listId: 'x1', invitationId: 'i1', role: 'writer', status: 'pending', available: true },
  { ...common, id: 'n2', kind: 'list_invitation', createdAt: before(5), listId: 'x2', invitationId: 'i2', role: 'owner', status: 'accepted', available: true },
  { ...common, id: 'n3', kind: 'list_invitation', createdAt: before(30), listId: 'x3', invitationId: 'i3', role: 'reader', status: 'declined', available: true },
  { ...common, id: 'n4', kind: 'invitation_accepted', createdAt: before(60), listId: 'l1', actorName: 'Sam' },
  { ...common, id: 'n5', kind: 'invitation_declined', createdAt: before(3 * 24 * 60), listId: 'l2', listName: 'Camping trip', readAt: before(1) },
];

const BBQ = { id: 'l1', name: 'Weekend BBQ' };
const MAYA = { id: 'p1', name: 'Maya' };
const onBbq = (name: string, n: number) => ({ id: `i${n}`, name, list: BBQ });
const THREE = [onBbq('Charcoal', 1), onBbq('Corn', 2), onBbq('Buns', 3)];

const card = (kind: ChatCardKind, more: Partial<ChatCard> = {}, rest: Partial<ChatEntry> = {}): ChatEntry => ({
  id: 0,
  kind: 'card',
  text: '',
  card: { id: `c-${kind}`, kind, list: BBQ, person: MAYA, role: null, items: null, texts: null, question: null, rows: null, ...more },
  ...rest,
});

/**
 * Every kind of card, plurals at one and at three, a role, an answered card saying what it is doing,
 * a batch partly done, and a choose card; then the notes and notices the conversation adds, made in
 * the catalog under test, each with its placeholders filled.
 */
function chatEntries(): ChatEntry[] {
  const cards = [
    card('invite', { role: 'reader' }),
    card('set_role', { role: 'owner' }),
    card('remove_member'),
    card('leave_list', { person: null }),
    card('withdraw_invitation', {}, { decision: 'confirm' }),
    card('block', { list: null }),
    card('delete_items', { list: null, person: null, items: THREE }),
    card('delete_items', { list: null, person: null, items: [onBbq('Charcoal', 1)] }, {
      decision: 'confirm',
      outcome: { status: 'partly_applied', code: null, message: null, counts: { done: 2, total: 3 } },
    }),
    card('delete_list', { person: null }),
    card('accept'),
    card('unblock', { list: null }),
    card('add_items', { person: null, texts: ['Charcoal', 'Corn', 'Buns'] }),
    card('add_items', { person: null, texts: ['Charcoal'] }),
    card('rename_item', { list: null, person: null, items: THREE, texts: ['Coal', 'Maize', 'Rolls'] }),
    card('rename_item', { list: null, person: null, items: [onBbq('Charcoal', 1)], texts: ['Coal'] }),
    card('rename_list', { person: null, texts: ['Garden party'] }),
    card('create_list', { list: null, person: null, texts: ['Garden party'] }),
    card('set_note', { list: null, person: null, items: THREE, texts: ['The big bag', '', 'Six'] }),
    card('set_note', { list: null, person: null, items: [onBbq('Charcoal', 1)], texts: ['The big bag'] }, { decision: 'confirm' }),
    ...(['tick_items', 'untick_items', 'restore_items'] as const).flatMap((kind) => [
      card(kind, { list: null, person: null, items: THREE }),
      card(kind, { list: null, person: null, items: [onBbq('Charcoal', 1)] }, { decision: 'confirm' }),
    ]),
    card('restore_list', { person: null }),
    card('decline'),
    card('decline', {}, { decision: 'confirm' }),
    card('choose', { list: null, person: null, question: 'Which list?', rows: [BBQ, { id: 'l2', name: 'Weekend BBQ 2' }] }),
  ];
  const notes = [
    themeNote('night'),
    listsSortedNote({ az: 'asc', date: 'desc' }),
    listSortedNote(BBQ.name, { todo: 'first', az: null, date: 'asc' }),
    openedNote('ListDetail', BBQ.name, true),
    openedNote('Sharing', BBQ.name, false),
    openedNote('BlockedPeople', null, false),
    openedPageNote('privacy'),
    unsavedNote(),
  ].map((text): ChatEntry => ({ id: 0, kind: 'note', text: text ?? '' }));
  const notices = [
    chatMessage('over_quota', { resetsAt: '01:00' }),
    chatMessage('conversation_full', { resetsAt: '' }),
    voiceNoteText({ kind: 'refused', forGood: true }),
  ].map((text): ChatEntry => ({ id: 0, kind: 'notice', text: text ?? '' }));
  return [...cards, ...notes, ...notices].map((entry, index) => ({ ...entry, id: index + 1 }));
}

const chat = (entries: ChatEntry[], consented: boolean): ReturnType<typeof useChat> => ({
  entries,
  phase: 'awaiting',
  working: null,
  usage: null,
  draft: '',
  setDraft: jest.fn(),
  consented,
  consentAsked: false,
  send: jest.fn(),
  decide: jest.fn(),
  stop: jest.fn(),
  newChat: jest.fn(),
  turnOn: jest.fn(),
  turnOff: jest.fn(),
});

const catalog = (locale: AppLocale) => (require(`../locales/${locale}/messages`) as { messages: Messages }).messages;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.mocked(fetchLists).mockImplementation(async (stream) => ({ lists: stream === 'live' ? LISTS : [], next: null, error: null }));
  jest.mocked(fetchNotifications).mockResolvedValue({ notifications: NOTIFICATIONS, cursor: null, error: null, retryable: false });
  jest.mocked(fetchUnreadCount).mockResolvedValue({ count: 2, error: null, retryable: false });
  jest.mocked(fetchProfile).mockResolvedValue({ name: 'Alice', error: null });
  auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: jest.fn() } } });
});

afterAll(() => {
  i18n.activate('en');
});

function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider i18n={i18n}>
      <SessionProvider>
        <SortProvider>
          <ListsProvider userId="u1" onSessionRevoked={() => {}}>
            <NotificationsProvider>{children}</NotificationsProvider>
          </ListsProvider>
        </SortProvider>
      </SessionProvider>
    </I18nProvider>
  );
}

type Node = { props?: Record<string, unknown>; children?: (Node | string)[] | null } | string;

/** Every string the screen draws or hands to VoiceOver. */
function shownText(node: Node | Node[] | null, found: string[] = []): string[] {
  if (node === null) return found;
  if (Array.isArray(node)) {
    for (const child of node) shownText(child, found);
    return found;
  }
  if (typeof node === 'string') {
    found.push(node);
    return found;
  }
  for (const prop of ['accessibilityLabel', 'accessibilityHint', 'placeholder'] as const) {
    if (typeof node.props?.[prop] === 'string') found.push(node.props[prop] as string);
  }
  shownText(node.children ?? null, found);
  return found;
}

/** `shown` is a text the screen must draw, so an empty render can't pass. */
function expectNoSource(shown = 'Weekend BBQ') {
  const text = shownText(screen.toJSON() as Node | Node[] | null);
  expect(text.join('\n')).toContain(shown);
  for (const line of text) {
    expect(line).not.toContain('{');
    expect(line).not.toContain('plural,');
  }
}

describe.each(LOCALES)('%s', (locale) => {
  beforeAll(() => {
    i18n.load(locale, catalog(locale));
    i18n.activate(locale);
  });

  it('renders Lists', async () => {
    const navigation = { navigate: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => () => {}) };
    await render(
      <Providers>
        <ListsScreen {...({ navigation, route: { params: undefined } } as unknown as ListsScreenProps)} />
      </Providers>
    );
    await waitFor(() => expect(screen.getAllByLabelText(/Weekend BBQ/).length).toBeGreaterThan(0));
    await act(async () => {});
    expectNoSource();
  });

  it('renders Notifications', async () => {
    const navigation = { navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => () => {}) };
    await render(
      <Providers>
        <NotificationsScreen {...({ navigation } as unknown as NotificationsScreenProps)} />
      </Providers>
    );
    await waitFor(() => expect(fetchNotifications).toHaveBeenCalled());
    await waitFor(() => expect(screen.getAllByText(/Weekend BBQ/).length).toBeGreaterThan(0));
    await act(async () => {});
    expectNoSource();
  });

  it('renders Chat, with every kind of card and note', async () => {
    jest.mocked(useChat).mockReturnValue(chat(chatEntries(), true));
    const navigation = { goBack: jest.fn(), navigate: jest.fn() };
    await render(
      <I18nProvider i18n={i18n}>
        <ChatScreen {...({ navigation, route: { params: undefined } } as unknown as ChatScreenProps)} />
      </I18nProvider>
    );
    expect(screen.getAllByText('Garden party').length).toBeGreaterThan(0);
    expectNoSource();
  });

  it('renders a new Chat under its consent sheet', async () => {
    jest.mocked(useChat).mockReturnValue(chat([], false));
    const navigation = { goBack: jest.fn(), navigate: jest.fn() };
    await render(
      <I18nProvider i18n={i18n}>
        <ChatScreen {...({ navigation, route: { params: undefined } } as unknown as ChatScreenProps)} />
      </I18nProvider>
    );
    expectNoSource('Anthropic');
  });
});
