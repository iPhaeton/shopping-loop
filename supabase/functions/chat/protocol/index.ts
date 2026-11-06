import type { ToolResult } from '../adapters/types.ts';
import { MAX_SEEN, sizeOf, type Card, type CardKind, type Named, type Seen } from '../tools/cards/index.ts';
import { isUuid } from '../tools/schema/index.ts';

/**
 * The `chat` function's wire format: what the app sends, what the stream answers, and every refusal
 * with the sentence the app shows. The app's chat screen (task 36 step 5) maps each code here.
 *
 * **Everything the app sends is the user's own word.** A forged conversation can only make the model
 * believe something false, or run a call the user could make by tapping anyway: every tool runs as
 * the caller, row-level security bounds it, and the quota bounds the cost.
 */

/** The request body's cap. Anything larger is `invalid_request`, before it is parsed. */
export const MAX_BODY_BYTES = 1_000_000;

/** A message's length after trimming, in characters (code points). */
export const MAX_TEXT = 4000;

export type Role = 'reader' | 'writer' | 'owner';
export type Direction = 'asc' | 'desc';
export type Screen = 'Lists' | 'ListDetail' | 'Sharing' | 'Account' | 'Notifications' | 'BlockedPeople';

/** What the app knows about the device right now. Rendered for the model by `contextMessage`. */
export type Context = {
  locale: string;
  timeZone: string;
  now: string;
  screen: Screen | null;
  openList: { id: string; name: string; role: Role } | null;
  theme: 'day' | 'night' | 'auto';
  listSort: { az: Direction | null; date: Direction };
  itemSort: { todo: 'first' | 'last' | null; az: Direction | null; date: Direction } | null;
};

/**
 * The whole chat so far, which lives on the device and comes back with every request: the server
 * stores none. `transcript` is the adapter's own format, opaque to the loop and to the app.
 *
 * A conversation made on another model or prompt version is refused (`conversation_outdated`) rather
 * than continued. That keeps the history append-only and byte-identical, which the prompt cache and
 * Sonnet 5.5's preserved thinking both need. Step 7 adds fields.
 */
export type Conversation = {
  v: 1;
  /** `${provider}:${model}`, e.g. `anthropic:claude-sonnet-5-5`. */
  model: string;
  /** `promptVersion()` of the system prompt and the tools the conversation was made with. */
  prompt: string;
  transcript: unknown[];
  /** The last model call's input tokens, cached ones included, for `conversation_full`. */
  lastInputTokens: number;
  /** Step 6: the names cards draw on, as the database gave them (`tools/cards/index.ts`). */
  seen: Seen;
  /**
   * Step 6: a turn paused for the user's decisions. `ready` holds every result of the message that
   * paused, in call order; a waiting call's slot has `content: null` until it is decided. The
   * transcript ends at that message, its results not yet appended.
   */
  pending: Pending | null;
  /** Step 6: the paused turn's model calls so far, so the call cap counts both sides of the pause. */
  turnCalls: number;
};

export type PendingCall = { id: string; name: string; input: unknown; card: Card };
export type Pending = { calls: PendingCall[]; ready: ToolResult[] };
export type Decision = 'confirm' | 'cancel';

export type ChatRequest = {
  v: 1;
  conversation: Conversation | null;
  /**
   * A message, or (step 6) the user's answer to every waiting call, keyed by call id: the request
   * that resumes a paused turn.
   */
  input: { type: 'message'; text: string } | { type: 'decisions'; decisions: Record<string, Decision> };
  context: Context;
};

export type ChatEvent =
  | { type: 'text'; data: { delta: string } }
  /** A tool call starts. `invalid` marks a call to no known tool, or with an input its schema refuses. */
  | { type: 'status'; data: { tool: string; invalid?: true } }
  /** A device action for the app to apply now: the tool's name and its arguments as the model gave them. */
  | { type: 'action'; data: { id: string; name: string; args: unknown } }
  /** Step 6: the turn has paused; each call waits for the user's tap on its card. `done` follows. */
  | { type: 'confirm'; data: { calls: Card[] } }
  /** Step 6: what a decided call did, for its card, before the model says anything about it. */
  | {
      type: 'outcome';
      data: { id: string; status: string; code: string | null; message: string | null };
    }
  | { type: 'error'; data: { code: string; message: string } }
  | {
      type: 'done';
      data: {
        conversation: Conversation;
        wrote: boolean;
        usage: { todayUsd: number; limitUsd: number };
      };
    };

export type Emit = (event: ChatEvent) => void;

