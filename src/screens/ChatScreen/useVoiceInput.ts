import { useLingui } from '@lingui/react';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Keyboard, Platform } from 'react-native';

import { isAppLocale } from '../../i18n/locales';
import type { AppLocale } from '../../i18n/locales/types';
import {
  abortListening,
  askToListen,
  draftWithWords,
  heardFrom,
  heardText,
  knownVoiceLanguage,
  listenForVoice,
  noteForError,
  startListening,
  stopListening,
  voiceLanguage,
  voiceLanguageRefused,
} from '../../lib/voiceInput';
import { NO_WORDS } from '../../lib/voiceInput/constants';
import type { VoiceNote, VoiceResult } from '../../lib/voiceInput/types';
import { VOICE_FINISH_MS } from './constants';
import type { VoiceInputOptions } from './types';
import { voiceNoteText } from './utils';

/**
 * The composer's Microphone (task 46 step 2). A tap asks for the microphone, then listens in the
 * interface's language, writing the words into the same draft the user types into, after what was
 * typed. A second tap stops; Send while listening stops and sends what was heard. A failure leaves
 * one note above the composer.
 *
 * A session runs from a granted tap until `end`, the finish timer, or an abort. Its event handlers
 * are subscribed once, so they read refs, never this render's values.
 */
export function useVoiceInput({ draft, setDraft, send, listId, busy, sheet }: VoiceInputOptions) {
  const { i18n } = useLingui();
  const locale: AppLocale = isAppLocale(i18n.locale) ? i18n.locale : 'en';
  const [language, setLanguage] = useState(() => knownVoiceLanguage(locale));
  // The interface language a `language-not-supported` error came in: the Microphone hides at once.
  // The seam remembers the tag, so it stays hidden until the language changes.
  const [unsupportedFor, setUnsupportedFor] = useState<AppLocale | null>(null);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState<VoiceNote | null>(null);

  const active = useRef(false);
  const starting = useRef(false);
  const stopping = useRef(false);
  const sendAfter = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The draft when listening started, the words since, and the draft last written from them.
  const typed = useRef('');
  const words = useRef(NO_WORDS);
  const composed = useRef('');
  // The note an error or `nomatch` left, shown when the session ends.
  const pending = useRef<VoiceNote | null>(null);
  const mounted = useRef(true);
  const latest = useRef({ send, setDraft, listId, locale, language });
  useEffect(() => {
    latest.current = { send, setDraft, listId, locale, language };
  });

  useEffect(() => {
    const known = knownVoiceLanguage(locale);
    setLanguage(known);
    if (known !== undefined) return;
    let current = true;
    void voiceLanguage(locale).then((tag) => {
      if (current) setLanguage(tag);
    });
    return () => {
      current = false;
    };
  }, [locale]);

  // Leaving Chat, or the app going to the background, aborts (rule 8). Not `inactive`: iOS reports
  // that for its own permission alerts and Control Center too.
  useEffect(() => {
    mounted.current = true;
    const subscription = listenForVoice({
      onResult: (event) => heard(event),
      onNoMatch: () => noteLater({ kind: 'nothing' }),
      onError: (code) => failed(code),
      onEnd: () => ended(),
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') abort();
    });
    return () => {
      mounted.current = false;
      appState.remove();
      subscription.remove();
      abort();
    };
  }, []);

  // A turn that starts while listening, a card answered, stops it; the words stay.
  useEffect(() => {
    if (busy) finish();
  }, [busy]);

  // Read out once, as the working line is.
  useEffect(() => {
    if (note) AccessibilityInfo.announceForAccessibility(voiceNoteText(note));
  }, [note]);

  async function pressMic() {
    if (active.current) return finish();
    if (busy || starting.current || typeof language !== 'string') return;
    Keyboard.dismiss();
    setNote(null);
    starting.current = true;
    const permission = await askToListen().catch(() => null);
    starting.current = false;
    if (!mounted.current) return;
    if (permission !== 'granted') {
      setNote(permission ? { kind: 'refused', forGood: permission === 'refused' } : { kind: 'failed' });
      return;
    }
    typed.current = draft;
    composed.current = draft;
    words.current = NO_WORDS;
    pending.current = null;
    active.current = true;
    setListening(true);
    try {
      startListening(language);
    } catch {
      close();
      setNote({ kind: 'failed' });
    }
  }

  function pressSend() {
    if (!active.current) {
      void send(draft, listId);
      return;
    }
    sendAfter.current = true;
    finish();
  }

  // A keystroke clears the note (rule 10).
  function type(text: string) {
    setNote(null);
    setDraft(text);
  }

  function heard(event: VoiceResult) {
    if (!active.current) return;
    words.current = heardFrom(words.current, event);
    composed.current = draftWithWords(typed.current, heardText(words.current));
    latest.current.setDraft(composed.current);
  }

  // Nothing heard never hides another note: an empty segment mid-session is no failure.
  function noteLater(next: VoiceNote) {
    if (!active.current) return;
    if (next.kind === 'nothing' && pending.current) return;
    pending.current = next;
  }

  function failed(code: string) {
    if (!active.current) return;
    if (code === 'language-not-supported') {
      setUnsupportedFor(latest.current.locale);
      if (typeof latest.current.language === 'string') voiceLanguageRefused(latest.current.language);
    }
    const next = noteForError(code, Platform.OS);
    if (next) noteLater(next);
  }

  // `end` is always the session's last event, whether we stopped it or the recognizer did.
  function ended() {
    if (!active.current) return;
    const anything = heardText(words.current) !== '';
    const sending = sendAfter.current && composed.current.trim() !== '';
    let next = pending.current;
    // Words were heard, or what was typed goes anyway: "Nothing was heard" would be noise.
    if (next?.kind === 'nothing' && (anything || sending)) next = null;
    if (!next && !anything && !sending) next = { kind: 'nothing' };
    close();
    setNote(next);
  }

  // Stops listening; `end` closes the session, or the timer does if `end` never comes.
  function finish() {
    if (!active.current || stopping.current) return;
    stopping.current = true;
    stopListening();
    timer.current = setTimeout(() => {
      close();
      abortListening();
    }, VOICE_FINISH_MS);
  }

  function abort() {
    if (!active.current) return;
    sendAfter.current = false;
    close();
    abortListening();
  }

  // The session is over and the box editable again. Send while listening sends now, once.
  function close() {
    active.current = false;
    stopping.current = false;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setListening(false);
    if (!sendAfter.current) return;
    sendAfter.current = false;
    void latest.current.send(composed.current, latest.current.listId);
  }

  const micShown = !sheet && typeof language === 'string' && unsupportedFor !== locale;

  return { micShown, listening, note, pressMic, pressSend, type };
}
