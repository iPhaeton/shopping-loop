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

/** Under an invitation's name or address: how long ago it was sent. */
export function invitedAge(age: string): string {
  return t({
    comment:
      'Under the name or the email address of someone invited to a list. {age} is how long ago, a whole phrase such as "5 min ago" or "just now". Avoid a participle that shows the gender of the person invited: their gender is unknown. Keep it to about 14 characters before the age: it sits beside a role badge.',
    message: `Invited ${age}`,
  });
}

/** The visible text of an invitation's withdraw confirm button, while it is sent and before. */
export function withdrawLabel(pending: boolean): string {
  return pending
    ? t({ comment: 'The Withdraw button while the withdrawal is being sent. Fits about 12 characters.', message: 'Withdrawing…' })
    : t({
        comment: 'Button (verb) in a confirm: withdraws the invitation. Fits about 12 characters, half of a row.',
        message: 'Withdraw',
      });
}
