import type { Card, CardKind, ListedItem, Named } from '../tools/cards/types.ts';
import { CHOOSE_TOOL } from '../tools/choose/constants.ts';
import { parseMemory } from '../tools/handles/index.ts';
import { isUuid } from '../tools/schema/index.ts';
import {
  CARD_KINDS,
  DECISIONS,
  DIRECTIONS,
  EFFORTS,
  FAILURES,
  MAX_BODY_BYTES,
  MAX_CONVERSATION_BYTES,
  MAX_TEXT,
  ROLES,
  SCREENS,
  THEMES,
} from './constants.ts';
import type {
  ChatRequest,
  Context,
  Conversation,
  Decision,
  Direction,
  Effort,
  FailureCode,
  Pending,
  PendingCall,
  Role,
  Screen,
  Settings,
  ToolResult,
} from './types.ts';

/**
 * The `chat` function's wire format: what the app sends, what the stream answers, and every refusal
 * with the sentence the app shows. The app's chat screen (task 36 step 5) maps each code here.
 *
 * **Everything the app sends is the user's own word.** A forged conversation can only make the model
 * believe something false, or run a call the user could make by tapping anyway: every tool runs as
 * the caller, row-level security bounds it, and the quota bounds the cost.
 */

/** A refusal before the stream opens, as `callerOf` answers its own. */
export function fail(code: Exclude<FailureCode, 'refused' | 'turn_limit'>): Response {
  const { status, message } = FAILURES[code];
  return Response.json({ code, message }, { status });
}

/**
 * The settings, with an unset or empty value taking its default. `null` when a value is set but
 * unusable — a word where a number belongs, an unknown effort — which the function answers with
 * `chat_not_configured` rather than guessing.
 */
export function readSettings(env: (name: string) => string | undefined): Settings | null {
  const effort = read(env, 'CHAT_EFFORT') ?? 'low';
  const verbose = flag(env, 'CHAT_VERBOSE');
  const settings: Settings = {
    provider: read(env, 'CHAT_PROVIDER') ?? 'anthropic',
    model: read(env, 'CHAT_MODEL') ?? 'claude-haiku-5-5',
    quarantinedModel: read(env, 'CHAT_QUARANTINED_MODEL'),
    effort: effort as Effort,
    anthropicKey: read(env, 'CHAT_ANTHROPIC_API_KEY'),
    mistralKey: read(env, 'CHAT_MISTRAL_API_KEY'),
    scalewayKey: read(env, 'CHAT_SCALEWAY_API_KEY'),
    scalewayBaseUrl: read(env, 'CHAT_SCALEWAY_BASE_URL'),
    dailyLimitUsd: number(env, 'CHAT_DAILY_LIMIT_USD', 0.25, false),
    // 12 since task 36 step 7d (the owner, 2026-11-12): at 8, 3 of 64 typed turns ran out, two after a
    // confirmed write, with no call left for the reply. It counts the quarantined model's calls and
    // runs across a card.
    maxCallsPerTurn: number(env, 'CHAT_MAX_CALLS_PER_TURN', 12, true),
    maxContextTokens: number(env, 'CHAT_MAX_CONTEXT_TOKENS', 60_000, true),
    fakeCostUsd: number(env, 'CHAT_FAKE_COST_USD', 0.01, false),
    verbose: verbose === true,
    supabaseUrl: read(env, 'SUPABASE_URL'),
  };

  const numbers = [
    settings.dailyLimitUsd,
    settings.maxCallsPerTurn,
    settings.maxContextTokens,
    settings.fakeCostUsd,
  ];
  if (!EFFORTS.includes(effort) || numbers.some(Number.isNaN) || verbose === null) return null;
  if (settings.maxCallsPerTurn < 1 || settings.maxContextTokens < 1) return null;
  return settings;
}

function read(env: (name: string) => string | undefined, name: string): string | null {
  const value = env(name)?.trim();
  return value ? value : null;
}

function number(
  env: (name: string) => string | undefined,
  name: string,
  fallback: number,
  integer: boolean
): number {
  const raw = read(env, name);
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || (integer && !Number.isInteger(value))) return NaN;
  return value;
}

