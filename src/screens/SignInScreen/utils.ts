import { t } from '@lingui/core/macro';

import type { SignOutReason } from '../../state/SessionContext/types';

/** Why this device is here, when it did not choose to be. One line, never two. */
export function noticeFor(reason: SignOutReason): string {
  switch (reason) {
    case 'revoked':
      return t({
        comment: 'Above the sign-in form after this device was signed out from another one. Keep it to one line.',
        message: 'You were signed out on another device.',
      });
    case 'deleted':
      return t({
        comment: 'Above the sign-in form after the account was deleted. Keep it to one line.',
        message: 'Your account was deleted.',
      });
  }
}
