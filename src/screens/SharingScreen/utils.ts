import { t } from '@lingui/core/macro';

import type { Role } from '../../state/types';

/** A role as the badge on a member's or an invitation's row shows it: lowercase, capitalized by its style. */
export function roleBadge(role: Role): string {
  switch (role) {
    case 'reader':
      return t({ context: 'badge', comment: "A member's role, on a badge: can only see the list. Lowercase; the badge capitalizes the first letter.", message: 'reader' });
    case 'writer':
      return t({ context: 'badge', comment: "A member's role, on a badge: can add and change items. Lowercase; the badge capitalizes the first letter.", message: 'writer' });
    case 'owner':
      return t({ context: 'badge', comment: "A member's role, on a badge: can also share, rename and delete the list. Lowercase; the badge capitalizes the first letter.", message: 'owner' });
  }
}

/** The invite role picker's options, as VoiceOver names them. */
export function inviteAs(role: Role): string {
  switch (role) {
    case 'reader':
      return t({ comment: 'VoiceOver only: the Reader option of the role a new person is invited with.', message: 'Invite as reader' });
    case 'writer':
      return t({ comment: 'VoiceOver only: the Writer option of the role a new person is invited with.', message: 'Invite as writer' });
    case 'owner':
      return t({ comment: 'VoiceOver only: the Owner option of the role a new person is invited with.', message: 'Invite as owner' });
  }
}
