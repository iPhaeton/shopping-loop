import type { Card } from '../tools/cards/types.ts';
import type { Answer, Handles } from '../tools/handles/types.ts';
import type { CardOutcome } from '../tools/outcome/types.ts';
import type { FAILURES } from './constants.ts';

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
  /** `${provider}:${model}`, e.g. `anthropic:claude-haiku-5-5`. */
  model: string;
  /** `promptVersion()` of the system prompt and the tools the conversation was made with. */
  prompt: string;
  transcript: unknown[];
  /** The last model call's input tokens, cached ones included, for `conversation_full`. */
  lastInputTokens: number;
  /**
   * Step 7a: the handles map (`tools/handles/index.ts`), from each handle the model has seen to its
   * real id and its name as the database gave it. Cards and replies take their names from it; it
   * replaced step 6's `seen`. `null` only in a conversation from before step 7a, which
   * `checkConversation` refuses as outdated.
   */
  handles: Handles | null;
  /**
   * Step 7b: the quarantined model's answers, oldest first, at most 10. Each has its `A` handle in the
   * map, and its row texts their `T` handles. Empty in a conversation from before step 7b.
   */
  answers: Answer[];
  /**
   * Step 6: a turn paused for the user's decisions. `ready` holds every result of the message that
   * paused, in call order; a waiting call's slot has `content: null` until it is decided. The
   * transcript ends at that message, its results not yet appended.
   */
  pending: Pending | null;
  /** Step 6: the paused turn's model calls so far, so the call cap counts both sides of the pause. */
  turnCalls: number;
  /**
   * Task 53: the deferred tools `find_tools` has loaded, in load order; empty in a new conversation.
   * A loaded tool may be called through `call_tool` and stays loaded. Kept here because it can't be
   * read back from the transcript, which is each adapter's own format. A device that edits it gains
   * nothing: at worst the model calls a tool whose description it hasn't read, and `resolve()` still
   * checks the input.
   */
  loaded: string[];
};

export type ToolResult = { callId: string; content: unknown; isError: boolean };
export type PendingCall = { id: string; name: string; input: unknown; card: Card };
export type Pending = { calls: PendingCall[]; ready: ToolResult[] };
/**
 * A card's answer: `confirm` or `cancel`; on a choose card (step 7c, design point 11), `cancel` or the
 * real id of the row picked, never `confirm`. `checkInput` holds each card to its own.
 */
export type Decision = string;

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
  /**
   * A tool call starts. `invalid` marks a call refused as the model's mistake: to no known tool, with an input
   * its schema refuses, or (task 53) a deferred tool misused, or a copy of an earlier call in its message.
   */
  | { type: 'status'; data: { tool: string; invalid?: true } }
  /**
   * A device action for the app to apply now: the tool's name and its arguments, resolved, so a list
   * is its real id, never a handle (step 7a).
   */
  | { type: 'action'; data: { id: string; name: string; args: unknown } }
  /** Step 6: the turn has paused; each call waits for the user's tap on its card. `done` follows. */
  | { type: 'confirm'; data: { calls: Card[] } }
  /**
   * Step 6: what a decided call did, for its card, before the model says anything about it. Step 7c:
   * `chosen` for a pick, and a batch's one answer (`cardOutcome`), `partly_applied` with its `counts`.
   */
  | { type: 'outcome'; data: { id: string } & CardOutcome }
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

export type FailureCode = keyof typeof FAILURES;

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** The server settings, from `[edge_runtime.secrets]`. Changing one is a secret and a restart. */
export type Settings = {
  provider: string;
  model: string;
  /**
   * Step 7b: `CHAT_QUARANTINED_MODEL`, the quarantined model on the same provider, or `null` for the
   * turn's own main model (`quarantinedSettings` in `adapters/index.ts`).
   */
  quarantinedModel: string | null;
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
  /**
   * Task 39: `CHAT_VERBOSE`, a block per model call in the function's log, both models' text and tool
   * calls. It takes effect on the local stack only (`verboseOn` in `adapters/verbose/index.ts`).
   */
  verbose: boolean;
  /** The fake adapter's guard: it runs only against the local stack. */
  supabaseUrl: string | null;
};
