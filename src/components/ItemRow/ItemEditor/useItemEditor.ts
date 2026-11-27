import { useState } from 'react';
import { Platform, type NativeSyntheticEvent, type TextInputContentSizeChangeEventData } from 'react-native';

import { FIELD_BORDERS, FIELD_MAX_HEIGHT, FIELD_MIN_HEIGHT } from './constants';
import type { ItemEditorInput } from './types';

export function useItemEditor({ item, onRename, onSetNote, onClose }: ItemEditorInput) {
  // The note's draft, seeded once when the editor opens, as `AddBar` seeds the title's: a note
  // arriving from another device while this one is typing does not clobber the field.
  const [note, setNote] = useState(item.note ?? '');

  // Web only: the field's height. iOS and Android grow a multi-line field by themselves up to its
  // `maxHeight`; a browser's textarea does not, so it is sized from its content, between one line
  // and three, starting at one (a textarea's own default is two). The content height never drops
  // below the box's own, so on web it only grows while the editor is open.
  const [height, setHeight] = useState(Platform.OS === 'web' ? FIELD_MIN_HEIGHT : undefined);

  function grow(event: NativeSyntheticEvent<TextInputContentSizeChangeEventData>) {
    const content = event.nativeEvent.contentSize.height + FIELD_BORDERS;
    const next = Math.min(Math.max(content, FIELD_MIN_HEIGHT), FIELD_MAX_HEIGHT);
    if (next !== height) setHeight(next);
  }

  // `AddBar`'s Save, and Return in the title field. Each half is sent only if it changed (D4), so
  // nothing is queued for a Save that changed nothing; a blank note is "no note", sent as `null`.
  function submit(title: string) {
    if (title.trim() !== item.title) onRename?.(item.id, title);
    const next = note.trim() || null;
    if (next !== item.note) onSetNote?.(item.id, next);
    onClose();
  }

  return {
    note,
    setNote,
    height,
    onContentSizeChange: Platform.OS === 'web' ? grow : undefined,
    submit,
  };
}
