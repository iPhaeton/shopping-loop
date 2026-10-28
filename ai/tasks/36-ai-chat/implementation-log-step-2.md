# Step 2 — implementation log: mockups for the chat

Done 2026-10-28. Harness work in `ai/ux/source/`, 14 new stems (28 PNGs) in `ai/ux/primary/`. No app code, no
migration. Signed off by the owner the same day (**Owner's decisions and sign-off**, at the end). Step 5 builds to the
images and takes every string below.

## Owner's decisions and sign-off (2026-10-28)

| question | answer |
|---|---|
| Entry point on every signed-in screen (request 5) | **One floating chat button, the same on all six screens**, not a header button. Shown first: Lists' title keeps 19.6 / 31.6 / 4.6 pt (390 / 402 / 375) beside a fourth round button (task 28's 67.6 / 79.6 / 52.6 less 48), so `Mes listes`, `Moje listy`, `Omat listat`… collide; List detail's Rename + Share already sit at task 29's joint 19-character limit, so another 48 pt pushes Share off screen in pl ru es hu and others |
| Glyph | **Speech bubble** (`chat`). The sparkle alternative stays in `ICON` as `sparkle`, unused by any mockup |
| SE, keyboard up: 33 pt of conversation showed | **The header collapses while the keyboard is up**: one row (Back, a small `AI assistant`, New chat) over the hill's edge. Now 147 pt on the SE, 297 at 390 |
| The six families' existing mockups lack the button | **The new images supersede them for the button.** Nothing redrawn; the old images stay valid for everything else on those screens |
| The chat images and the design calls (below) | **Signed off.** Steps 5 onward build to them |

