import { useLingui } from '@lingui/react';
import { t } from '@lingui/core/macro';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Linking } from 'react-native';

import {
  localIso,
  streamChat,
  type ChatCard,
  type ChatCardOutcome,
  type ChatDecision,
  type ChatDeviceContext,
  type ChatEvent,
  type ChatFailure,
  type ChatInput,
  type ChatScreenName,
  type ChatUsage,
  type Conversation,
} from '../../lib/chatApi';
import { deviceTimeZone } from '../../lib/deviceTimeZone';
import { chatMessage, serverMessage } from '../../lib/serverMessages';
import { siteUrl } from '../../lib/siteLinks';
import type { ThemePreference } from '../../lib/themePreference';
import { saveUserMetadata } from '../../lib/userMetadata';
import { navigationRef } from '../../navigation/navigationRef';
import type { Direction, ItemSort, ListSort } from '../arrange';
import {
  droppedNote,
  listSortedNote,
  listsSortedNote,
  offlineError,
  openedNote,
  openedPageNote,
  stoppedNote,
  themeNote,
  unsavedNote,
  workingText,
} from '../chatNotes';
import { useLists } from '../ListsContext';
import { useNotifications } from '../NotificationsContext';
import { clockTime } from '../resolveTheme';
import { useSession } from '../SessionContext';
import { useSorts } from '../SortContext';
import { useTheme } from '../ThemeContext';
import type { List } from '../types';

/**
 * One thing the Chat screen draws, in order. A list of typed entries, so step 7's cards join it as
 * more kinds.
 *
 * - `user`: a message as sent.
 * - `assistant`: the reply, as it streams.
 * - `aside`: text the model wrote and then called a tool — its notes to itself, or progress such as
 *   "Najpierw sprawdzę…" — drawn fainter than a reply (see `ChatProvider`).
 * - `note`: what the app did, a device action or an unsaved outbox.
 * - `error`: something failed.
 * - `notice`: the assistant can't go on as asked; `newChat` puts a New chat button under it.
 * - `card` (step 6): a call waiting for the user's tap, with the `decision` tapped and, once the
 *   server has run or cancelled it, its `outcome`. `text` is empty.
 *
 * `dim` fades an entry of a chat that can't go on (outdated, full) until New chat.
 */
export type ChatEntry = {
  id: number;
  kind: 'user' | 'assistant' | 'aside' | 'note' | 'error' | 'notice' | 'card';
  text: string;
  dim?: boolean;
  newChat?: boolean;
  card?: ChatCard;
  decision?: ChatDecision;
  outcome?: ChatCardOutcome;
};

/** `awaiting` (step 6): no turn runs, and cards wait for the user's tap. */
export type ChatPhase = 'idle' | 'sending' | 'streaming' | 'awaiting';

type ChatContextValue = {
  entries: ChatEntry[];
  /** `sending` until the stream answers, then `streaming` until the turn ends; `awaiting` while cards wait. */
  phase: ChatPhase;
  /** A tool is running: `read` only looks things up, `write` changes something. */
  working: 'read' | 'write' | null;
  /** The allowance after the last turn, as `done` reported it. */
  usage: ChatUsage | null;
  /** The composer's text. Here rather than in the screen, so it survives Chat being popped. */
  draft: string;
  setDraft: (text: string) => void;
  /** The account has agreed to the assistant (D9): `user_metadata.ai_chat_consent`. */
  consented: boolean;
  /** The server refused a message for want of consent, though this device thought it had it. */
  consentAsked: boolean;
  /**
   * Sends a message. Refused while a turn runs, and for blank text. Sent while cards wait, it cancels
   * them: the server says so, card by card (`outcome`).
   */
  send: (text: string, openListId?: string) => Promise<void>;
  /**
   * Answers one card. Once every card of the paused turn has its answer, they all go in one request,
   * which resumes the turn. Refused while a turn runs, or for a card already answered.
   */
  decide: (cardId: string, decision: ChatDecision) => void;
  /** Aborts the turn in flight. What it already wrote stays written. */
  stop: () => void;
  /** Forgets the conversation. Refused while a turn runs. */
  newChat: () => void;
  turnOn: () => Promise<{ error: string | null }>;
  /** Withdraws consent and forgets the conversation. */
  turnOff: () => Promise<{ error: string | null }>;
};

