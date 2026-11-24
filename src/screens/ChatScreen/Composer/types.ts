import type { RefObject } from 'react';
import type { TextInput } from 'react-native';

export type Props = {
  draft: string;
  inputRef: RefObject<TextInput | null>;
  /** The web's text area height, measured by `useChatScreen`. */
  webHeight: number;
  /** The conversation's quiet ink, which the voice note shares. */
  hint: string;
  /** A turn runs: Send is Stop, and the Microphone is disabled. */
  busy: boolean;
  canSend: boolean;
  /** The Microphone is drawn at all. */
  mic: boolean;
  listening: boolean;
  /** The voice note's words, or `null` for none. */
  note: string | null;
  /** The note offers `Settings`. */
  settings: boolean;
  onChangeText: (text: string) => void;
  onMic: () => void;
  onSend: () => void;
  onStop: () => void;
  onSettings: () => void;
};