/**
 * Every refusal and early end, with the sentence the app shows. The shape and the status rule are
 * `apple/index.ts`'s: the app shows a 4xx's message verbatim, and reads a 5xx as retryable. `null` marks a
 * code that only ever arrives inside the stream, as an `error` event.
 */
export const FAILURES = {
  invalid_request: {
    status: 400,
    message: "The assistant couldn't read that request. Update the app and try again.",
  },
  consent_required: { status: 403, message: 'Turn on the assistant first.' },
  over_quota: {
    status: 429,
    message: "You've used today's assistant allowance. It resets at midnight UTC.",
  },
  conversation_outdated: { status: 409, message: 'The assistant has been updated. Start a new chat.' },
  conversation_full: { status: 413, message: 'This chat is long. Start a new one.' },
  model_unavailable: {
    status: 424,
    message: "The assistant isn't available right now. Try again in a minute.",
  },
  refused: { status: null, message: "The assistant can't help with that." },
  turn_limit: { status: null, message: 'That took too many steps. Try asking in smaller parts.' },
  // A server without a key or with a bad setting: the operator's mistake, not the user's, so no 4xx.
  chat_not_configured: { status: 500, message: "The assistant isn't set up on the server." },
} as const;

export type FailureCode = keyof typeof FAILURES;

/** A refusal before the stream opens, as `callerOf` answers its own. */
export function fail(code: Exclude<FailureCode, 'refused' | 'turn_limit'>): Response {
  const { status, message } = FAILURES[code];
  return Response.json({ code, message }, { status });
}

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** The server settings, from `[edge_runtime.secrets]`. Changing one is a secret and a restart. */
export type Settings = {
  provider: string;
  model: string;
  effort: Effort;
  anthropicKey: string | null;
  /** The open-weight hosts (task 36 step 4), for the comparison only: see `adapters/openaiMessages/index.ts`. */
  mistralKey: string | null;
  scalewayKey: string | null;
  /** Scaleway's address carries the owner's project, so it comes from their console. */
  scalewayBaseUrl: string | null;
  dailyLimitUsd: number;
  maxCallsPerTurn: number;
  maxContextTokens: number;
  fakeCostUsd: number;
  /** The fake adapter's guard: it runs only against the local stack. */
  supabaseUrl: string | null;
};

const EFFORTS: readonly string[] = ['low', 'medium', 'high', 'xhigh', 'max'];

/**
 * The settings, with an unset or empty value taking its default. `null` when a value is set but
 * unusable — a word where a number belongs, an unknown effort — which the function answers with
 * `chat_not_configured` rather than guessing.
 */
export function readSettings(env: (name: string) => string | undefined): Settings | null {
  const read = (name: string) => {
    const value = env(name)?.trim();
    return value ? value : null;
  };
  const number = (name: string, fallback: number, integer: boolean) => {
    const raw = read(name);
    if (raw === null) return fallback;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || (integer && !Number.isInteger(value))) return NaN;
    return value;
  };

  const effort = read('CHAT_EFFORT') ?? 'low';
  const settings: Settings = {
    provider: read('CHAT_PROVIDER') ?? 'anthropic',
    model: read('CHAT_MODEL') ?? 'claude-sonnet-5-5',
    effort: effort as Effort,
    anthropicKey: read('CHAT_ANTHROPIC_API_KEY'),
    mistralKey: read('CHAT_MISTRAL_API_KEY'),
    scalewayKey: read('CHAT_SCALEWAY_API_KEY'),
    scalewayBaseUrl: read('CHAT_SCALEWAY_BASE_URL'),
    dailyLimitUsd: number('CHAT_DAILY_LIMIT_USD', 0.25, false),
    maxCallsPerTurn: number('CHAT_MAX_CALLS_PER_TURN', 8, true),
    maxContextTokens: number('CHAT_MAX_CONTEXT_TOKENS', 60_000, true),
    fakeCostUsd: number('CHAT_FAKE_COST_USD', 0.01, false),
    supabaseUrl: read('SUPABASE_URL'),
  };

  const numbers = [
    settings.dailyLimitUsd,
    settings.maxCallsPerTurn,
    settings.maxContextTokens,
    settings.fakeCostUsd,
  ];
  if (!EFFORTS.includes(effort) || numbers.some(Number.isNaN)) return null;
  if (settings.maxCallsPerTurn < 1 || settings.maxContextTokens < 1) return null;
  return settings;
}

