import { fetch } from 'expo/fetch';

import { SESSION_REVOKED_MESSAGE } from '../serverMessages';
import { createSseParser } from '../sse';
import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../supabase';

/**
 * The AI assistant's one call (task 36): a chat turn, POSTed to the `chat` Edge Function and read
 * back as server-sent events while the model works. The one place that knows the protocol's wire
 * shape — `supabase/functions/chat/protocol.ts` on the other side. `ChatProvider` sees typed events
 * and one outcome per turn, never a frame or a status code.
 *
 * **Not through supabase-js.** `functions.invoke` buffers the whole body before it answers, which
 * would hold every word until the turn ends. So this is `expo/fetch`, which streams on iOS and
 * Android (on web it is the browser's own `fetch`, which streams too), with the two headers
 * supabase-js would send: the session's access token and the target's public key.
 */

export type ChatScreenName = 'Lists' | 'ListDetail' | 'Sharing' | 'Account' | 'Notifications' | 'BlockedPeople';

type Direction = 'asc' | 'desc';

/** What the phone knows right now, sent with every message: `protocol.ts`'s `Context`. */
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
 * the database gave the server, never the model's (`supabase/functions/chat/tools/cards.ts`). Its id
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

export async function streamChat(
  request: ChatRequest,
  { onEvent, signal }: { onEvent: (event: ChatEvent) => void; signal: AbortSignal }
): Promise<ChatOutcome> {
  const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
  const token = data.session?.access_token;
  if (!token) {
    return { kind: 'refused', status: 401, retryable: false, error: failure('unauthorized', 'Not signed in.') };
  }
  if (signal.aborted) return { kind: 'interrupted' };

  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        v: 1,
        conversation: request.conversation,
        input: request.input,
        context: request.context,
      }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) return { kind: 'interrupted' };
    return { kind: 'refused', status: 0, retryable: true, error: failure(null, (error as Error)?.message ?? 'offline') };
  }

  if (response.status !== 200) return refusal(response);
  return readStream(response, onEvent, signal);
}

/** A refusal's `{ code, message }` body, as `fail()` and `callerOf` answer, or what came instead. */
async function refusal(response: { status: number; text: () => Promise<string> }): Promise<ChatOutcome> {
  const { status } = response;
  const text = await response.text().catch(() => '');
  let code: string | null = null;
  let message = text.trim() || `HTTP ${status}`;
  try {
    const body = JSON.parse(text) as { code?: unknown; message?: unknown };
    if (typeof body.code === 'string') code = body.code;
    if (typeof body.message === 'string') message = body.message;
  } catch {
    // A gateway's HTML, or nothing: no code, and the status decides.
  }
  const retryable = status === 0 || status >= 500 || status === 401;
  return { kind: 'refused', status, retryable, error: failure(code, message) };
}

type StreamResponse = {
  body: { getReader: () => { read: () => Promise<{ done: boolean; value?: Uint8Array }>; cancel: () => Promise<void> } } | null;
  text: () => Promise<string>;
};

async function readStream(
  response: StreamResponse,
  onEvent: (event: ChatEvent) => void,
  signal: AbortSignal
): Promise<ChatOutcome> {
  // Set from the parser's callback, so held in an object: a `let` assigned there reads as `null` to
  // the type checker after the loop.
  const seen: { done: Extract<ChatOutcome, { kind: 'done' }> | null; error: ChatFailure | null } = {
    done: null,
    error: null,
  };

  const parser = createSseParser(({ event, data }) => {
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(data) as Record<string, unknown>;
    } catch {
      return;
    }
    switch (event) {
      case 'text':
        if (typeof payload.delta === 'string') onEvent({ type: 'text', delta: payload.delta });
        return;
      case 'status':
        if (typeof payload.tool === 'string') onEvent({ type: 'status', tool: payload.tool });
        return;
      case 'action':
        if (typeof payload.id === 'string' && typeof payload.name === 'string') {
          onEvent({ type: 'action', id: payload.id, name: payload.name, args: payload.args });
        }
        return;
      case 'confirm': {
        const cards = Array.isArray(payload.calls) ? payload.calls.map(cardOf) : [];
        if (cards.length > 0 && cards.every((card) => card !== null)) onEvent({ type: 'confirm', cards: cards as ChatCard[] });
        else onEvent({ type: 'unexpected', event });
        return;
      }
      case 'outcome':
        if (typeof payload.id === 'string' && typeof payload.status === 'string') {
          const text = (value: unknown) => (typeof value === 'string' ? value : null);
          onEvent({
            type: 'outcome',
            id: payload.id,
            outcome: { status: payload.status, code: text(payload.code), message: text(payload.message) },
          });
        }
        return;
      case 'error':
        seen.error = failure(
          typeof payload.code === 'string' ? payload.code : null,
          typeof payload.message === 'string' ? payload.message : ''
        );
        return;
      case 'done':
        seen.done = {
          kind: 'done',
          conversation: payload.conversation ?? null,
          wrote: payload.wrote === true,
          usage: usageOf(payload.usage),
          error: seen.error,
        };
        return;
      default:
        onEvent({ type: 'unexpected', event });
    }
  });

  const reader = response.body?.getReader();
  if (!reader) {
    // No stream to read from: take the body whole.
    parser.push(await response.text().catch(() => ''));
  } else {
    const cancel = () => void reader.cancel().catch(() => undefined);
    signal.addEventListener('abort', cancel, { once: true });
    try {
      for (;;) {
        const { done: ended, value } = await reader.read();
        if (ended) break;
        if (value) parser.push(value);
      }
    } catch {
      // Dropped, or aborted: what arrived before counts, and the outcome says which.
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  }
  parser.end();

  if (seen.done) return seen.done;
  if (seen.error) return { kind: 'failed', error: seen.error };
  return { kind: 'interrupted' };
}

function failure(code: string | null, message: string): ChatFailure {
  return { code, message, sessionRevoked: code === '42501' && message === SESSION_REVOKED_MESSAGE };
}

const CARD_KINDS: readonly unknown[] = ['invite', 'set_role', 'remove_member', 'leave_list', 'withdraw_invitation', 'block'];
const ROLES: readonly unknown[] = ['reader', 'writer', 'owner'];

/** A card as `confirm` carries it, or `null` for one this app can't draw. */
function cardOf(value: unknown): ChatCard | null {
  if (typeof value !== 'object' || value === null) return null;
  const { id, kind, list, person, role } = value as Record<string, unknown>;
  const named = (target: unknown) => {
    if (target === null) return null;
    const { id: targetId, name } = (target ?? {}) as Record<string, unknown>;
    return typeof targetId === 'string' && typeof name === 'string' ? { id: targetId, name } : undefined;
  };
  const shownList = named(list);
  const shownPerson = named(person);
  if (typeof id !== 'string' || !CARD_KINDS.includes(kind) || shownList === undefined || shownPerson === undefined) return null;
  if (role !== null && !ROLES.includes(role)) return null;
  return { id, kind: kind as ChatCardKind, list: shownList, person: shownPerson, role: role as ChatCard['role'] };
}

function usageOf(value: unknown): ChatUsage | null {
  if (typeof value !== 'object' || value === null) return null;
  const { todayUsd, limitUsd } = value as Record<string, unknown>;
  return typeof todayUsd === 'number' && typeof limitUsd === 'number' ? { todayUsd, limitUsd } : null;
}

/** `date` as ISO 8601 in the device's own zone, offset included: `2026-10-30T14:05:09+01:00`. */
export function localIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}
