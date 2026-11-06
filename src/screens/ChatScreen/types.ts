import type { ChatDecision } from '../../lib/chatApi/types';
import type { ChatEntry } from '../../state/ChatContext/types';

export type IntroProps = { onPick: (text: string) => void };

export type EntryProps = {
  entry: ChatEntry;
  hint: string;
  busy: boolean;
  newChatLabel: string;
  onNewChat: () => void;
  onDecide: (cardId: string, decision: ChatDecision) => void;
};
