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

/**
 * A card's answer: `confirm` or `cancel`; on a choose card (step 7c), `cancel` or the real id of the
 * row picked. The server holds each card to its own (`checkInput`).
 */
export type ChatDecision = string;

/** A message, or (step 6) the user's answer to every card of a paused turn, keyed by card id. */
export type ChatInput = { type: 'message'; text: string } | { type: 'decisions'; decisions: Record<string, ChatDecision> };

export type ChatRequest = {
  conversation: Conversation | null;
  input: ChatInput;
  context: ChatDeviceContext;
};

/**
 * Step 6's six, step 7b's eight (which wait only when a mark says so), step 7c's choose card, and task
 * 49 step 4's `set_note` and task 56 step 2's five, which also wait only on a mark.
 */
export type ChatCardKind =
  | 'invite'
  | 'set_role'
  | 'remove_member'
  | 'leave_list'
  | 'withdraw_invitation'
  | 'block'
  | 'delete_items'
  | 'delete_list'
  | 'accept'
  | 'unblock'
  | 'add_items'
  | 'rename_item'
  | 'rename_list'
  | 'create_list'
  | 'set_note'
  | 'tick_items'
  | 'untick_items'
  | 'restore_items'
  | 'restore_list'
  | 'decline'
  | 'choose';

export type ChatNamed = { id: string; name: string };

/**
 * A call waiting for the user's tap (task 36 step 6): what it would do, and its targets by the names
 * the database gave the server, never the model's (`supabase/functions/chat/tools/cards/index.ts`). Its id
 * is the call's, which the decision and the outcome name.
 *
 * Step 7c: `items` are the items a call touches, each with its list; `texts` what it will write (a
 * rename pairs `items[i]` with `texts[i]`, and so does a `set_note` card, where `''` is a note removed,
 * since a blank note is never written). A choose card carries the model's `question`, its handles
 * already names, and the `rows` it offers; every other field is null on it, as these two are on every
 * other kind.
 */
export type ChatCard = {
  id: string;
  kind: ChatCardKind;
  list: ChatNamed | null;
  person: ChatNamed | null;
  role: 'reader' | 'writer' | 'owner' | null;
  items: (ChatNamed & { list: ChatNamed })[] | null;
  texts: string[] | null;
  question: string | null;
  rows: ChatNamed[] | null;
};

/**
 * What a decided call did: `applied`, `in_bin`, `refused`, `failed` or `cancelled`, with the database's
 * words. Step 7c: `chosen` for a pick, and `partly_applied` for a batch only partly done, with its
 * `counts`.
 */
export type ChatCardOutcome = {
  status: string;
  code: string | null;
  message: string | null;
  counts?: { done: number; total: number };
};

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
