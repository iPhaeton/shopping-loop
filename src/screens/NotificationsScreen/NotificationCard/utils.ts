import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import type { ReactNode } from 'react';

import type { Notification } from '../../../lib/notificationsApi/types';
import type { List, Role } from '../../../state/types';

/**
 * A card's sentence: one whole message per kind, so a language orders the two names its own way.
 * A descriptor, so the one message serves twice — rendered with the names in bold, where `name` and
 * `listName` are `<Text>`s that `Trans` slots in as elements (never parsed as text), and as the plain
 * string in the card's `accessibilityValue`.
 */
export function sentence(kind: Notification['kind'], name: ReactNode, listName: ReactNode): MessageDescriptor {
  switch (kind) {
    case 'list_invitation':
      return msg({
        comment: "A notification: someone invited this person to a list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form. {listName} is the list's name as typed: never inflect it.",
        message: `${name} invited you to ${listName}`,
      });
    case 'invitation_accepted':
      return msg({
        comment: "A notification: someone accepted this person's invitation to a list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form. {listName} is the list's name as typed: never inflect it.",
        message: `${name} accepted your invitation to ${listName}`,
      });
    case 'invitation_declined':
      return msg({
        comment: "A notification: someone declined this person's invitation to a list. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense; use a present tense, a passive or a label form. {listName} is the list's name as typed: never inflect it.",
        message: `${name} declined your invitation to ${listName}`,
      });
  }
}

export function held(lists: List[], listId: string) {
  return lists.some((list) => list.id === listId);
}

/** A pending invitation's role, under its sentence. */
export function roleLead(role: Role): string {
  switch (role) {
    case 'reader':
      return t({ comment: 'Under a pending invitation: the role it offers, can only see the list. Short, small print.', message: 'as a reader' });
    case 'writer':
      return t({ comment: 'Under a pending invitation: the role it offers, can add and change items. Short, small print.', message: 'as a writer' });
    case 'owner':
      return t({ comment: 'Under a pending invitation: the role it offers, can also share, rename and delete the list. Short, small print.', message: 'as an owner' });
  }
}
