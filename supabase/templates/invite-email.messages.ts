import { msg } from '@lingui/core/macro';

/**
 * The invitation email's text (task 47): the email `invite-by-email` sends to an address an owner
 * invited, and the two plain-text answers of `invite-email-opt-out`. One message per block, the block
 * named by `context`, each prefixed `invite-`. The email's last line is the sign-in email's own
 * `footer` message (`otp-code.messages.ts`), shared, so it is not declared again here.
 *
 * Nothing imports this module. `npm run i18n:extract` reads it into the email catalog
 * (`lingui.config.ts`), and `scripts/build-email.mjs` writes
 * `supabase/functions/_shared/inviteEmail/` (`index.ts`, `constants.ts`, `types.ts`) from that catalog,
 * which both functions import.
 * A language with any of these blocks untranslated sends the English invitation.
 */
export const inviteEmail = [
  msg({
    context: 'invite-subject',
    comment:
      "The invitation email's subject line, as an inbox lists it. Plain text. {name} is the inviter's name as they typed it: never inflect it, and their gender is unknown.",
    message: '{name} invited you to a shopping list on ShoppingLoop',
  }),
  msg({
    context: 'invite-heading',
    comment: "The invitation email's heading, at the top of the email.",
    message: "You're invited to a shopping list",
  }),
  msg({
    context: 'invite-intro',
    comment:
      "The invitation email's first sentence. {name} is the inviter's name as they typed it: never inflect it, and their gender is unknown.",
    message: '{name} wants to share a shopping list with you on ShoppingLoop.',
  }),
  msg({
    context: 'invite-how',
    comment:
      'How to answer the invitation: install the app and sign in with the invited address. {email} is the invited address, inserted as typed. The invitation expires after 30 days.',
    message: 'To answer, get the app and sign in with {email}. The invitation waits there for 30 days.',
  }),
  msg({
    context: 'invite-apple',
    comment:
      '"Sign in with Apple" and "Share My Email" are Apple\'s: use the names Apple uses in this language. Choosing Hide My Email gives the app a different address, so the invitation would not reach the account.',
    message: "If you use Sign in with Apple, choose Share My Email, or the invitation won't find you.",
  }),
  msg({
    context: 'invite-button',
    comment: 'A button that opens the App Store page of the app. Fits about 20 characters.',
    message: 'Get ShoppingLoop',
  }),
  msg({
    context: 'invite-safety',
    comment:
      "For someone who does not know the inviter: nothing happens unless they answer. {name} is the inviter's name as they typed it: never inflect it, and their gender is unknown.",
    message: "If you don't know {name}, you can ignore this email.",
  }),
  msg({
    context: 'invite-opt-out',
    comment:
      'Small print above the last line. <0>…</0> is a link that stops invitation emails to this address: keep the tags.',
    message: "Don't want invitation emails? <0>Stop them for this address</0>.",
  }),
  msg({
    context: 'invite-privacy',
    comment:
      "Small print under the opt-out, the whole text a link: it opens ShoppingLoop's Privacy Policy on its website, which says how the invited address is used. Use this document's usual name in this language, as the app's Account screen does.",
    message: 'Privacy Policy',
  }),
  msg({
    context: 'invite-opt-out-done',
    comment:
      "Plain text shown in a browser after the email's opt-out link is opened: no more invitation emails will go to this address.",
    message: "Done. ShoppingLoop won't send invitation emails to this address again.",
  }),
  msg({
    context: 'invite-opt-out-invalid',
    comment:
      "Plain text shown in a browser when the email's opt-out link is broken or incomplete: open it again from the email, the whole link.",
    message: "This link doesn't work. Open it again from the email, whole.",
  }),
];
