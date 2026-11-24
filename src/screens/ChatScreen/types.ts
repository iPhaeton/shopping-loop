import type { ChatContextValue } from '../../state/ChatContext/types';

/** What the Microphone needs from the screen: the draft it writes into, Send's own call, and the state that shows or disables it. */
export type VoiceInputOptions = Pick<ChatContextValue, 'draft' | 'setDraft' | 'send'> & {
  listId: string | undefined;
  /** A turn runs: the Microphone is disabled. */
  busy: boolean;
  /** The consent sheet is up: the Microphone is absent. */
  sheet: boolean;
};