const ChatContext = createContext<ChatContextValue | null>(null);

/** How long a send waits for this phone's queued writes to land, so the assistant reads them. */
const OUTBOX_WAIT_MS = 5000;

/** The consent this app asks for (D9). A new wording would be a new version, asked again. */
const CONSENT_VERSION = 1;

/** The tools that only read. Any other tool, device actions included, makes changes. */
const READS: ReadonlySet<string> = new Set([
  'list_lists',
  'list_items',
  'list_members',
  'find_people',
  'list_notifications',
  'list_blocked_people',
  'get_account',
]);

const SCREENS: readonly string[] = ['Lists', 'ListDetail', 'Sharing', 'Account', 'Notifications', 'BlockedPeople'];

/**
 * The AI assistant's conversation (task 36), in memory, for as long as somebody is signed in: it is
 * mounted inside `ListsForSignedInUser` (`App.tsx`), so a sign-out unmounts it and the conversation
 * goes with it (D7). Above the navigator, so it outlives the Chat screen: a turn keeps streaming
 * while Chat is closed, and Chat shows it all when it comes back.
 *
 * **One turn at a time.** `send` posts the message with the conversation so far and the phone's
 * context, and the reply streams in as entries. The server stores nothing; the next `send` hands back
 * the conversation the last `done` returned.
 *
 * **Device actions** (step 3's table) are applied the moment each arrives: the theme, the sorts, a
 * screen opened through the navigator's ref (the one navigation outside a screen), and a site page.
 * The chat cannot sign out or delete the account (step 6, request 6): an action by those names is
 * unknown here, like any other a newer server might send.
 *
 * **Cards** (step 6): six calls wait for the user's tap. A `confirm` event pauses the turn with one
 * card per call; once each has Confirm or Cancel, the answers go back together (`decide`), and each
 * card shows what its call did from the `outcome` event, whatever the model says next. A message sent
 * instead cancels them. A request that fails before any outcome leaves the cards to be answered again.
 *
 * **Text the model writes before it calls a tool** streams like any reply, and becomes an `aside`
 * when the `status` event shows a tool followed it. Not hidden, because it may be the turn's only
 * answer — text before a last `open_screen`, or before a card — and Haiku's progress lines are worth
 * seeing; not left as the reply, because Sonnet's English notes to itself in a Russian chat ("Exact
 * match is Celina Test; invite.") would read as the answer (step 4).
 *
 * **A refused session** (`sessionRevoked`) signs this device out, inline, as every screen that
 * makes a synchronous RPC does (`session-revoked-write-redirects`).
 *
 * Plain `useState`: `ListsContext` is the only file under `src/` allowed `useReducer`.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const { lists, pending, refresh } = useLists();
  const { refreshUnread } = useNotifications();
  const { preference, setPreference } = useTheme();
  const { listSort, itemSortFor, setListSort, setItemSort } = useSorts();
  const { state, signOut } = useSession();
  const { i18n } = useLingui();

  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [phase, setPhase] = useState<ChatPhase>('idle');
  const [working, setWorking] = useState<'read' | 'write' | null>(null);
  const [usage, setUsage] = useState<ChatUsage | null>(null);
  const [draft, setDraft] = useState('');
  const [consentAsked, setConsentAsked] = useState(false);

  const conversation = useRef<Conversation | null>(null);
  const abort = useRef<AbortController | null>(null);
  const stopped = useRef(false);
  const busy = useRef(false);
  const staleRef = useRef(false);
  const live = useRef(true);
  // Bumped by every reset: a turn that a reset cut short must not write into the chat after it.
  const generation = useRef(0);
  const nextId = useRef(1);
  // The paused turn's cards still waiting for their outcome, each with the answer tapped so far.
  const cards = useRef<Map<string, ChatDecision | null> | null>(null);
  // The list the last message was sent from: a decisions request sends the same context.
  const lastListId = useRef<string | undefined>(undefined);

  // The latest of everything a turn reads after an await: the context it sends, the names its notes
  // use, and what its device actions call.
  const latest = useRef({
    lists,
    pending,
    preference,
    listSort,
    itemSortFor,
    setPreference,
    setListSort,
    setItemSort,
    signOut,
    refresh,
    refreshUnread,
    locale: i18n.locale,
  });
  useEffect(() => {
    latest.current = {
      lists,
      pending,
      preference,
      listSort,
      itemSortFor,
      setPreference,
      setListSort,
      setItemSort,
      signOut,
      refresh,
      refreshUnread,
      locale: i18n.locale,
    };
  });

  // Each send waiting for the outbox, resolved when it empties.
  const waiters = useRef(new Set<() => void>());
  useEffect(() => {
    if (pending !== 0) return;
    for (const resolve of waiters.current) resolve();
    waiters.current.clear();
  }, [pending]);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      abort.current?.abort();
    };
  }, []);

  const metadata = state.status === 'signedIn' ? state.session.user.user_metadata : undefined;
  const consented =
    (metadata?.ai_chat_consent as { version?: unknown } | null | undefined)?.version === CONSENT_VERSION;

  const add = useCallback((entry: Omit<ChatEntry, 'id'>): number => {
    const id = nextId.current++;
    setEntries((current) => [...current, { ...entry, id }]);
    return id;
  }, []);

  const reset = useCallback(() => {
    generation.current += 1;
    abort.current?.abort();
    abort.current = null;
    busy.current = false;
    conversation.current = null;
    cards.current = null;
    staleRef.current = false;
    setEntries([]);
    setPhase('idle');
    setWorking(null);
    setUsage(null);
  }, []);

  /** Resolves `true` once nothing is queued, or `false` after `ms`, or at once when aborted. */
  const waitForSaved = useCallback((ms: number, signal: AbortSignal) => {
    if (latest.current.pending === 0) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      const done = (saved: boolean) => {
        clearTimeout(timer);
        waiters.current.delete(onSaved);
        signal.removeEventListener('abort', onAbort);
        resolve(saved);
      };
      const onSaved = () => done(true);
      const onAbort = () => done(false);
      const timer = setTimeout(() => done(false), ms);
      waiters.current.add(onSaved);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }, []);

  /** Runs a device action as `action` delivers it, and says what it did. */
  const applyAction = useCallback(
    (name: string, input: unknown) => {
      const app = latest.current;
      const args = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
      const nameOf = (listId: unknown) => app.lists.find((list) => list.id === listId)?.name ?? null;
      const ignore = () => {
        if (__DEV__) console.warn(`chat: ignored the action ${name}`);
      };

      switch (name) {
        case 'set_theme': {
          const theme = args.theme;
          if (theme !== 'day' && theme !== 'night' && theme !== 'auto') return ignore();
          app.setPreference(theme);
          add({ kind: 'note', text: themeNote(theme) });
          return;
        }
        case 'set_sort': {
          const { listId, todo, az, date } = args;
          if (!isDirection(date) || !(az === null || isDirection(az))) return ignore();
          if (listId === null || listId === undefined) {
            const sort: ListSort = { az, date };
            app.setListSort(sort);
            add({ kind: 'note', text: listsSortedNote(sort) });
            return;
          }
          if (typeof listId !== 'string' || !(todo === null || todo === 'first' || todo === 'last')) return ignore();
          const sort: ItemSort = { todo, az, date };
          app.setItemSort(listId, sort);
          const list = nameOf(listId);
          if (list !== null) add({ kind: 'note', text: listSortedNote(list, sort) });
          return;
        }
        case 'open_screen': {
          const { screen, listId, showDeleted } = args;
          if (typeof screen !== 'string' || !SCREENS.includes(screen) || !navigationRef.isReady()) return ignore();
          const bin = showDeleted === true;
          if (screen === 'ListDetail' || screen === 'Sharing') {
            if (typeof listId !== 'string') return ignore();
            if (screen === 'ListDetail') navigationRef.navigate('ListDetail', { listId, showDeleted: bin }, { pop: true });
            else navigationRef.navigate('Sharing', { listId }, { pop: true });
          } else if (screen === 'Lists') {
            navigationRef.navigate('Lists', { showDeleted: bin }, { pop: true });
          } else {
            navigationRef.navigate(screen as 'Account' | 'Notifications' | 'BlockedPeople', undefined, { pop: true });
          }
          const text = openedNote(screen as ChatScreenName, nameOf(listId), bin);
          if (text !== null) add({ kind: 'note', text });
          return;
        }
        case 'open_site_page': {
          const page = args.page;
          if (page !== 'privacy' && page !== 'terms' && page !== 'support') return ignore();
          void Linking.openURL(siteUrl(page, app.locale)).catch(() => {});
          add({ kind: 'note', text: openedPageNote(page) });
          return;
        }
        // An older app meeting a newer server, or a server that never sends it — signing out and
        // deleting the account are done on Account (step 6): an action it does not know is left alone.
        default:
          return ignore();
      }
    },
    [add]
  );

  /**
   * One request and its stream: a message, or the answers to a paused turn's cards. A message shows
   * as sent at once, waits for this phone's queued writes first, and goes back into the composer if
   * the server never read it; answers that never reached the server leave their cards to be tapped
   * again.
   */
  const turn = useCallback(
    async (input: ChatInput, openListId: string | undefined) => {
      busy.current = true;
      const mine = generation.current;
      const current = () => live.current && generation.current === mine;
      const controller = new AbortController();
      abort.current = controller;
      stopped.current = false;
      const message = input.type === 'message' ? input.text : null;

      const userEntry = message !== null ? add({ kind: 'user', text: message }) : null;
      if (message !== null) setDraft('');
      setPhase('sending');
      setConsentAsked(false);

      const finish = () => {
        busy.current = false;
        abort.current = null;
        setPhase(cards.current ? 'awaiting' : 'idle');
        setWorking(null);
      };
      // Refused before the server read it: a message as if never sent, its text back in the
      // composer; answers as if never tapped, on every card still without an outcome.
      const unsend = () => {
        if (message !== null) {
          setEntries((all) => all.filter((entry) => entry.id !== userEntry));
          setDraft((now) => (now === '' ? message : now));
        } else {
          reopenCards();
        }
      };
      const reopenCards = () => {
        const waiting = cards.current;
        if (!waiting) return;
        for (const id of waiting.keys()) waiting.set(id, null);
        setEntries((all) =>
          all.map((entry) => (entry.card && waiting.has(entry.card.id) ? { ...entry, decision: undefined } : entry))
        );
      };

      if (message !== null && latest.current.pending > 0) {
        const saved = await waitForSaved(OUTBOX_WAIT_MS, controller.signal);
        if (!current()) return;
        if (controller.signal.aborted) {
          unsend();
          return finish();
        }
        if (!saved) add({ kind: 'note', text: unsavedNote() });
      }

      // The reply streams into this entry, until a tool call, a note or a card closes it. `replies`
      // keeps each reply's text as it grows, to be read out once at the end.
      let open: number | null = null;
      const replies = new Map<number, string>();
      let lastWorking: 'read' | 'write' | null = null;

      const onEvent = (event: ChatEvent) => {
        if (!current()) return;
        setPhase('streaming');
        switch (event.type) {
          case 'text': {
            if (open === null) {
              // Text after a tool call arrives behind a blank line; a new entry needs none.
              const start = event.delta.replace(/^\s+/, '');
              if (start === '') return;
              const id = nextId.current++;
              open = id;
              replies.set(id, start);
              setEntries((all) => [...all, { id, kind: 'assistant', text: start }]);
            } else {
              const id = open;
              replies.set(id, (replies.get(id) ?? '') + event.delta);
              setEntries((all) => all.map((entry) => (entry.id === id ? { ...entry, text: entry.text + event.delta } : entry)));
            }
            lastWorking = null;
            setWorking(null);
            return;
          }
          case 'status': {
            if (open !== null) {
              const id = open;
              replies.delete(id);
              setEntries((all) =>
                all.map((entry) => (entry.id === id ? { ...entry, kind: 'aside', text: entry.text.trimEnd() } : entry))
              );
              open = null;
            }
            const kind = READS.has(event.tool) ? 'read' : 'write';
            if (kind !== lastWorking) AccessibilityInfo.announceForAccessibility(workingText(kind));
            lastWorking = kind;
            setWorking(kind);
            return;
          }
          case 'action':
            open = null;
            applyAction(event.name, event.args);
            return;
          case 'confirm': {
            open = null;
            cards.current = new Map(event.cards.map((card) => [card.id, null]));
            const shown = event.cards.map((card): ChatEntry => ({ id: nextId.current++, kind: 'card', text: '', card }));
            setEntries((all) => [...all, ...shown]);
            return;
          }
          case 'outcome': {
            const waiting = cards.current;
            waiting?.delete(event.id);
            if (waiting?.size === 0) cards.current = null;
            setEntries((all) =>
              all.map((entry) => (entry.card?.id === event.id ? { ...entry, outcome: event.outcome } : entry))
            );
            return;
          }
          case 'unexpected':
            // A newer server's event, or a card this app can't draw: it can't be answered here, so
            // the user hears that the app needs an update. A message sent next cancels it.
            if (__DEV__) console.warn(`chat: unexpected event ${event.event}`);
            if (event.event === 'confirm') add({ kind: 'error', text: genericError() });
            return;
        }
      };

      const outcome = await streamChat(
        { conversation: conversation.current, input, context: deviceContext(latest.current, openListId) },
        { onEvent, signal: controller.signal }
      );
      if (!current()) return;
      const app = latest.current;

      switch (outcome.kind) {
        case 'done': {
          conversation.current = outcome.conversation;
          setUsage(outcome.usage);
          if (outcome.error) add(streamErrorEntry(outcome.error, app.locale));
          if (outcome.wrote) {
            void app.refresh();
            void app.refreshUnread();
          }
          break;
        }
        case 'failed':
          if (outcome.error.sessionRevoked) {
            finish();
            void app.signOut('revoked');
            return;
          }
          if (message === null) reopenCards();
          add(streamErrorEntry(outcome.error, app.locale));
          break;
        case 'interrupted':
          // The conversation stays the one from before: the server never sent the new one.
          if (message === null) reopenCards();
          add({ kind: 'note', text: stopped.current ? stoppedNote() : droppedNote() });
          void app.refresh();
          void app.refreshUnread();
          break;
        case 'refused': {
          unsend();
          const { code, sessionRevoked } = outcome.error;
          if (sessionRevoked) {
            finish();
            void app.signOut('revoked');
            return;
          }
          if (code === 'consent_required') {
            setConsentAsked(true);
          } else if (code === 'conversation_outdated' || code === 'conversation_full') {
            staleRef.current = true;
            cards.current = null;
            setEntries((all) => all.map((entry) => ({ ...entry, dim: true })));
            add({ kind: 'notice', text: chatMessage(code, { resetsAt: '' })!, newChat: true });
          } else if (code === 'over_quota') {
            add({ kind: 'notice', text: chatMessage(code, { resetsAt: resetTime(app.locale) })! });
          } else {
            add({
              kind: 'error',
              text:
                (code !== null ? chatMessage(code, { resetsAt: '' }) : null) ??
                (outcome.retryable ? offlineError() : serverMessage(outcome.error)),
            });
          }
          break;
        }
      }

      finish();
      // The whole reply, once, as it ended — never word by word.
      const said = [...replies.values()].join('\n\n').trim();
      if (outcome.kind === 'done' && said) AccessibilityInfo.announceForAccessibility(said);
    },
    [add, applyAction, waitForSaved]
  );

  const send = useCallback(
    async (raw: string, openListId?: string) => {
      const text = raw.trim();
      if (!text || busy.current) return;
      // An outdated or full chat can't go on: a message sent from it starts a new one.
      if (staleRef.current) reset();
      lastListId.current = openListId;
      await turn({ type: 'message', text }, openListId);
    },
    [reset, turn]
  );

  const decide = useCallback(
    (cardId: string, decision: ChatDecision) => {
      const waiting = cards.current;
      if (busy.current || !waiting || waiting.get(cardId) !== null) return;
      waiting.set(cardId, decision);
      setEntries((all) => all.map((entry) => (entry.card?.id === cardId ? { ...entry, decision } : entry)));
      if ([...waiting.values()].some((answer) => answer === null)) return;
      const decisions = Object.fromEntries(waiting) as Record<string, ChatDecision>;
      void turn({ type: 'decisions', decisions }, lastListId.current);
    },
    [turn]
  );

  const stop = useCallback(() => {
    if (!abort.current) return;
    stopped.current = true;
    abort.current.abort();
  }, []);

  const newChat = useCallback(() => {
    if (busy.current) return;
    reset();
  }, [reset]);

  const turnOn = useCallback(async () => {
    const { error } = await saveUserMetadata({
      ai_chat_consent: { version: CONSENT_VERSION, at: new Date().toISOString() },
    });
    if (error) return { error: consentFailure(error) };
    if (live.current) setConsentAsked(false);
    return { error: null };
  }, []);

  // GoTrue merges `data` into `user_metadata` key by key; a `null` value removes the key (task 36
  // step 5's log records it, read back from `auth.users`).
  const turnOff = useCallback(async () => {
    const { error } = await saveUserMetadata({ ai_chat_consent: null });
    if (error) return { error: consentFailure(error) };
    if (live.current) {
      reset();
      setConsentAsked(false);
    }
    return { error: null };
  }, [reset]);

  const value = useMemo<ChatContextValue>(
    () => ({
      entries,
      phase,
      working,
      usage,
      draft,
      setDraft,
      consented,
      consentAsked,
      send,
      decide,
      stop,
      newChat,
      turnOn,
      turnOff,
    }),
    [entries, phase, working, usage, draft, consented, consentAsked, send, decide, stop, newChat, turnOn, turnOff]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): ChatContextValue {
  const value = useContext(ChatContext);
  if (!value) throw new Error('useChat must be used inside a <ChatProvider>');
  return value;
}