The descriptions were brought in line: `description-step-2.md` (Entry points, measurements), `description-step-5.md`
(the button, its clearance, the keyboard collapse), `description-step-1.md` (request 5's outcome).

**Changed after sign-off, without asking:** the four example requests named a list and a person (`Add milk and eggs
to Groceries`, `Share Weekend BBQ with Sam`…). They are fixed copy every user sees, and most users have no list called
Groceries, so they are generic now (Strings, below), and tapping one fills the composer instead of sending.
`chat-screen-new` and `chat-consent` were re-rendered; nothing else changed.

## What changed

| file | change |
|---|---|
| `ai/ux/source/mock.js` | `ICON.chat`, `.sparkle`, `.stop` (`icon` fills `CURRENT` with the glyph's colour); `IconButton` gets class `ib`; `ChatButton` (scene key `chat`) appended on Lists, List detail, Sharing and `Framed` (Account, Notifications, Blocked people); `Switch` (Toggle's switch alone; Toggle uses it); `Keyboard`; `shadeHomeIndicator` returns when there is no indicator; Account's `assistant` card; `ChatEntry`, `Composer`, `ConsentSheet`, `HillEdge`, `ChatScreen` (`screen: 'chat'`); 15 scenes, added with `Object.assign(SCENES, …)` after `SCENES`; boot: Chat's `end`, `fabOf`, Chat's measure |
| `ai/ux/source/render.sh` | `INSET_BOTTOM` env (default 34), passed as `insetBottom`: the SE needs 0 |
| `ai/ux/source/README.md` | task 36's components, eight screens, the `chat` and Chat scene keys, the new measures, the keyboard's trace |
| `ai/tasks/36-ai-chat/screenshots/step-2/` | review sheets shown to the owner (day over night) and the glyph comparison. Not design |

## Glyphs (step 5 copies these into `icons.tsx`)

24 viewBox, stroke 2, round caps and joins, as `BellIcon`/`PersonIcon`:

```
chat (ChatIcon, picked):  <path d="M6.5 4.5h11a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H11l-4.5 3.5v-3.5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z"/>
stop (StopIcon):          <rect x="7.5" y="7.5" width="9" height="9" rx="2" fill={color} strokeLinejoin="round"/>
send:                     the existing ArrowUpIcon
sparkle (not picked):     <path d="M11 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5z"/>
                          <path d="M18 15.5c.2 1.2.8 1.8 2 2-1.2.2-1.8.8-2 2-.2-1.2-.8-1.8-2-2 1.2-.2 1.8-.8 2-2z"/>
```

## Images

All 1170×2532 (390×844 pt @3x). `"clipped":[]` and `"ellipsized":[]` for every new scene, day and night.

| stem | state |
|---|---|
| `lists-screen-chat` | `lists-screen-search-resting` + the button |
| `list-detail-screen-chat` | `list-detail-screen-search-resting` (owner: Rename present) + the button |
| `sharing-screen-chat` | `sharing-screen-invited` + the button |
| `notifications-screen-chat` | `notifications-screen` + the button |
| `blocked-people-screen-chat` | `blocked-people-screen` + the button |
| `account-screen-assistant` | resting Account (`AUTO`, Blocked people card, delete card, site links) with the assistant card, on, + the button; at its top |
| `chat-screen-new` | the intro card with four example requests; composer empty, send disabled |
| `chat-screen` | 688 pt of conversation in a 502 pt region, scrolled to its end: a five-`• ` reply, a two-line user message, `Theme set to Night` before the reply that follows it, `LONG_LIST` wrapping in a reply, ending on `Opened Groceries` |
| `chat-screen-working` | a user message, the reply's first words, `Making changes…` with the spinner, Stop |
| `chat-screen-keyboard` | collapsed header, the reply, three lines typed, the keyboard |
| `chat-screen-offline` | the error banner after the reply; the unsent text back in the composer |
| `chat-screen-over-quota` | the allowance notice (`1:00 AM`, midnight UTC in CET); the refused text back in the composer |
| `chat-screen-outdated` | the old entries dimmed (0.45), the notice with a filled `New chat`; the refused text back in the composer. `conversation_full` looks the same, with its own sentence: no image |
| `chat-consent` | the new chat veiled in `skyTop` (0.72), the consent sheet over it |

Scene not copied: `check-chat-glyph-alt` (Lists with the sparkle). Every committed scene (26, 52 PNGs) re-renders
byte-identical (`cmp`) before and after the edits.

## The design, for step 5

**Chat screen** (measured at 390×844 unless said):
- **Pinned header, Sharing's, not Account's frame** (`Framed`): `Framed` scrolls Back and New chat away, and a chat
  sits at its end. Back at inset + 13; `New chat`, an `sm` outline pill, opposite it (x 263–370); the title `AI
  assistant`, serif 40/52, 10 under the row (glyphs x 20–239); `Hillside` on band 0. The conversation region starts at
  240 (255 on the 18 Pro, 213 on the SE).
- **Collapsed while the keyboard is up:** the row alone, `AI assistant` in 17 `sansMedium` centred between Back and New
  chat (12 from each), 10 below it the hill's edge without the sun (`HillEdge`, Hillside's 20 pt edge). Region from 126
  (141, 99).
- **The conversation** on band 0's land, x 20–370, entries 12 apart, padded 12 top and bottom:

  | entry | look |
  |---|---|
  | user | right-aligned bubble, `primary`, 17/23 `onPrimary`, radius 20 (`radius.lg`), padded 14/10, at least 56 from the left |
  | assistant | `Card`, the column's width, 17/23 `text`, padded 16/12; plain text, `• ` lines as written, names wrap |
  | working | the spinner (20, in `landHint`) and a 15/21 `landHint` line, 10 apart, 4 in |
  | note | one centred 15/21 `landHint` line |
  | error | `ErrorBanner`, its screen margins dropped |
  | notice | `Card`, 16/22 `text`, padded 16/14; `action` a filled `md` pill 12 under it |
  | intro | `Card`: 17/23 intro, `Try asking` (14/19 `textSecondary`) 14 under it, then the examples as outline `sm` pills, 8 apart |
  | dimmed | any entry at opacity 0.45 (outdated, full) |

  `landHint` is band 0's AA ink (SharingScreen's rule: `textSecondary` where it passes on band 0, else the band's ink).