/** The body as a request, or `null` for anything malformed or oversized. */
export function parseRequest(body: Uint8Array): ChatRequest | null {
  if (body.byteLength > MAX_BODY_BYTES) return null;

  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    return null;
  }
  if (!isRecord(json) || json.v !== 1) return null;

  const conversation = json.conversation === null ? null : conversationOf(json.conversation);
  const input = inputOf(json.input);
  const context = contextOf(json.context);
  if (conversation === undefined || !input || !context) return null;
  return { v: 1, conversation, input, context };
}

/**
 * Why an otherwise well-formed conversation cannot be continued, or `null` when it can. `full` is
 * judged from the count the conversation carries, so it needs no server state: the turn that went
 * over the cap still finishes, and the *next* request is the one refused. A decisions request
 * (`resuming`) is that same turn going on, so it is never `full`: the user's tap still lands.
 */
export function checkConversation(
  conversation: Conversation | null,
  expected: {
    model: string;
    prompt: string;
    maxContextTokens: number;
    validTranscript: (transcript: unknown) => boolean;
    resuming?: boolean;
  }
): 'conversation_outdated' | 'conversation_full' | 'invalid_request' | null {
  if (!conversation) return null;
  if (conversation.model !== expected.model || conversation.prompt !== expected.prompt) {
    return 'conversation_outdated';
  }
  if (!expected.validTranscript(conversation.transcript)) return 'invalid_request';
  if (!expected.resuming && conversation.lastInputTokens > expected.maxContextTokens) return 'conversation_full';
  return null;
}

/**
 * A decisions request must answer exactly the calls that wait — no more, no fewer — and every one of
 * them must be a call that can wait (`waiting`, the registry's `WAITING`). Anything else is
 * `invalid_request`, and so is a decisions request with nothing waiting.
 */
export function checkInput(request: ChatRequest, waiting: readonly string[]): 'invalid_request' | null {
  const { input } = request;
  if (input.type !== 'decisions') return null;
  const pending = request.conversation?.pending;
  if (!pending) return 'invalid_request';
  const ids = pending.calls.map(({ id }) => id);
  if (Object.keys(input.decisions).length !== ids.length || !ids.every((id) => Object.hasOwn(input.decisions, id))) {
    return 'invalid_request';
  }
  return pending.calls.every(({ name }) => waiting.includes(name)) ? null : 'invalid_request';
}

/**
 * `undefined` when malformed, since `null` is a valid conversation (a new chat). Step 6's fields are
 * read as empty when absent, so a conversation from before them reaches `checkConversation` and is
 * refused as `conversation_outdated`, which the app answers with a new chat.
 */
function conversationOf(value: unknown): Conversation | undefined {
  if (!isRecord(value) || value.v !== 1) return undefined;
  const { model, prompt, transcript, lastInputTokens } = value;
  if (!isText(model, 200) || !isText(prompt, 64) || !Array.isArray(transcript)) return undefined;
  if (!Number.isSafeInteger(lastInputTokens) || (lastInputTokens as number) < 0) return undefined;

  const seen = value.seen === undefined ? {} : seenOf(value.seen);
  const pending = value.pending === undefined || value.pending === null ? null : pendingOf(value.pending);
  const turnCalls = value.turnCalls ?? 0;
  if (!seen || pending === undefined) return undefined;
  if (!Number.isSafeInteger(turnCalls) || (turnCalls as number) < 0) return undefined;
  return {
    v: 1,
    model,
    prompt,
    transcript,
    lastInputTokens: lastInputTokens as number,
    seen,
    pending,
    turnCalls: turnCalls as number,
  };
}

function seenOf(value: unknown): Seen | null {
  if (!isRecord(value)) return null;
  const { lists, people, invitations } = value;
  const names = (map: unknown) =>
    map === undefined ||
    (isRecord(map) && Object.entries(map).every(([id, name]) => isUuid(id) && typeof name === 'string'));
  if (!names(lists) || !names(people)) return null;
  if (
    invitations !== undefined &&
    !(
      isRecord(invitations) &&
      Object.entries(invitations).every(
        ([id, at]) => isUuid(id) && isRecord(at) && isUuid(at.userId) && isUuid(at.listId)
      )
    )
  ) {
    return null;
  }
  const seen = value as Seen;
  return sizeOf(seen) <= MAX_SEEN ? { lists: seen.lists, people: seen.people, invitations: seen.invitations } : null;
}

const CARD_KINDS: readonly unknown[] = ['invite', 'set_role', 'remove_member', 'leave_list', 'withdraw_invitation', 'block'];

