import { t } from '@lingui/core/macro';

import type { Member } from '../../../lib/membersApi/types';
import type { Role } from '../../../state/types';

/** A member's name, falling back to their email for an account that hasn't cleared the name gate
 * yet (pre-migration rows) — never the reverse. */
export function displayNameFor(member: Member): string {
  return member.name ?? member.email;
}

/** A member row's role picker options, as VoiceOver names them. */
export function setRoleOf(name: string, role: Role): string {
  switch (role) {
    case 'reader':
      return t({ comment: "VoiceOver only: the Reader option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to reader` });
    case 'writer':
      return t({ comment: "VoiceOver only: the Writer option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to writer` });
    case 'owner':
      return t({ comment: "VoiceOver only: the Owner option on a member's row. {name} is a person's name as they typed it: never inflect it. Their gender is unknown, so avoid a gendered past tense.", message: `Set ${name} to owner` });
  }
}
