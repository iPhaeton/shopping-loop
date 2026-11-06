import { plural, t } from '@lingui/core/macro';

import { CHAT, DATABASE, EDGE_FUNCTIONS } from './constants';
import type { ServerFailure } from './types';

/**
 * The catalog's text for a server message this app recognises, in the active language — or `null`.
 *
 * - **The database** by SQLSTATE plus exact text. Its codes are shared — every permission refusal is
 *   `42501` — so the text is what says which refusal it was. No migration attaches anything more
 *   stable; the drift test reads the migrations instead, so a reworded `raise` fails the suite rather
 *   than quietly falling back to English.
 * - **An Edge Function** by its `code` alone: each code has one message, written in this repo.
 * - **GoTrue** by its `code`, and by the text's shape where the text carries a value — a number of
 *   seconds, which becomes a plural — or where one code covers unrelated texts.
 *
 * A number in a message is never read back out of the database's text: the limits come from
 * `limits.ts`, so the English output is the raw text exactly, `1,000` included.
 */
export function recognise({ message, code }: ServerFailure): string | null {
  if (!code) return null;
  return fromDatabase(code, message) ?? fromEdgeFunction(code) ?? fromAuth(code, message);
}

/** `recognise`, or the text as it arrived (D11): something this app does not know stays English. */
export function serverMessage(failure: ServerFailure): string {
  return recognise(failure) ?? failure.message;
}

function fromDatabase(code: string, message: string): string | null {
  const texts = own(DATABASE, code);
  const text = texts && own(texts, message);
  return text ? text() : null;
}

function fromEdgeFunction(code: string): string | null {
  const text = own(EDGE_FUNCTIONS, code);
  return text ? text() : null;
}

/**
 * The catalog's text for a `chat` code, in the active language, or `null` for a code this app does
 * not know — one a newer server added. `resetsAt` is said only by `over_quota`.
 */
export function chatMessage(code: string, { resetsAt }: { resetsAt: string }): string | null {
  const text = own(CHAT, code);
  return text ? text(resetsAt) : null;
}

/**
 * GoTrue's errors, by `AuthError.code` — every one in `AUTH_SAMPLES`. A code that only ever means one
 * thing is recognised by the code alone, so a GoTrue that rewords it still gets the translation; a
 * code whose text carries a number has it parsed back into a plural; and a code GoTrue uses for
 * unrelated failures (`validation_failed`) also needs the exact text. A text that fits none of these
 * returns `null`, and shows as it arrived.
 */
function fromAuth(code: string, message: string): string | null {
  switch (code) {
    case 'otp_expired':
      return t({
        comment:
          "Under the code field on the sign-in screen: the six-digit code typed was wrong, or too old. The English is the server's own words, with no full stop: write it as your language's UI would.",
        message: 'Token has expired or is invalid',
      });
    case 'over_email_send_rate_limit': {
      // The same code also answers an hourly limit, in words with no number, which stays English.
      const wait = /^For security purposes, you can only request this after (\d+) seconds\.$/.exec(message);
      if (!wait) return null;
      const seconds = Number(wait[1]);
      return t({
        comment:
          'Under the email field on the sign-in screen: a new code was asked for too soon after the last one. # is how many seconds are left, and can be 0.',
        message: plural(seconds, { other: 'For security purposes, you can only request this after # seconds.' }),
      });
    }
    case 'validation_failed':
      return message === 'Unable to validate email address: invalid format'
        ? t({
            comment: 'Under the email field on the sign-in screen: what was typed is not an email address.',
            message: 'Unable to validate email address: invalid format',
          })
        : null;
    default:
      return null;
  }
}

/** A key's own value: a code like `constructor` must not reach `Object.prototype`. */
function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}
