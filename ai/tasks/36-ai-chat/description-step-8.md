# Step 8 — The public pages and the App Store privacy label

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. **This step needs step 7c**: the pages describe the finished design, and match its consent
sheet (as step 7c reworded it) word for word where they overlap. It changes no app code.

The pages are the owner's legal text. Draft them; the owner reviews and decides what is published,
and when. **Every fact about Anthropic comes from Anthropic's current published terms, read on the
day and linked in the log. Never from memory and never from the suggestion,** which says only "look
up the current terms".

## Look up first, and record each with its URL and date

1. **Anthropic's role** for API data under its commercial terms: a processor (service provider) or
   an independent controller. Whether a data processing agreement applies to this account, and how
   it is accepted.
2. **The transfer safeguard:** is Anthropic certified under the EU–US Data Privacy Framework (check
   the [official list](https://www.dataprivacyframework.gov/list)), or are Standard Contractual
   Clauses in its DPA?
3. **Retention of API inputs and outputs:** how long, and the exceptions (safety review, for
   example).
4. **Training:** whether API data is used to train models by default.
5. **Minors:** Anthropic's conditions for products minors can use, against the app's own line ("not
   meant for children under 16") and its App Store age rating. **If they conflict, stop and ask the
   owner** before writing anything.
6. **Where inference runs** for `claude-haiku-5-5`, the chat's only model (request 8), on
   Anthropic's API (`inference_geo` offers only `us` or `global`, per the suggestion; confirm it).

## The changes

Both languages, `site/free/privacy.md` and `site/free/pl/privacy.md`, in the pages' existing voice.
Follow [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md): a
`Legal basis:` line needs a blank line above it, and the `[[TODO` dates are the owner's.

- **What we collect and why:** a new entry for the assistant.
  - **What is sent, after step 7** (the model that talks to you sees handles in place of names;
    a second model, with no tools, reads names only when it must; step 7b):
    - **always:** your messages;
    - **only when the assistant must read them to answer you:** the names of the lists, items and
      people it reads, and email addresses, yours and other people's.
  - **Other people's data:** what the assistant reads can include items **other members typed** on a
    shared list, and **other people's names and email addresses**. It is sent because you asked.
  - **What we keep:** we keep no conversation. It lives on your phone, in memory, until you close the
    app, sign out or start a new chat.
  - **The usage counter:** a daily count per account of messages, model calls, tokens and cost. It
    enforces the daily allowance.
  - **Legal basis:**
    - for your own data, your consent, which you give in the app and can withdraw on the Account
      screen (Art. 6(1)(a));
    - for other people's data sent because you asked (their items, names and email addresses), the
      legitimate interest of providing the feature you used (Art. 6(1)(f)).
    The owner confirms both.
  - **The usage counter's legal basis:** legitimate interest in keeping the service's costs bounded.
- **Who can see your data:** Anthropic, with its role as found (item 1).
  - **Not Mistral or Scaleway.** Step 4's open-weight hosts see only fixture data, in local evals run
    by the owner. They become recipients only if a later decision moves real users to one, and then
    they go on these pages first.
- **Transfers outside the EEA:** Anthropic, a US company, with the safeguard found (item 2).
  Inference runs outside the EU (item 6).
- **How long we keep data:**
  - the usage counter, 90 days (step 1's `purge_ai_usage`), and deleted with the account;
  - Anthropic's retention as found (item 3);
  - the conversation: not kept by us.
- **Data stored on your device:** the conversation, in memory only, never written to storage.
- **Your rights:** withdrawing consent stops new messages being sent. It can't recall what was already
  sent; say what Anthropic's retention means for that.
- **AI:** that the assistant is an AI, that its answers and actions can be wrong, that it acts only as
  you could yourself, and that what it changes is confirmed by you where the app asks.
- **Children:** as item 5 settles it.

`site/free/support.md` (English only, on purpose): FAQ entries, as `###` headings.

- What is the assistant, and what can it do?
- What does it send, and to whom? (Link the privacy section.)
- How do I turn it off?
- Why did it stop answering today? (The daily allowance, and its reset in UTC.)
- It did something I didn't want. How do I undo it? (The bin and restore; asking it to undo; changes
  to other people are confirmed first.)

`site/free/terms.md` and `site/free/pl/terms.md`: a short clause. The assistant is provided as is;
its answers can be wrong; it acts with your permissions; you're responsible for what you confirm.
**Flag the clause for the owner's review** in the log: it's legal text, not a description.

Then `npm run site:build`. Check that `site/dist` has every changed page in both languages, and that
no `Legal basis:` line joined the paragraph above it.

## The App Store privacy label

No change is made in App Store Connect now: the label describes the App Store build, and the chat
isn't in production (D8). Write a checklist in the log for the production task.

- **The data types the chat adds or changes**, each with linked to the user (yes or no), used for
  tracking (no), and purpose (app functionality). Map each to Apple's own type names:
  - the user's messages: user content;
  - list and item names: user content;
  - other people's names: names, or contacts. Apple's guidance decides which;
  - email addresses, the user's and other people's: email address, or contacts, the same way;
  - the usage counter: product interaction.
- **The third party:** Anthropic.
- **Guideline 5.1.2(i)'s disclosure and consent:** where the app shows them (step 5's consent sheet
  and Account card).
- **The age-rating questionnaire:** whether an AI assistant changes any answer.

## Verification

- Every claim about Anthropic carries its URL and date in the log.
- Every claim about the app matches the code: the 90 days, nothing stored server-side, memory-only on
  the device, the consent key, the allowance in UTC.
- The consent sheet's English and the privacy page agree. If they can't, the log says which should
  change; changing the app's string is step 7c's or step 9's, never this step's.
- `npm run site:build` succeeds.
- `npm run kb:audit` passes, or each failure is explained.

## After this step

- Write `implementation-log-step-8.md`, with the look-ups, the owner's review points, and the label
  checklist.
- **Hand to `kb-writer`:** the Anthropic facts found (role, safeguard, retention, training, minors)
  with their dates, so the production task doesn't look them up blind. Check
  [support-address-and-mail-domains](../../kb/entries/support-address-and-mail-domains.md) and
  [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md) still
  hold.
