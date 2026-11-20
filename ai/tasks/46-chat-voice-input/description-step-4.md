# Task 46, step 4 — What the public pages say about voice

The requests and decisions are in [description-step-1.md](description-step-1.md). **This step needs step 2 and task 36
step 8**, which puts the assistant on the pages. Until then the pages say nothing about the chat, so they say nothing
about its voice either. It may run inside task 36 step 8, if the owner prefers. Publishing is the owner's call.

## What

In [site/free/privacy.md](../../../site/free/privacy.md) and [site/free/pl/privacy.md](../../../site/free/pl/privacy.md),
in the assistant's section:

- **The microphone** is on only while the user has tapped it in the assistant.
- **The phone or browser does the recognition, not ShoppingLoop:**
  - Apple's speech recognition on an iPhone, which may send the recording to Apple;
  - Google's on Android;
  - the browser's on the web (Chrome's goes to Google, Safari's to Apple).
- **ShoppingLoop keeps no recording.** It receives only the text, which the user sends like a typed message and which
  is then handled as the assistant's messages are.
- **The processor list.** In "Who can see your data", Apple's and Google's entries gain speech recognition, if the user
  speaks to the assistant.

Follow [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md). Add a check to task 36
step 8's App Store privacy-label checklist: does voice change any answer? The app itself neither stores nor sends audio.
Support stays English-only; an FAQ entry ("Why is there no microphone in my language?") is optional, and the owner's
call.

## Done when

`npm run site:build` succeeds, both pages say the above, and `implementation-log-step-4.md` records the wording and the
privacy-label answer.
