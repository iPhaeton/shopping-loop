import type { ChatDecision } from '../../../lib/chatApi/types';
import type { ChatEntry } from '../../../state/ChatContext/types';

export type Props = {
  entry: ChatEntry;
  hint: string;
  busy: boolean;
  newChatLabel: string;
  onNewChat: () => void;
  onDecide: (cardId: string, decision: ChatDecision) => void;
};
