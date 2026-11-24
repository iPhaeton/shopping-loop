/** What a tap on the Microphone may go on to do, as the permission request answered it. */
export type VoicePermission = 'granted' | 'ask-again' | 'refused';

/** The two fields of a permission answer that decide it. */
export type PermissionAnswer = { granted: boolean; canAskAgain: boolean };

/**
 * The notes with no variants: nothing heard, no connection, the microphone in use or interrupted,
 * speech recognition unavailable, not in this language, and any other failure.
 */
export type PlainNoteKind = 'nothing' | 'offline' | 'busy' | 'unavailable' | 'unsupported' | 'failed';

/**
 * The one quiet line above the composer after a voice failure (task 46 step 1). `refused`: the
 * microphone, or iOS's speech recognition, was refused; `forGood` when the system will not ask again.
 */
export type VoiceNote = { kind: 'refused'; forGood: boolean } | { kind: PlainNoteKind };

/**
 * A `result` event, reduced to what the words are built from. Only the first alternative is read:
 * listening asks for one.
 */
export type VoiceResult = { isFinal: boolean; results: readonly { transcript: string }[] };

/**
 * The words of one listening session: what the recognizer committed, segment by segment, and the
 * segment still forming.
 */
export type HeardWords = {
  finals: readonly string[];
  partial: string;
  /** The last event was a final, so a final with the same words right after it is a repeat. */
  afterFinal: boolean;
};

export type VoiceHandlers = {
  onResult: (event: VoiceResult) => void;
  onNoMatch: () => void;
  onError: (code: string) => void;
  onEnd: () => void;
};

export type VoiceSubscription = { remove: () => void };
