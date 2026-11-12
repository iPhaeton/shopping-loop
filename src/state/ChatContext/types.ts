import type { ReactNode } from 'react';

import type { ChatCard, ChatCardOutcome, ChatDecision, ChatUsage } from '../../lib/chatApi/types';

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
 *   server has run or cancelled it, its `outcome`. `text` is empty. Step 7c: a choose card's
 *   `decision` is the picked row's id or `cancel`.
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

export type ChatContextValue = {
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

export type Props = { children: ReactNode };
