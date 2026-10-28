# Step 2 — Mockups for the chat

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first.

**This step does not depend on step 1** and may land first. It changes no app code. Step 5 builds to
its images, and takes every visible string and a11y label from its log.

## Why

[phone-is-the-product](../../kb/entries/phone-is-the-product.md): the mockups in `ai/ux/primary/` are
the design, rendered by [ai/ux/source/](../../ux/source/README.md) and never hand-edited. This task
adds a screen, a consent sheet, an Account card and an entry point on every signed-in screen
(request 5 in step 1).

## What the chat shows (from steps 1 and 3)

- **The user's messages, and the assistant's replies** as plain text. A reply may hold several `• `
  lines, and arrives a few words at a time.
- **A working line** while a tool runs (the `status` event), and a **Stop** control while a turn
  runs.
- **No cards yet.** Confirmation cards (step 6) and the protection's result and choose cards (step
  7) each get their own mockups in their step. Draw the conversation as a list of entries, so a card
  can join it later without a new layout.
- **Device-action notes**, one quiet line each:
  - "Theme set to Night";
  - "Groceries sorted A–Z";
  - "Opened Groceries";
  - "Opened Privacy".
- **States:**
  - a new chat, with a short intro: it is an AI, it can make mistakes, and what it can do, shown as
    three or four example requests;
  - offline;
  - out of today's allowance, with the local time it resets;
  - the assistant unavailable;
  - "the assistant was updated" and "this chat is long", each offering **New chat**;
  - a refusal;
  - an interrupted turn (stopped, or the connection dropped): "changes made so far are kept";
  - unsaved changes on this phone the assistant can't see yet.
- **The consent sheet** (D9), before the first message. It says:
  - what is sent: the user's messages, and whatever the assistant reads to answer them: list and
    item names, and the names of people on shared lists and in invitations, including what other
    members typed;
  - to whom: Anthropic, in the USA;
  - that it is an AI and can be wrong;
  - that a daily allowance applies;
  - where to turn it off (Account);
  - a link to the Privacy page.
  It has two buttons: **Turn on** and **Not now**. Step 8 writes the matching privacy text, so keep
  the sheet's claims to what is above. Step 7 revisits the wording, because the protection changes
  what is sent.
- **The Account card:** the assistant on or off. Turning it off withdraws consent and clears the
  conversation.

## Harness work

[mock.js](../../ux/source/mock.js) has seven screens. Add a `chat` screen and a consent scene, and
update the harness README's component list and scene keys as you go.

- **The chat glyph.** Add it to `ICON` in the existing style: 24 viewBox, stroke 2, round caps and
  joins. A speech bubble is the default; show the owner one alternative. Step 5 copies the exact
  path into [icons.tsx](../../../src/components/icons.tsx).
- **The Chat screen frame.**
  - Account's frame (`Framed`): `ScreenHeader` with Back, and **New chat** opposite it.
  - The conversation on the land.
  - The composer pinned to the bottom, above the home indicator. It is a `TextField` that grows to
    about five lines, and a round send button that becomes Stop while a turn runs.
  - Draw the keyboard-up state too: the composer sits on the keyboard.
- **The AI label.** The header title, or a line under it, makes plain that this is an AI. "Assistant"
  alone is not enough.
- **Use components that exist:** `Card`, `PillButton` (outline, filled, `tone: 'danger'`, `variant:
  'danger'`, `ellipsis`), `IconButton`, `EmptyState`, `ErrorBanner`, `TextField`, `Avatar`, and
  `Spinner`. A message bubble is new; derive its radius, padding and colours from `theme.ts` tokens
  ([theme-tokens-only](../../kb/entries/theme-tokens-only.md)).
