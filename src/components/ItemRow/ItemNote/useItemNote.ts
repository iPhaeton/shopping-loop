import { useState } from 'react';
import {
  Platform,
  type LayoutChangeEvent,
  type NativeSyntheticEvent,
  type TextLayoutEventData,
} from 'react-native';

import { FOLDED_LINES, NOTE_LINE } from './constants';

export function useItemNote() {
  // How many lines the note takes unfolded, read off a hidden, unclamped copy laid out at the same
  // width; 0 until it has laid out, so a note shows no control before it is known to need one. Only
  // a layout moves it — the text or the width changing — never a render.
  const [lines, setLines] = useState(0);

  // Native: the lines as laid out, right under Dynamic Type too, where the line height scales with
  // the font.
  function measureLines(event: NativeSyntheticEvent<TextLayoutEventData>) {
    setLines(event.nativeEvent.lines.length);
  }

  // Web: react-native-web has no `onTextLayout`, so the copy's height in lines. Web has no font
  // scaling, so the line is always `NOTE_LINE`.
  function measureHeight(event: LayoutChangeEvent) {
    setLines(Math.round(event.nativeEvent.layout.height / NOTE_LINE));
  }

  return {
    overflows: lines > FOLDED_LINES,
    onTextLayout: Platform.OS === 'web' ? undefined : measureLines,
    onLayout: Platform.OS === 'web' ? measureHeight : undefined,
  };
}
