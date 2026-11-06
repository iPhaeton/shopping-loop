import { useState } from 'react';

import type { ItemRowInput } from './types';

export function useItemRow({ item, onRename }: ItemRowInput) {
  // The rename editor, in place of the row rather than in a bar at the top of the screen, so on a
  // long list it opens where the user just tapped. `AddBar` seeds its draft from the title when the
  // editor opens and not after — a starting point rather than a controlled value, so a rename
  // arriving from another device while this one is typing does not clobber the field. Row-local
  // state, which a `FlatList` may discard if the row is scrolled far enough to be unmounted;
  // accepted, as an open `AddBar` draft is.
  const [editing, setEditing] = useState(false);

  function submitRename(draft: string) {
    // Unchanged is not a rename: nothing is queued, so nothing is sent.
    if (draft.trim() !== item.title) onRename?.(item.id, draft);
    setEditing(false);
  }

  return { editing, setEditing, submitRename };
}
