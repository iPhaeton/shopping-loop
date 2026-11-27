import { useEffect, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { ROW_HEIGHT } from './constants';
import type { ItemRowInput } from './types';

export function useItemRow({ item, onEditing }: ItemRowInput) {
  // The editor, in place of the row rather than in a bar at the top of the screen, so on a long list
  // it opens where the user just tapped. `AddBar` seeds the title's draft from the title when the
  // editor opens and not after — a starting point rather than a controlled value, so a rename
  // arriving from another device while this one is typing does not clobber the field; the note's
  // draft works the same way (`useItemEditor`). Row-local state, which a `FlatList` may discard if
  // the row is scrolled far enough to be unmounted; accepted, as an open `AddBar` draft is.
  const [editing, setEditing] = useState(false);

  // How tall the checkbox row is, on a row with a note: the pencil and the bin sit over it at that
  // height, so they centre on the title as they do on a row with no note. A one-line title is the
  // 60 pt minimum; only a two-line title is taller, and moves them once it has laid out.
  const [tapHeight, setTapHeight] = useState(ROW_HEIGHT);

  // The screen learns that an editor is open here, and that it closed — by Save, Cancel, or the row
  // unmounting under it — so a keyboard opened for anything else never scrolls to this row.
  useEffect(() => {
    if (!editing) return;
    onEditing?.(item.id, true);
    return () => onEditing?.(item.id, false);
  }, [editing, item.id, onEditing]);

  function measureTap(event: LayoutChangeEvent) {
    const { height } = event.nativeEvent.layout;
    if (height !== tapHeight) setTapHeight(height);
  }

  return { editing, setEditing, tapHeight, measureTap };
}
