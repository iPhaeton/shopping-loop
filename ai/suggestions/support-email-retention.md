# Suggestion — delete support email after 2 years, automatically

**Status:** proposal, not an approved step. Nothing in this repo changes: the owner sets it up in
their own Google account, the way support mail itself was set up
([support-address-and-mail-domains](../kb/entries/support-address-and-mail-domains.md)). Once it
runs, hand the librarian the facts under "After setup" so that entry records it.

**Date:** 2026-10-18, written against commit `f7bc83d`.

## The promise

`site/free/privacy.md` (How long we keep data) and `site/free/pl/privacy.md` say:

> **Support email:** up to 2 years after the last message. We keep it longer only if we need it to
> establish or defend a legal claim.

Account deletion doesn't touch support email. The same section lists it among the records that
"keep their own periods". So the 2 years has to be enforced on its own.

## Where support email is kept

| place | what | how long | action |
|---|---|---|---|
| Cloudflare Email Routing | sender, recipient, time, forwarded or not | 30 days, by itself | none |
| Resend | each reply sent through its SMTP | 30 days, by itself | none |
| the owner's Gmail | every message in, and every reply (the Sent copy, in the same thread) | forever | **this suggestion** |
| the owner's Mac or Dropbox | attachments saved there by hand (the Support page asks for screenshots) | forever | don't save them, or delete them when the issue is closed |

Gmail has no "delete mail older than X" setting for personal accounts. Its filters act only on new
mail, and retention rules exist only in Google Workspace (Vault).

## Proposal: a daily Google Apps Script

Apps Script runs inside the owner's Google account, so there is no server, no cost and no
credentials in the repo.

```js
// Puts ShoppingLoop support conversations in the Trash 700 days after their LAST message.
// Gmail empties the Trash after 30 days, so nothing outlives the 2 years (730 days) the privacy
// policy promises. A conversation labelled HOLD is kept (legal claim); remove the label to release it.
const SUPPORT = 'support@shopping-loop.com';
const HOLD = 'ShoppingLoop-hold';
const TRASH_AFTER_DAYS = 700;
const DRY_RUN = false; // true: only list what would go, trash nothing

function purgeOldSupportMail() {
  if (!GmailApp.getUserLabelByName(HOLD)) {
    throw new Error(`Create the Gmail label "${HOLD}" first`);
  }
  const cutoff = new Date(Date.now() - TRASH_AFTER_DAYS * 24 * 60 * 60 * 1000);
  const old = [];
  for (let start = 0; ; start += 100) {
    const page = GmailApp.search(`{to:${SUPPORT} from:${SUPPORT}}`, start, 100);
    if (page.length === 0) break;
    old.push(...page.filter(t =>
      t.getLastMessageDate() < cutoff && !t.getLabels().some(l => l.getName() === HOLD)));
  }
  if (DRY_RUN) {
    old.forEach(t => console.log(`${t.getLastMessageDate().toISOString()}  ${t.getFirstMessageSubject()}`));
  } else {
    for (let i = 0; i < old.length; i += 100) GmailApp.moveThreadsToTrash(old.slice(i, i + 100));
  }
  console.log(`${DRY_RUN ? 'Would move' : 'Moved'} ${old.length} conversations to the Trash`);
}
```

Why it's written this way:

- **The clock starts at the last message, not the first.** `getLastMessageDate()` decides. A
  conversation that began long ago but got a reply last week stays.
- **There's no age filter in the Gmail search.** Gmail's `older_than:` matches a thread when *any*
  message in it is old, and how many days its `m` (month) unit means isn't documented. If it were
  stricter than the cutoff, deletion would slip past 730 days. Searching every support
  conversation is cheap, because everything older than 2 years is already gone.
- **It matches `to:` or `from:` support@, not the "ShoppingLoop support" label.** The Gmail filter
  labels only incoming mail, so a conversation the owner starts from support@ (for example, asking
  an account's address to confirm a deletion request) would never be labelled.
- **It uses the Trash, not permanent deletion.** The Trash gives 30 days to undo a mistake, and the
  700 days already allow for it.
- **The hold check runs in code, not in the search.** Gmail labels sit on individual messages. A
  reply that arrives after a thread was labelled doesn't carry the label, and `-label:` in the
  search would let that reply pull the whole thread in. `GmailThread.getLabels()` returns the
  thread's labels.
- **It refuses to run without the hold label.** If the label were missing, nothing could be on
  hold, so a run would trash conversations the owner meant to keep.
- **Real runs log only a count.** Subjects can contain personal data, and execution logs are
  stored by Google. Only a dry run lists them.

## Setup (the owner, about 10 minutes)

1. In Gmail, create the label **ShoppingLoop-hold**.
2. At script.google.com, signed in to the Gmail that receives support mail: **New project**, name
   it "ShoppingLoop support cleanup", paste the script, and save.
3. **Dry run.** Set `DRY_RUN = true` and `TRASH_AFTER_DAYS = 0`, then click **Run**. Approve the
   permission prompt: "Google hasn't verified this app" appears for any personal script, so click
   **Advanced → Go to … → Allow**. Under **Executions**, check that the list holds every support
   conversation, in both directions, and none of the held ones (label one test conversation first
   to see it skipped).
4. Set them back to `DRY_RUN = false` and `TRASH_AFTER_DAYS = 700`, then save. **Don't run it while
   the value is still 0**: that would trash every support conversation.
5. **Triggers** (the clock icon) → **Add Trigger**: `purgeOldSupportMail`, Time-driven, Day timer,
   any hour. Set **Failure notification** to "Notify me immediately", so a broken script can't
   silently stop deleting.

The earliest support mail is from October 2026, so the first real deletion comes around
September 2028. Until then each run logs "Moved 0".

## Day-to-day

- **Hold for a legal claim:** put the ShoppingLoop-hold label on the conversation. Remove it when
  the matter ends, and the next run trashes it if it's past 700 days.
- **Someone asks for their support email to be erased** (separately from their account): search
  `from:<their address> OR to:<their address>`, delete the conversations, then empty the Trash.
  The same identity rule applies as for every other rights request: act only on what's confirmed
  from that address. Keep it if it's under a hold.
- **Spam:** Gmail deletes spam after 30 days by itself, and the support filter never sends support
  mail there.

## Alternatives considered

- **Delete by hand from a calendar reminder.** It works, but it depends on remembering. Searching
  `older_than:2y` also catches threads by their oldest message, which would delete live
  conversations.
- **Google Workspace retention rules.** These need a paid Workspace account (about €7 a month)
  and moving support mail to a new mailbox, which is too much for a free hobby app.
- **Permanent deletion through the Gmail API** (`Gmail.Users.Threads.remove`). It would allow
  waiting the full 730 days, but it removes the undo window, and a bug would be unrecoverable.

## After setup

Facts for the librarian, for
[support-address-and-mail-domains](../kb/entries/support-address-and-mail-domains.md):

- A Google Apps Script named "ShoppingLoop support cleanup" in the owner's Google account runs
  every day. It trashes support conversations whose last message is more than 700 days old, so
  they're gone for good by 730 days, the privacy pages' 2 years.
- The Gmail label `ShoppingLoop-hold` exempts a conversation, and the script won't run if the
  label is missing.
- Changing the privacy pages' support-email period means changing `TRASH_AFTER_DAYS`.