- **Entry points on every signed-in screen** (request 5): **one floating round chat button**, in the
  same place on Lists, List detail, Sharing, Account, Notifications and Blocked people (the owner's
  pick, 2026-10-28). It sits behind a scene key that is off by default, so existing scenes render
  unchanged. Sign in, Set name and Chat itself get none: the chat needs a signed-in account with a
  name. A chat opened from List detail or Sharing starts with that list open in its context (step
  1's `openList`).
  - **Why not a header button:** Lists' title would keep ~20 pt at 390 wide and ~5 pt on the SE
    beside a fourth round button (task 28 measured 67.6 and 52.6 pt with three), and its 10–11-letter
    translations (`Mes listes`, `Moje listy`, `Omat listat`) would collide. List detail's Rename and
    Share were already trimmed to fit in task 29; another 48 pt pushes Share off screen in pl, ru,
    es and others.

## The images

Each in day (`-quiet-horizon.png`) and night (`-quiet-horizon-moonlit.png`), 390×844.

| file stem | state |
|---|---|
| `lists-screen-chat` | Lists at rest with the chat button |
| `list-detail-screen-chat` | List detail at rest with the chat button, the owner's Rename present |
| `sharing-screen-chat` | Sharing at rest with the chat button |
| `notifications-screen-chat` | Notifications at rest with the chat button |
| `blocked-people-screen-chat` | Blocked people at rest with the chat button |
| `chat-screen-new` | a new chat: the intro and examples, composer empty |
| `chat-screen` | a conversation, about a screen and a half, scrolled to its end. It holds a short exchange; a reply with five `• ` lines; a theme note and an "Opened Groceries" note; a long list name in a reply |
| `chat-screen-working` | a turn running: the working line, the reply's first words, Stop in the composer |
| `chat-screen-keyboard` | the composer on the keyboard, with three lines typed |
| `chat-screen-offline` | the offline state after a failed send, the text kept in the composer |
| `chat-screen-over-quota` | out of today's allowance |
| `chat-screen-outdated` | the "assistant was updated" state with New chat. The "this chat is long" state, if it looks different |
| `chat-consent` | the consent sheet |
| `account-screen-assistant` | resting Account with the assistant card, on, and the chat button |

**Do not redraw or overwrite** any existing mockup. That includes every `lists-screen-*`,
`list-detail-screen-*`, `sharing-screen-*`, `account-screen-*`, `notifications-screen-*` and
`blocked-people-screen-*` image the new headers would make out of date. Whether the new images
supersede them, and whether to re-render those families, is the owner's call. Ask.

## What the images must settle

Record each answer in the log, with the owner's sign-off.

- **Where the floating button sits.** At 390×844, at 402×874 (iPhone 18 Pro), and at 375×667 (SE),
  on each of the six screens: its rect, which controls it covers at rest, the clearance a scroll's
  end needs so its last row comes out from under it, and the contrast of its fill against whatever
  lies under it.
- **What survives leaving the screen.** Nothing new to draw: D7 keeps the conversation while the app
  runs. Say whether returning scrolls to the end.
- **Every visible string and every a11y label, listed in the log.** For each button, add a "Fits
  about N characters" note in the style of the existing Lingui comments
  ([lingui-message-conventions](../../kb/entries/lingui-message-conventions.md)). Give the rules for
  names: a person's or a list's name as typed, never inflected.
- **The consent sheet's exact English wording.** Step 6 matches the privacy page to it.

## Verification

- `ai/ux/source/render.sh` prints empty `"clipped":[…]` for every new scene. Any `"ellipsized"` entry
  is deliberate, and named in the log.
- Existing scenes render byte-identical to their committed PNGs. Check three: `lists-screen-search`,
  `account-screen-links`, `notifications-screen`.
- **The owner signs off.** Show the images in pairs, day and night. Record what they chose: the glyph,
  and the floating button's look and place.

## After this step

- Write `implementation-log-step-2.md`, with the strings table and the sign-off.
- Hand to `kb-writer` anything the harness taught that the README doesn't hold. The README is the
  harness's own documentation; update it as part of the work.
