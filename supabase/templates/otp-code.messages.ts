import { msg } from '@lingui/core/macro';

/**
 * The sign-in code email's text, one message per block of `otp-code.html`. These messages have a
 * catalog of their own (`lingui.config.ts`), so the app's bundle never carries them. The invitation
 * email's messages (`invite-email.messages.ts`) share it, and its last line is this `footer`.
 *
 * Nothing imports this module. `npm run i18n:extract` reads it, `scripts/translate.mjs` translates
 * the catalog, and `scripts/build-email.mjs` writes `otp-code.html` and `config.toml`'s two subjects
 * from it. A message's `context` names its block, which is how the generator finds it.
 *
 * The English is task 27's, word for word. "One hour" stays in words, matching `otp_expiry = 3600`.
 */
export const otpCode = [
  msg({
    context: 'subject',
    comment: "The sign-in code email's subject line, as an inbox lists it. Plain text.",
    message: 'Your ShoppingLoop sign-in code',
  }),
  msg({
    context: 'heading',
    comment: "The sign-in code email's heading, at the top of the email. In English it is the subject's text.",
    message: 'Your ShoppingLoop sign-in code',
  }),
  msg({
    context: 'intro',
    comment:
      "The email's first sentence. {email} is the address the code was asked for, inserted as typed. The six-digit code follows on a line of its own.",
    message: 'We got a request to sign in to ShoppingLoop with {email}. Enter this code in the app:',
  }),
  msg({
    context: 'expiry',
    comment: 'Below the code. The code works for one hour: write the time in words.',
    message: 'The code expires in one hour.',
  }),
  msg({
    context: 'safety',
    comment: 'For someone who did not ask for a code: nothing happens unless the code is entered in the app.',
    message: "If you didn't ask for it, you can ignore this email. No one can sign in without the code.",
  }),
  msg({
    context: 'footer',
    comment:
      "The email's last line, in small print. <0>{address}</0> is the support email address, shown as a link: keep it exactly as written.",
    message: 'This email was sent by ShoppingLoop. Questions? Write to <0>{address}</0>.',
  }),
];
