export type ChatScreenName = 'Lists' | 'ListDetail' | 'Sharing' | 'Account' | 'Notifications' | 'BlockedPeople';

export type Direction = 'asc' | 'desc';

/** What the phone knows right now, sent with every message: `protocol/types.ts`'s `Context`. */
export type ChatDeviceContext = {
  locale: string;
  timeZone: string;
  /** ISO 8601 with the device's own offset (`localIso`). */
  now: string;
  /** The screen under Chat. */
  screen: ChatScreenName | null;
  openList: { id: string; name: string; role: 'reader' | 'writer' | 'owner' } | null;
  /** The stored preference, not the resolved theme. */
  theme: 'day' | 'night' | 'auto';
  listSort: { az: Direction | null; date: Direction };
  itemSort: { todo: 'first' | 'last' | null; az: Direction | null; date: Direction } | null;
};

/** The chat so far, from the last `done`: the server's own format, opaque here. `null` starts a new chat. */
export type Conversation = unknown;

export type ChatDecision = 'confirm' | 'cancel';

/** A message, or (step 6) the user's answer to every card of a paused turn, keyed by card id. */
export type ChatInput = { type: 'message'; text: string } | { type: 'decisions'; decisions: Record<string, ChatDecision> };

export type ChatRequest = {
  conversation: Conversation | null;
  input: ChatInput;
  context: ChatDeviceContext;
};

export type ChatCardKind = 'invite' | 'set_role' | 'remove_member' | 'leave_list' | 'withdraw_invitation' | 'block';

/**
 * A call waiting for the user's tap (task 36 step 6): what it would do, and its targets by the names
 * the database gave the server, never the model's (`supabase/functions/chat/tools/cards/index.ts`). Its id
 * is the call's, which the decision and the outcome name.
 */
export type ChatCard = {
  id: string;
  kind: ChatCardKind;
  list: { id: string; name: string } | null;
  person: { id: string; name: string } | null;
  role: 'reader' | 'writer' | 'owner' | null;
};

/** What a decided call did: `applied`, `in_bin`, `refused`, `failed` or `cancelled`, with the database's words. */
export type ChatCardOutcome = { status: string; code: string | null; message: string | null };

/** What arrives while the turn runs, in order. */
export type ChatEvent =
  | { type: 'text'; delta: string }
  /** A tool call starts. */
  | { type: 'status'; tool: string }
  /** A device action to apply now: the tool's name and its arguments as the model gave them. */
  | { type: 'action'; id: string; name: string; args: unknown }
  /** Step 6: the turn has paused on these cards; `done` follows. */
  | { type: 'confirm'; cards: ChatCard[] }
  /** Step 6: what one decided card's call did. */
  | { type: 'outcome'; id: string; outcome: ChatCardOutcome }
  /** An event this app does not handle, one a newer server added, or a card it can't read. */
  | { type: 'unexpected'; event: string };

export type ChatUsage = { todayUsd: number; limitUsd: number };

/**
 * A refusal, as the server worded it — raw, untranslated. `sessionRevoked` is read from that raw text,
 * as `resultFor` reads it, because a translated message would never match.
 */
export type ChatFailure = { code: string | null; message: string; sessionRevoked: boolean };

export type ChatOutcome =
  /** The turn ended. `error` is the `error` event that came before `done`, when the turn ended early. */
  | { kind: 'done'; conversation: Conversation; wrote: boolean; usage: ChatUsage | null; error: ChatFailure | null }
  /** An `error` with no `done` after it: only a revoked session ends a turn that way. */
  | { kind: 'failed'; error: ChatFailure }
  /**
   * Refused before the turn started, so the message was never read: a JSON answer with its status, or
   * no answer at all (`status` 0). `retryable` is `resultFor`'s rule: no answer, a 5xx, or a 401 (an
   * expired token, which `getSession` refreshes before the next try).
   */
  | { kind: 'refused'; status: number; retryable: boolean; error: ChatFailure }
  /** The stream stopped before `done` and without an error — dropped, or aborted (Stop). */
  | { kind: 'interrupted' };

export type StreamResponse = {
  body: { getReader: () => { read: () => Promise<{ done: boolean; value?: Uint8Array }>; cancel: () => Promise<void> } } | null;
  text: () => Promise<string>;
};