/** What the phone knows as the message goes: read after any wait for the outbox. */
function deviceContext(
  app: { lists: List[]; locale: string; preference: ThemePreference; listSort: ListSort; itemSortFor: (listId: string) => ItemSort },
  openListId: string | undefined
): ChatDeviceContext {
  const list = openListId ? app.lists.find((candidate) => candidate.id === openListId) : undefined;
  return {
    locale: app.locale,
    timeZone: deviceTimeZone() ?? 'UTC',
    now: localIso(new Date()),
    screen: screenUnderChat(),
    openList: list ? { id: list.id, name: list.name, role: list.role } : null,
    theme: app.preference,
    listSort: app.listSort,
    itemSort: list ? app.itemSortFor(list.id) : null,
  };
}

/** The route the Chat screen sits on, which is what the person was looking at. */
function screenUnderChat(): ChatScreenName | null {
  if (!navigationRef.isReady()) return null;
  const root = navigationRef.getRootState();
  if (!root) return null;
  const { routes, index } = root;
  const under = routes[index]?.name === 'Chat' ? routes[index - 1] : routes[index];
  return under && SCREENS.includes(under.name) ? (under.name as ChatScreenName) : null;
}

function isDirection(value: unknown): value is Direction {
  return value === 'asc' || value === 'desc';
}

/** Midnight UTC, when the allowance resets, on this phone's clock. */
function resetTime(locale: string): string {
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return clockTime(midnight, deviceTimeZone(), locale);
}

/** A refusal inside the turn: a notice when the assistant chose to stop, an error when it failed. */
function streamErrorEntry(error: ChatFailure, locale: string): Omit<ChatEntry, 'id'> {
  const { code } = error;
  if (code === 'refused' || code === 'turn_limit' || code === 'over_quota') {
    return { kind: 'notice', text: chatMessage(code, { resetsAt: resetTime(locale) })! };
  }
  return { kind: 'error', text: (code !== null ? chatMessage(code, { resetsAt: '' }) : null) ?? genericError() };
}

/** What the app shows for something it can't read: a newer server's event or code. */
function genericError(): string {
  return chatMessage('invalid_request', { resetsAt: '' })!;
}

/** Saving the consent failed: GoTrue's words for a refusal, or no connection. */
function consentFailure(error: { message: string; code?: string; status?: number }): string {
  if (error.status !== undefined && error.status >= 400 && error.status < 500) return serverMessage(error);
  return t({
    comment: 'Shown when turning the AI assistant on or off failed for lack of a connection.',
    message: 'You need a connection to change this setting.',
  });
}
