/** Five lines of 17/23 text in the composer, then it scrolls. */
export const COMPOSER_LINE = 23;
export const COMPOSER_MAX_LINES = 5;
/** The composer's text box above and below its lines: one line makes the 52 pt pill. */
export const COMPOSER_PAD = 10.5;
/**
 * Send while listening, or a second Microphone tap, stops listening and waits this long for the
 * last words and `end`. A recognizer that never sends `end` is cut off here, keeping what it heard.
 */
export const VOICE_FINISH_MS = 2000;
