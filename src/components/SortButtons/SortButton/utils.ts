import { t } from '@lingui/core/macro';

import type { ItemSort, ListSort, SortKey } from '../../../state/arrange/types';

/** What each button reads as: its label, then its state as `accessibilityValue`. */
export function labelFor(key: SortKey): string {
  switch (key) {
    case 'todo':
      return t({ comment: 'VoiceOver only: the sort button that puts items still to do first or last.', message: 'Sort by to do' });
    case 'az':
      return t({ comment: 'VoiceOver only: the sort button that sorts alphabetically.', message: 'Sort by name' });
    case 'date':
      return t({ comment: 'VoiceOver only: the sort button that sorts by when each was added.', message: 'Sort by date added' });
  }
}

/** A key's face and spoken state. An unlit button shows the face its first tap turns on. */
export function describe(
  sort: ListSort | ItemSort,
  key: SortKey
): { on: boolean; face: string; value: string; arrow?: 'up' | 'down' } {
  switch (key) {
    case 'todo': {
      const todo = 'todo' in sort ? sort.todo : null;
      return {
        on: todo !== null,
        face:
          todo === 'last'
            ? t({
                comment:
                  'Sort button (lit): items still to do go last, so done items come first. Fits about 11 characters (10 in Cyrillic), one of three equal buttons: anything longer is cut off.',
                message: 'To Do Last',
              })
            : t({
                comment: 'Sort button: items still to do go first. Fits about 11 characters (10 in Cyrillic), one of three equal buttons: anything longer is cut off.',
                message: 'To Do First',
              }),
        value:
          todo === null
            ? off()
            : todo === 'first'
              ? t({ comment: 'VoiceOver only: the to-do sort button is on, items still to do first.', message: 'To do first' })
              : t({ comment: 'VoiceOver only: the to-do sort button is on, done items first.', message: 'To do last' }),
      };
    }
    case 'az':
      return {
        on: sort.az !== null,
        face:
          sort.az === 'desc'
            ? t({
                comment: 'Sort button (lit), reverse alphabetical: the last and first letters of the alphabet. Fits about 10 characters.',
                message: 'Z–A',
              })
            : t({
                comment: 'Sort button, alphabetical: the first and last letters of the alphabet. Fits about 10 characters.',
                message: 'A–Z',
              }),
        value:
          sort.az === null
            ? off()
            : sort.az === 'asc'
              ? t({ comment: 'VoiceOver only: a sort order, alphabetical.', message: 'A to Z' })
              : t({ comment: 'VoiceOver only: a sort order, reverse alphabetical.', message: 'Z to A' }),
      };
    case 'date':
      return {
        on: true,
        face: t({
          comment:
            'Sort button (noun): sorts by the date each list or item was added, its arrow showing the direction. Fits about 8 characters beside the arrow.',
          message: 'Date',
        }),
        value:
          sort.date === 'asc'
            ? t({ comment: 'VoiceOver only: the date sort button\'s state, oldest added first.', message: 'Oldest first' })
            : t({ comment: 'VoiceOver only: the date sort button\'s state, newest added first.', message: 'Newest first' }),
        arrow: sort.date === 'asc' ? 'up' : 'down',
      };
  }
}

/** A sort button that is not lit. */
export function off(): string {
  return t({ comment: 'VoiceOver only: a sort button is switched off.', message: 'Off' });
}
