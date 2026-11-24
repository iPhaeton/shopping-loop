import { useLayoutEffect, useRef, useState } from 'react';
import type { ScrollView, TextInput } from 'react-native';
import { Platform } from 'react-native';

import { useKeyboardShown } from '../../components/useKeyboardShown';
import type { ChatScreenProps } from '../../navigation/types';
import { useChat } from '../../state/ChatContext/useChat';
import { COMPOSER_LINE, COMPOSER_MAX_LINES, COMPOSER_PAD } from './constants';
import { useVoiceInput } from './useVoiceInput';
import { noteHasSettings, voiceNoteText } from './utils';

export function useChatScreen({ route }: Pick<ChatScreenProps, 'route'>) {
  const typing = useKeyboardShown();
  const { entries, phase, working, draft, setDraft, consented, consentAsked, send, decide, stop, newChat, turnOn } = useChat();
  const scroll = useRef<ScrollView>(null);
  const [consentPending, setConsentPending] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [webHeight, setWebHeight] = useState(COMPOSER_LINE);
  const input = useRef<TextInput>(null);

  const listId = route.params?.listId;
  // A turn runs. Cards waiting (`awaiting`) leave the composer and New chat free: a message sent
  // then cancels them (the owner's pick, task 36 step 6).
  const busy = phase === 'sending' || phase === 'streaming';
  const sheet = !consented || consentAsked;
  const { micShown, listening, note, pressMic, pressSend, type } = useVoiceInput({
    draft,
    setDraft,
    send,
    listId,
    busy,
    sheet,
  });
  // Send while listening stops listening and sends what was heard, so it is enabled even before words.
  const canSend = draft.trim().length > 0 || listening;

  async function pressTurnOn() {
    setConsentPending(true);
    setConsentError(null);
    const { error } = await turnOn();
    setConsentPending(false);
    setConsentError(error);
  }

  const toEnd = (animated: boolean) => scroll.current?.scrollToEnd({ animated });

  // The web's text area keeps whatever height it is given, and reports a content height that never
  // drops below it, so it is measured here instead: at no height at all, its scroll height is its
  // text. Native text inputs grow and shrink by themselves, up to `maxHeight`.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = input.current as unknown as HTMLTextAreaElement | null;
    if (!node || typeof node.scrollHeight !== 'number') return;
    const height = node.style.height;
    node.style.height = '0px';
    const text = node.scrollHeight - 2 * COMPOSER_PAD;
    node.style.height = height;
    setWebHeight(Math.min(Math.max(text, COMPOSER_LINE), COMPOSER_LINE * COMPOSER_MAX_LINES));
  }, [draft]);

  return {
    typing,
    entries,
    working,
    draft,
    setDraft,
    send,
    decide,
    stop,
    newChat,
    scroll,
    consentPending,
    consentError,
    webHeight,
    input,
    listId,
    busy,
    canSend,
    sheet,
    pressTurnOn,
    toEnd,
    micShown,
    listening,
    voiceNote: note ? voiceNoteText(note) : null,
    voiceSettings: noteHasSettings(note),
    pressMic,
    pressSend,
    type,
  };
}