- **Composer:** the Add bar's surface (`surface`, `surfaceOutline` ring, `barShadow`), radius 26, at least 52; 17/23
  text from 16 in, growing to five lines, placeholder in `textMuted`; a 44 round button 3 in at the bottom right:
  `arrowUp` 20 on `primary`, `primaryDisabled` while the text is blank; `stop` on `primary` while a turn runs. It sits 8
  above the safe area's bottom (750–802), or 8 above the keyboard. Three lines: 98 tall.
- **Consent sheet:** the screen veiled in `skyTop` at 0.72; a `Card` x 20–370, 8 above the safe area (top at 223; 80 on
  the SE), padded 24; the title serif 30/38 (two lines); the four lines 15.5/22 `text`, 10 apart (2, 6, 2, 1 lines at
  375); `Privacy Policy` in Account's link style 12 under them; `Turn on` (filled `lg`) 20 under, `Not now` (outline
  `lg`) 12 under that.
- **Keyboard** (`Keyboard`, for the image only): iOS's letter keyboard traced off task 20 step 1's 17e email-field
  shots, 307 tall. An email field has no QuickType row; the chat field's keyboard likely has one, so the composer would
  sit about a row higher. Unverified: the simulator was not booted.

**Account's assistant card**, after Appearance: `AI assistant` (the label style) over `On`/`Off` (the value style),
`ShowDeletedToggle`'s switch opposite, then the 15/21 `textSecondary` sentence, 8 under (3 lines at every width).
Padded 14/16.

**The floating button:** 52 round, `primary`, the bubble 24 in `onPrimary`, a 2 pt `surface` ring, the Add bar's shadow;
20 from the right edge, 16 above the safe area's bottom. Over the content, under the status bar and home indicator. Not
on Chat, Sign in or Set name. Hidden while the keyboard is up (step 5).

## What the images settle

### The floating button

Rect (left, top, right, bottom), and what it covers at rest:

| screen | 390×844 (17e) | 402×874 (18 Pro) | 375×667 (SE, no bottom inset) |
|---|---|---|---|
| rect | 318, 742, 370, 794 | 330, 772, 382, 824 | 303, 599, 355, 651 |
| Lists | `Birthday party` row's text | the same | `Weekend BBQ` row's text |
| List detail | nothing (below the last row) | nothing | two rows' trash buttons |
| Sharing | both invited cards' withdraw buttons | Jordan's withdraw | the hint's end, `Invited` |
| Notifications | a sentence's end | a sentence and its meta line | a sentence and `1 d ago` |
| Blocked people | nothing | nothing | nothing |
| Account | `Sign out` | `Sign out`, `Sign out of all devices` | `Blocked people` |

- **Clearance at a scroll's end:** the button's top is 68 above the safe area's bottom. A screen whose last row holds a
  control (Lists, List detail, Sharing) needs its content to end at least **76 pt above the safe area's bottom** (68 +
  8). Account, Notifications and Blocked people end in `HorizonFooter`, a decoration, which the button may cover: no
  change there.
- **Contrast** (the app's `contrastRatio`, `src/state/bands.ts`). By day `primary` **is** `bands[5]` (`#2e3460`):
  without the ring the disc measured 1.00 / 1.52 / 1.89 against bands 5 / 4 / 3 and vanished over List detail's last
  rows. With the `surface` ring the better of disc and ring is at least **4.74** (night, band 0) against the skies,
  `surface` and bands 0–7 in both themes; disc against ring 10.97 by day, 10.56 by night; the glyph on the disc 10.86 by
  day, 12.60 by night.

### Header capacity

`AI assistant` at serif 40 is 219 pt; the title has 350 at 390 and 335 at 375. While typing it shares the row with
Back and New chat: at 375, 78 pt spare between them. New chat is 73 pt of label. Fit notes in the strings table.

### Leaving and returning

D7 keeps the conversation while the app runs. **Returning to Chat shows it scrolled to its end**, and the composer's
unsent text is still there. Nothing new to draw.

### Refused before the server read it

Offline, `over_quota`, `conversation_outdated`, `conversation_full`, `model_unavailable`, `invalid_request` and
`chat_not_configured` arrive before any turn starts. **The text goes back into the composer** and the reason is an
entry; the user's message is not drawn as sent. Refusals inside a turn (`refused`, `turn_limit`, interrupted) keep the
message as sent.

## Strings

Step 5 writes every one as a Lingui message with the comment's gist below; step 9 translates. **Names** (`{list}`,
`{person}`) are as the person typed them, never inflected: each sentence puts them where no case ending is needed.
Model replies are not catalog messages (D11).