/** `undefined` when malformed. Every waiting call must have its slot among `ready`. */
function pendingOf(value: unknown): Pending | undefined {
  if (!isRecord(value) || !Array.isArray(value.calls) || !Array.isArray(value.ready)) return undefined;
  const ready: ToolResult[] = [];
  for (const result of value.ready) {
    if (!isRecord(result) || !isText(result.callId, 200) || typeof result.isError !== 'boolean') return undefined;
    ready.push({ callId: result.callId, content: result.content ?? null, isError: result.isError });
  }
  const calls: PendingCall[] = [];
  for (const call of value.calls) {
    if (!isRecord(call) || !isText(call.id, 200) || !isText(call.name, 64)) return undefined;
    const card = cardOf(call.card);
    if (!card || card.id !== call.id) return undefined;
    if (!ready.some(({ callId }) => callId === call.id)) return undefined;
    calls.push({ id: call.id, name: call.name, input: call.input ?? null, card });
  }
  return calls.length > 0 ? { calls, ready } : undefined;
}

function cardOf(value: unknown): Card | null {
  if (!isRecord(value) || !isText(value.id, 200) || !CARD_KINDS.includes(value.kind)) return null;
  const named = (x: unknown) => x === null || (isRecord(x) && isUuid(x.id) && typeof x.name === 'string');
  if (!named(value.list) || !named(value.person) || !orNull(value.role, ROLES)) return null;
  const pick = (x: unknown) => {
    const named = x as Named | null;
    return named && { id: named.id, name: named.name };
  };
  return {
    id: value.id,
    kind: value.kind as CardKind,
    list: pick(value.list),
    person: pick(value.person),
    role: value.role as Card['role'],
  };
}

const DECISIONS: readonly unknown[] = ['confirm', 'cancel'];

function inputOf(value: unknown): ChatRequest['input'] | null {
  if (!isRecord(value)) return null;
  if (value.type === 'decisions') {
    const { decisions } = value;
    if (!isRecord(decisions)) return null;
    const entries = Object.entries(decisions);
    if (entries.length === 0 || entries.some(([id, decision]) => !isText(id, 200) || !DECISIONS.includes(decision))) {
      return null;
    }
    return { type: 'decisions', decisions: Object.fromEntries(entries) as Record<string, Decision> };
  }
  if (value.type !== 'message' || typeof value.text !== 'string') return null;
  const text = value.text.trim();
  const length = Array.from(text).length;
  return length >= 1 && length <= MAX_TEXT ? { type: 'message', text } : null;
}

const SCREENS: readonly unknown[] = [
  'Lists',
  'ListDetail',
  'Sharing',
  'Account',
  'Notifications',
  'BlockedPeople',
];
const ROLES: readonly unknown[] = ['reader', 'writer', 'owner'];
const THEMES: readonly unknown[] = ['day', 'night', 'auto'];
const DIRECTIONS: readonly unknown[] = ['asc', 'desc'];

function contextOf(value: unknown): Context | null {
  if (!isRecord(value)) return null;
  const { locale, timeZone, now, screen, openList, theme, listSort, itemSort } = value;
  if (!isText(locale, 35) || !isText(timeZone, 64)) return null;
  if (!isText(now, 40) || Number.isNaN(Date.parse(now))) return null;
  if (screen !== null && !SCREENS.includes(screen)) return null;
  if (!THEMES.includes(theme)) return null;

  let list: Context['openList'] = null;
  if (openList !== null) {
    if (!isRecord(openList) || !isUuid(openList.id) || !isText(openList.name, 1000)) return null;
    if (!ROLES.includes(openList.role)) return null;
    list = { id: openList.id, name: openList.name, role: openList.role as Role };
  }

  if (!isRecord(listSort) || !orNull(listSort.az, DIRECTIONS) || !DIRECTIONS.includes(listSort.date)) {
    return null;
  }

  let items: Context['itemSort'] = null;
  if (itemSort !== null) {
    if (!isRecord(itemSort) || !orNull(itemSort.todo, ['first', 'last'])) return null;
    if (!orNull(itemSort.az, DIRECTIONS) || !DIRECTIONS.includes(itemSort.date)) return null;
    items = {
      todo: itemSort.todo as 'first' | 'last' | null,
      az: itemSort.az as Direction | null,
      date: itemSort.date as Direction,
    };
  }

  return {
    locale,
    timeZone,
    now,
    screen: screen as Screen | null,
    openList: list,
    theme: theme as Context['theme'],
    listSort: { az: listSort.az as Direction | null, date: listSort.date as Direction },
    itemSort: items,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= max;
}

function orNull(value: unknown, allowed: readonly unknown[]): boolean {
  return value === null || allowed.includes(value);
}
