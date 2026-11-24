import { t } from '@lingui/core/macro';
import { Platform } from 'react-native';

import type { VoiceNote } from '../../lib/voiceInput/types';

/** A voice note's words (task 46 step 1). A refusal reads differently on each platform. */
export function voiceNoteText(note: VoiceNote): string {
  switch (note.kind) {
    case 'refused':
      return refusedText(note.forGood);
    case 'nothing':
      return t({
        comment: 'The phone listened but heard no words. One line holds about 45 characters; two lines are fine.',
        message: 'Nothing was heard. Tap the microphone and speak.',
      });
    case 'offline':
      return t({
        comment: "The phone's speech recognition could not reach its server. One line holds about 45 characters; two lines are fine.",
        message: 'Speech recognition needs an internet connection.',
      });
    case 'busy':
      return t({
        comment: 'Another app, a call or Siri took the microphone. One line holds about 45 characters; two lines are fine.',
        message: 'The microphone is busy. Try again in a moment.',
      });
    case 'unavailable':
      return t({
        comment: "The phone's speech recognition is turned off or unavailable. One line holds about 45 characters; two lines are fine.",
        message: "Speech recognition isn't available right now.",
      });
    case 'unsupported':
      return t({
        comment: "The phone can't recognise speech in the app's language; the microphone button disappears. One line holds about 45 characters; two lines are fine.",
        message: "Speech recognition isn't available in this language.",
      });
    case 'failed':
      return t({
        comment: 'Any other failure while the phone listened. One line holds about 45 characters; two lines are fine.',
        message: 'Something went wrong while listening. Try again.',
      });
  }
}

function refusedText(forGood: boolean): string {
  if (!forGood) {
    return t({
      comment: "Shown above the AI assistant's message box after the user refused the microphone; tapping the microphone asks again. One line holds about 45 characters.",
      message: 'To speak a message, allow the microphone.',
    });
  }
  if (Platform.OS === 'ios') {
    return t({
      comment: "Shown above the AI assistant's message box after the user refused iOS's microphone or speech recognition permission. 'Speech recognition' and 'Settings' are what iOS calls the permission and its Settings app in this language. Keep it under about 100 characters: three lines beside the Settings button.",
      message: 'To speak a message, allow the microphone and speech recognition in Settings.',
    });
  }
  if (Platform.OS === 'web') {
    return t({
      comment: "Web only: the browser won't ask again, and the app can't open its settings. Keep it under about 90 characters: two lines.",
      message: "To speak a message, allow the microphone in your browser's settings for this site.",
    });
  }
  return t({
    comment: "Shown above the AI assistant's message box after the user refused Android's microphone permission, which Android won't ask for again. 'Settings' is what Android calls its Settings app in this language. Keep it under about 100 characters: three lines beside the Settings button.",
    message: 'To speak a message, allow the microphone in Settings.',
  });
}

/** A refusal for good on a phone offers the app's page in the Settings app; a browser's can't be opened. */
export function noteHasSettings(note: VoiceNote | null): boolean {
  return note?.kind === 'refused' && note.forGood && Platform.OS !== 'web';
}