| where | visible | a11y | fit note / comment |
|---|---|---|---|
| floating button, every signed-in screen | glyph only | label `AI assistant`, role button | the same message as the title |
| Chat title; collapsed row; Account card label | `AI assistant` | header role (title) | "Fits about 16 characters (14 in Cyrillic): set large as the title, and small between Back and New chat while typing. It must say plainly this is an AI, never a person's name." |
| header button; outdated/full notice button | `New chat` | label `New chat` | "Fits about 12 characters (10 in Cyrillic): beside Back and the small title while typing." |
| Back | glyph | the existing `Back` | existing |
| composer | placeholder `Ask about your lists` | label `Message the assistant` | placeholder "Fits about 30 characters on one line." |
| send / stop | glyph | `Send` / `Stop` | VoiceOver only |
| intro | `I'm an AI assistant for your lists. I can add, tick off and remove items, make and share lists, and change settings, all from a message. I can get things wrong, so check what I've done.` | — | "Says it is an AI and can be wrong; never give it a name." |
| intro heading | `Try asking` | — | |
| examples (tap fills the composer) | `Add milk and eggs to my list` · `What's still left to buy?` · `Share a list with a friend` · `Switch to the night theme` | the text, role button | "Fits about 30 characters (26 in Cyrillic): one pill wide. A request a person would type; it names no list and no person." |
| working, a tool that only reads | `Looking things up…` | announced once | |
| working, any other tool | `Making changes…` | announced once | |
| note, `set_theme` | `Theme set to {theme}` | | `{theme}` is Appearance's own `Day`/`Night`/`Auto` |
| note, `set_sort` | `{list} sorted {order}` · `Lists sorted {order}` | | `{order}` is the lit sort button's face (`A–Z`, `Z–A`, `To Do First`, `To Do Last`), or `by date` when only date is lit |
| note, `open_screen` | `Opened {list}` · `Opened deleted items in {list}` · `Opened deleted lists` · `Opened Sharing for {list}` · `Opened {screen}` | | `{screen}` is the screen's own title (`My Lists`, `Account`, `Notifications`, `Blocked people`) |
| note, `open_site_page` | `Opened {page}` | | `{page}` is Account's link label (`Privacy Policy`, `Terms of Use`, `Support`) |
| note, unsaved changes | `Some changes on this phone aren't saved yet. The assistant can't see them.` | | step 5's wording |
| note, interrupted | `Stopped. Changes made so far are kept.` · `The connection dropped. Changes made so far are kept.` | | |
| error, offline | `You're offline. Your message wasn't sent.` | | |
| error, `model_unavailable` | `The assistant isn't available right now. Try again in a minute.` | | step 1's `FAILURES` |
| error, `invalid_request` | `The assistant couldn't read that request. Update the app and try again.` | | step 1 |
| error, `chat_not_configured` | `The assistant isn't set up on the server.` | | step 1 |
| notice, `over_quota` | `You've used today's assistant allowance. It resets at {time}.` | | `{time}` is midnight UTC in the device's time zone and clock format |
| notice, `conversation_outdated` | `The assistant has been updated. Start a new chat.` + `New chat` | | step 1 |
| notice, `conversation_full` | `This chat is long. Start a new one.` + `New chat` | | step 1 |
| notice, `refused` | `The assistant can't help with that.` | | step 1 |
| notice, `turn_limit` | `That took too many steps. Try asking in smaller parts.` | | step 1 |
| consent sheet | below | `Turn on`, `Not now`, `Privacy Policy` (role link) | buttons "Fits about 26 characters (22 in Cyrillic): full width." |
| Account card | `AI assistant` · `On`/`Off` · `Your messages, and what the assistant reads to answer them, go to Anthropic. Turning it off clears the chat.` | switch: label `AI assistant`, role switch, checked | |