/** A switch: unset, `0` or `false` is off, `1` or `true` on, and anything else `null`, unusable. */
function flag(env: (name: string) => string | undefined, name: string): boolean | null {
  const raw = read(env, name)?.toLowerCase() ?? null;
  if (raw === null || raw === '0' || raw === 'false') return false;
  if (raw === '1' || raw === 'true') return true;
  return null;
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
 * Why an otherwise well-formed conversation cannot be continued, or `null` when it can.
 *
 * - **Outdated:** made before step 7a (no handles map), on another model, or under another prompt.
 * - **Invalid:** a transcript the adapter can't read, or (task 53) a `loaded` that names anything but
 *   the registry's deferred tools (`deferred`, `deferredNames()`), or one twice.
 * - **Full:** over the token count the conversation carries, or over `MAX_CONVERSATION_BYTES`. Both
 *   need no server state: the turn that went over still finishes, and the *next* request is the one
 *   refused. A decisions request (`resuming`) is that same turn going on, so it is never `full`: the
 *   user's tap still lands (the owner's call for the size, 2026-11-09).
 */
export function checkConversation(
  conversation: Conversation | null,
  expected: {
    model: string;
    prompt: string;
    maxContextTokens: number;
    validTranscript: (transcript: unknown) => boolean;
    deferred: readonly string[];
    resuming?: boolean;
  }
): 'conversation_outdated' | 'conversation_full' | 'invalid_request' | null {
  if (!conversation) return null;
  if (conversation.handles === null) return 'conversation_outdated';
  if (conversation.model !== expected.model || conversation.prompt !== expected.prompt) {
    return 'conversation_outdated';
  }
  const { loaded } = conversation;
  if (loaded.some((name, index) => !expected.deferred.includes(name) || loaded.indexOf(name) !== index)) {
    return 'invalid_request';
  }
  if (!expected.validTranscript(conversation.transcript)) return 'invalid_request';
  if (expected.resuming) return null;
  if (conversation.lastInputTokens > expected.maxContextTokens) return 'conversation_full';
  return conversationBytes(conversation) > MAX_CONVERSATION_BYTES ? 'conversation_full' : null;
}

/** A conversation's size as the phone stores and sends it: its JSON, in UTF-8 bytes. */
export function conversationBytes(conversation: Conversation): number {
  return new TextEncoder().encode(JSON.stringify(conversation)).byteLength;
}

/**
 * A decisions request must answer exactly the calls that wait — no more, no fewer — and every one of
 * them must be a call that can wait (`waiting`, the registry's `WAITING`). Each answer must fit its
 * card (step 7c): a confirmation card takes `confirm` or `cancel`; a choose card, made only by
 * `offer_choice`, takes `cancel` or the id of a row it showed, never `confirm`. Anything else is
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
  for (const { id, name, card } of pending.calls) {
    const choose = card.kind === 'choose';
    if (!waiting.includes(name) || choose !== (name === CHOOSE_TOOL)) return 'invalid_request';
    const decision = input.decisions[id];
    const fits = choose
      ? decision === 'cancel' || (card.rows ?? []).some((row) => row.id === decision)
      : decision === 'confirm' || decision === 'cancel';
    if (!fits) return 'invalid_request';
  }
  return null;
}

/**
 * `undefined` when malformed, since `null` is a valid conversation (a new chat). Step 6's fields are
 * read as empty when absent, and a missing handles map as `null`, so a conversation from before them
 * reaches `checkConversation` and is refused as `conversation_outdated`, which the app answers with a
 * new chat, rather than as `invalid_request`, which it answers with "update the app". Step 6's `seen`
 * is ignored. A handles map that is there must pass `parseMemory`, with step 7b's answers, which read
 * as none when absent. Task 53's `loaded` reads as none when absent; when there, it is a list of names,
 * which `checkConversation` holds to the deferred tools.
 */
function conversationOf(value: unknown): Conversation | undefined {
  if (!isRecord(value) || value.v !== 1) return undefined;
  const { model, prompt, transcript, lastInputTokens } = value;
  if (!isText(model, 200) || !isText(prompt, 64) || !Array.isArray(transcript)) return undefined;
  if (!Number.isSafeInteger(lastInputTokens) || (lastInputTokens as number) < 0) return undefined;

  const memory = value.handles === undefined ? null : parseMemory(value.handles, value.answers);
  const pending = value.pending === undefined || value.pending === null ? null : pendingOf(value.pending);
  const turnCalls = value.turnCalls ?? 0;
  const loaded = value.loaded ?? [];
  if ((value.handles !== undefined && !memory) || pending === undefined) return undefined;
  if (!Number.isSafeInteger(turnCalls) || (turnCalls as number) < 0) return undefined;
  if (!Array.isArray(loaded) || !loaded.every((name) => isText(name, 64))) return undefined;
  return {
    v: 1,
    model,
    prompt,
    transcript,
    lastInputTokens: lastInputTokens as number,
    handles: memory?.handles ?? null,
    answers: memory?.answers ?? [],
    pending,
    turnCalls: turnCalls as number,
    loaded: [...(loaded as string[])],
  };
}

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

/**
 * A waiting call's card as the conversation keeps it. Step 7b's `items` and `texts`, and step 7c's
 * `question` and `rows`, read as `null` when absent; and items without their lists (step 7c) read as
 * no items. So a paused conversation from before them is still refused as outdated, not as malformed.
 */
function cardOf(value: unknown): Card | null {
  if (!isRecord(value) || !isText(value.id, 200) || !CARD_KINDS.includes(value.kind)) return null;
  if (!named(value.list) || !named(value.person) || !orNull(value.role, ROLES)) return null;
  const items = itemsOf(value.items ?? null);
  const texts = value.texts ?? null;
  const question = value.question ?? null;
  const rows = value.rows ?? null;
  if (items === undefined) return null;
  if (texts !== null && !(Array.isArray(texts) && texts.every((text) => typeof text === 'string'))) return null;
  if (question !== null && typeof question !== 'string') return null;
  if (rows !== null && !(Array.isArray(rows) && rows.every((row) => row !== null && named(row)))) return null;
  return {
    id: value.id,
    kind: value.kind as CardKind,
    list: pick(value.list),
    person: pick(value.person),
    role: value.role as Card['role'],
    items,
    texts: texts && [...(texts as string[])],
    question,
    rows: rows && (rows as Named[]).map((row) => ({ id: row.id, name: row.name })),
  };
}

/**
 * A card's items, each with its list; `null` when there are none, or when they are a card's from
 * before step 7c, with no lists; `undefined` when malformed.
 */
function itemsOf(value: unknown): ListedItem[] | null | undefined {
  if (value === null) return null;
  if (!Array.isArray(value) || !value.every((item) => isRecord(item) && named(item))) return undefined;
  if (value.every((item) => item.list === undefined)) return null;
  if (!value.every((item) => isRecord(item.list) && named(item.list))) return undefined;
  return (value as ListedItem[]).map((item) => ({ id: item.id, name: item.name, list: pick(item.list) as Named }));
}

function named(x: unknown): boolean {
  return x === null || (isRecord(x) && isUuid(x.id) && typeof x.name === 'string');
}

function pick(x: unknown) {
  const named = x as Named | null;
  return named && { id: named.id, name: named.name };
}

function inputOf(value: unknown): ChatRequest['input'] | null {
  if (!isRecord(value)) return null;
  if (value.type === 'decisions') {
    const { decisions } = value;
    if (!isRecord(decisions)) return null;
    const entries = Object.entries(decisions);
    // A choose card's answer is a row's real id (step 7c); `checkInput` holds each card to its own.
    if (
      entries.length === 0 ||
      entries.some(([id, decision]) => !isText(id, 200) || !(DECISIONS.includes(decision) || isUuid(decision)))
    ) {
      return null;
    }
    return { type: 'decisions', decisions: Object.fromEntries(entries) as Record<string, Decision> };
  }
  if (value.type !== 'message' || typeof value.text !== 'string') return null;
  const text = value.text.trim();
  const length = Array.from(text).length;
  return length >= 1 && length <= MAX_TEXT ? { type: 'message', text } : null;
}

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