**Account's switch:** off withdraws consent and clears the conversation, with no confirm (step 5). On opens the consent
sheet over Account; `Not now` leaves it off.

### The consent sheet, exact English (step 8 matches the privacy page to it)

- Title: **Turn on the AI assistant?**
- The assistant is an AI. It can make mistakes, so check what it does.
- To answer you, it sends your messages to Anthropic, in the USA, with what it reads to answer them: list and item
  names, and the names of people on your shared lists and in invitations, including what other members typed.
- There's a daily limit on how much you can use it.
- You can turn it off any time in Account.
- Link: **Privacy Policy** (the site's privacy page, as Account's link opens it)
- Buttons: **Turn on**, **Not now**

Every claim is one of step 2's six; nothing else. Step 7 revisits the second line.

## Problems hit

- **The button vanished by day over the deep bands.** `day.primary` is `bands[5]`, so the disc had 1.00:1 over List
  detail's last rows. Fixed with the 2 pt `surface` ring (as the unread dots are cut out); see Contrast.
- **The measure's coverage list missed every pill**: its filter dropped anything with a `.pill` ancestor, which
  includes a pill itself. Fixed before the numbers above were taken; the first run had reported Account as clear.
- **The SE with the keyboard:** the pinned header (213 pt there) left 33 pt of conversation. The owner chose the
  collapse.
- A flex row's child does not wrap by itself here: `.v` sets `flex-shrink: 0`, so the user bubble takes
  `flex: '0 1 auto'`.

## Verification

- Before any edit, all 26 committed scenes rendered byte-identical to `ai/ux/primary/` (52 PNGs, `cmp`). After the
  last edit: again 52 of 52.
- `render.sh` over the 15 new scenes: `"clipped":[]`, `"ellipsized":[]` for each. The copied PNGs match the final
  render byte for byte.
- `measure=1` at 390×844 (inset 47/34), 402×874 (62/34) and 375×667 (20/0): every number above.
- Contrast from `src/theme.ts` through the app's `contrastRatio`.
- `npm run typecheck`: clean. Nothing under `src/` or `supabase/` changed.
- `npm run kb:audit`: 89 entries, 82 mechanically checked, 0 errors, 6 warnings. One is this step's:
  `phone-is-the-product`'s ground moved (`ai/ux/source/README.md`), handed to `kb-writer` below. The other five name
  step 1's committed files.

## KB

Handed to `kb-writer` in one batch: the new mockups and what the owner superseded (`phone-is-the-product`); Lists' and
List detail's headers having no room for another control in the long languages, which is why the chat's entry floats;
`day.primary` being `bands[5]`. It wrote:

- `phone-is-the-product` (updated): the chat button's supersession record (2026-10-28), the current stems, signed off
  on images only, the keyboard's QuickType row unverified, eight screens; `last_verified` 2026-10-28.
- `header-controls-fill-the-longer-languages` (new constraint, unindexed): no room for another control in Lists' or
  List detail's header in the longer languages; why the chat button floats. Linked from
  `list-headers-are-pinned-and-opaque`.
- `theme-tokens-only` (updated): by day `primary` is `bands[5]`; anything floating over the rows in `primary` needs the
  `surface` ring.
- The harness details stay in `ai/ux/source/README.md` only.

`npm run kb:check` after it: 0 errors, 0 warnings.
