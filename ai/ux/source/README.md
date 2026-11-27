# Mockup harness

Draws the PNGs in `ai/ux/primary/` from the app's own tokens, fonts and component geometry: Lists and List detail since
task 24 step 1, Account and Sign in since task 25 step 1, Apple's sign-in button since task 26 step 1, Sharing,
Notifications and Blocked people since task 28 step 2, the AI chat (Chat, its consent sheet, the floating chat button,
Account's assistant card) since task 36 step 2, the chat's Microphone since task 46 step 1, Sharing's invitations
by email address since task 47 step 2, and item notes on List detail since task 49 step 2. Task 20 step 6's harness for the Sharing mockups was lost, which is why this one
lives in the repo; Sharing was ported back from `SharingScreen.tsx` and calibrated (below). The
`sharing-screen-*` mockups the lost harness drew are not re-rendered from this one. Change a mockup by editing a scene and
re-rendering, never by hand-editing a PNG.

## Render

```sh
ai/ux/source/render.sh <out-dir> <scene>...     # e.g. render.sh /tmp/m lists-screen-search
```

- Each scene comes out in day (`<scene>-quiet-horizon.png`) and night (`<scene>-quiet-horizon-moonlit.png`), 1170×2532
  = 390×844 pt @3x. Copy the ones you mean into `ai/ux/primary/`. Never overwrite a mockup the user has not asked to
  change.
- The script prints, per scene, `"clipped":[…]`: sort-button faces and pill labels that would not fit. It should be empty.
  Then `"ellipsized":[…]`: labels cut to `…` on purpose (`PillButton`'s `ellipsis`, for a label holding a person's
  name, which has no length cap), as `numberOfLines={1}` cuts them on iOS.
  Then `"shrunk":[…]`: `fit` labels (a confirmation card's two buttons, task 36 step 9) too long at their size, each with
  the scale it shrank to, never below `FIT_MIN` (0.8), as `adjustsFontSizeToFit` shrinks them on the phone. The English
  ones never shrink.
- Needs Node ≥ 23.6 (type stripping), `python3`, and Playwright's `chrome-headless-shell`
  (`npx playwright install chromium-headless-shell`, or set `CHROME`). Env: `W H INSET INSET_BOTTOM` (390 844 47 34),
  `PORT` (8765). The SE needs `INSET_BOTTOM=0`.
- It regenerates `tokens.json` (git-ignored) from `src/theme/index.ts` and `src/state/bands/index.ts`, then serves the repo root,
  so `mock.html` can load the fonts from `node_modules/@expo-google-fonts`.

## Files

| file | what |
|---|---|
| `mock.html` | `@font-face` for Nunito Sans 400/500/600 and Source Serif 4 400; `.v` = React Native's View defaults (flex column, `border-box`, no shrink) |
| `mock.js` | the components (`Sky`, `ScreenSky`, `Horizon`, `Hillside`, `HorizonFooter`, `Landscape`, `SkyFill`, `Band`, `ListRow`, `ItemRow`, `AddBar`, `PillButton` (sm/md/lg; outline, filled, danger; tone danger; `ellipsis`; `fit`), `IconButton` (`dot`, `disabled`), `SegmentedPicker` (regular/compact/small; card/surface track), `Card`, `TextField`, `ScreenHeader` (an optional element opposite Back), `ErrorBanner`, toggle, `EmptyState`, search field, sort buttons, coverage line, the Google G, `AppleButton`, `Avatar` (with the unread dot), `AddressStand` (an invited address's stand-in: the envelope on the address's hashed band, task 47), `Spinner` (iOS's medium `ActivityIndicator`), Sharing's role `Badge` and half-width confirm, `Notice` (`ErrorBanner`'s frame without the error colour, task 47), `NotificationCard`, `BlockedCard`, status bar, home indicator; task 36: `ChatButton` (the floating chat button), `Keyboard` (iOS's letter keyboard), `Switch` (Toggle's switch alone), `HillEdge`, `ChatEntry`, `Composer`, `ConsentSheet`; step 7c: `ChooseCard`, `RowsBox`; task 46: `VoiceNote`), eight screens, `Framed` (Account's frame, shared by Notifications and Blocked people), and `SCENES`. Glyphs in `ICON`, `bell`, `person`, `chat`, `sparkle` (the chat's unpicked alternative), `stop`, `arrowRight` (a rename on a card), `mic` and `wave` (the Microphone at rest and listening, task 46) and `envelope` (task 47) among them; a glyph may fill with its own colour through `CURRENT`. `AddBar` draws a `value` on one line, its end showing when it is too long, as a focused field scrolls to the caret, and `cancel` (task 49) its `Cancel` word before the button. Task 49: `ItemRow`'s note (`Note`, with `chevronDown` and `chevronUp`, the unfold control) and the pencil's editor (`ItemEditor`: the rename bar, then the note field) |
| `tokens.mjs` | writes `tokens.json`: both palettes plus `bandList` = `bandAt(palette, 0..63)` and `landHint` (SharingScreen's hint colour on band 0, by the app's `contrastRatio`) |
| `render.sh` | the export above |
| `offsets.py` | calibration: best (dx, dy) per region between a render and a simulator shot |

Page parameters: `scene`, `theme` (`day`/`night`), `w`, `h`, `inset`, `insetBottom`, and `measure=1`, which adds rects
(pt) to `document.title`. Lists and List detail report the field, sort row, toggle and first row; Lists also the title's
glyph extent, the header buttons' extent and the `gap` between them. List detail (task 49) also reports each row's
title and rect (`rows`); each note's row, its lines in full and as shown, whether it has its control, its text's
[left, right] and where its last line ends (`notes`); and the editor, its note field and the keyboard. Account and Sign in report each card, each confirm
sentence with its line count, every pill's label width against its room, Apple's button, the email address and the
hidden-email sentence (each with its line count and widest line against its room), each site link (rect and
left–right) and HorizonFooter's rect, the content height, the scroll, and the safe area's bottom. Notifications,
Blocked people and Sharing report each card, each notification sentence and blocked name with its line count, the confirm, the section headings, every pill's label against its room, the spinner and
the content height; Sharing also each address (`addresses`: lines, widest line against its room), the hints under address
rows, the pinned banner or note, the suggestion card, and each invited card's badge and × as [from the card's right, from
its top] (`controls`); since the address cue, the no-match line (`noMatch`: lines, widest line against its room) and the
empty bar's placeholder (`placeholder`: width against its room). Chat reports the title's glyph extent, `New chat`, the
conversation's region and height, the composer and its line count, the user bubbles, the keyboard, the consent sheet and
its lines, every pill, (step 6) each card, its names against their room and its note's lines, (step 7c) each rows box
(`boxes`: its rect, its rows' height against `BOX_MAX`, whether it scrolls), each text that wraps in full on a card
(`wrapped`: text and lines) and each choose card row's lines (`choices`), and (task 46) the Microphone's rect (`mic`)
and a voice note's lines against its room (`voiceNote`). Any scene with `chat` adds `fab`: the chat button's rect (left,
top, right, bottom) and what it covers (pills, round buttons, text); Account's adds the assistant sentence's lines. Read
the title with `chrome-headless-shell --dump-dom`.

A scene is a plain object, keyed by `screen`:

- `lists`/`detail`: `button` (header button glyph and dot), `slot` (`add` / `sentence` / `search`), `coverage`,
  `toggle`, `rows`, `empty`. Lists' header is three round buttons since task 28 (the mode button, the bell, the person);
  `unread` puts the dot on the bell, and `header: 'pill'` keeps the old Account pill, set only in `calib-lists`.
  List detail's `manageable: false` drops `Rename` (a writer's or a reader's header), and `editable: false` the rows'
  pencil and bin (a reader).
- Task 49, List detail's rows: an item with `note` draws it under today's row, folded at 2 lines; `open` unfolds it.
  The boot shows the chevron only for a note past 2 lines. An item with `editing` (`{ note }`, the row's own note
  by default) draws the pencil's editor in its place. A row with no note is byte-identical to the row before task 49.
  On the screen, `scrollTo` (a row's title) slides the rows up under the pinned header until that row rests at the
  hill's foot, and `keyboard` draws `Keyboard`, which covers the home indicator. Scenes: `list-detail-screen-notes`,
  `-notes-open`, `-note-editing`, `-note-editing-empty`, `-notes-reader`, `-bin-notes` and `-search-note`; the check
  `check-notes-longest` unfolds a 1,000-character note, the longest allowed, for its height.
- `account`: `blocked` (the Blocked people card between Appearance and the sign-out card), `email`, `name`, `appearance` (`checked`, or `'theme'` for the theme's own value; `next` per theme),
  `editing`, `everywhere`, `del` (`rest`/`confirm`), `delError`, `scroll`, and `reveal`, which scrolls just far enough
  that the last card ends at the safe area's bottom, as opening the delete confirm does. `relayNote` puts the
  hidden-email sentence under the address, and `share` a `Share` pill beside it. An address too long for its line
  breaks between characters, as iOS breaks a word with no break opportunity. `links` (task 32) puts the website's
  pages under the last card, on the sky: `true` for the English labels, or an array of another language's; `end`
  scrolls them into view. `check-account-links-{de,ru}` check how the row wraps.
- `signIn`: the email phase; `notice` adds the notice above the title, and `apple` Apple's button (`type`; `order`,
  `first` or `last`, beside Google; `day` and `night`, its `buttonStyle` per theme).
- `notifications`: `items`, newest first, each `{ kind, actor, list, role, age, state, unread, held, confirm }` — `kind`
  `invite` (to the invitee; `state` `pending`, `joined`, `declined` or `unavailable`) or `accepted`/`declined` (an answer,
  to the inviter; `held: false` drops the chevron of a list no longer held); `confirm` opens the Block confirm. `more`
  draws the next page's spinner under the last card; `end` scrolls to the bottom, as a paged screen sits at the end of
  its loaded page. No items: the empty state.
- `blocked`: `people` (`{ name }`), `more`, `end`.
- `sharing`: `manageable` (an owner's view, the default), `button` (the bar's: `Share` before task 28, `Invite` after),
  `members` (`{ name, role, you, band }`), `invited` (`{ name, role, age, band }`, the Invited section). Task 47: `query`
  (the bar's text); `suggestions`, `UserAutocomplete`'s card under the bar (`{ email }` the address row, first; `{ name }`
  a person); `selected` (`{ role }`: `Invite` live and the invite role picker in `Hillside`); `error` (a refusal) or
  `note` (the daily-cap note), pinned above the header as the app pins its banner; `end` (scrolled to the end) or
  `scrollTo` (until that heading rests 11 under the hill), the header staying while the body slides under it. An
  `invited` entry with `email` instead of `name` is an address row; `hint` puts the 3-day hint under its card, and
  `confirm` opens its withdraw confirm. The address cue (task 47, after step 2): `placeholder`, the bar's (`Name or
  email` in every task 47 scene, through `SHARING`; the default stays `Start typing a name`, so older scenes re-render
  unchanged); `noMatch`, the card holding only the no-match line, as a name search that found nobody leaves it.
- `chat` on `lists`, `detail`, `sharing`, `account`, `notifications` and `blocked` (task 36): the floating chat button,
  `true` with the bubble, `'alt'` with the sparkle (`check-chat-glyph-alt`). Off by default, so every older scene
  renders as before. Account's `assistant` (`'on'`/`'off'`) adds the assistant's card after Appearance.
- `chat` (the screen): `entries`, each `{ kind, text, action, dim }` — `user`, `assistant`, `working`, `note`,
  `error`, `notice` (`action` puts a filled `md` pill under it), `intro`, `card` (task 36 step 6: a confirmation
  card, `{ type, person, list, role, state, reason }` — `type` one of `CONFIRM_KIND`'s; `state` `waiting`,
  `confirming`, `cancelling`, `done`, `cancelled` or `failed` with `reason`; names cut to one line with `…`, reported
  under `measure`'s `cardNames` as `[text, need, room]`), and `choose` (step 7c: `{ question, rows, state, picked }` —
  `rows` are names, each a button that wraps; `state` `waiting`, `picking`, `picked` or `cancelled`; `picked` the
  tapped row's index); `dim` fades one. `words` (task 36 step 9, check scenes only) gives a card another language's text: `{ title, yes, busy, cancel, note,
  labels }`, `labels` keyed by the English row label. Step 7c's eight `card` types add `items` (titles a delete bins), `texts`
  (titles an add writes), `pairs` (`[current, new]` per rename), `newName` (rename_list) and `name` (create_list).
  A card that names items names their list too: one list is the labelled `list` row; items from several lists come
  as `lists` (`[[list, rows], …]`, rows titles or pairs) and each list's name, one line cut with `…`, heads its rows
  inside the box. Items, texts and pairs sit in a box that scrolls once it passes `BOX_MAX` (about eight rows), with iOS's scroll
  indicator drawn as `flashScrollIndicators` shows it. `newName` and `name` wrap in full as the last labelled row, so
  the two columns stay lined up. A title in `CONFIRM_KIND` may be a function of the count of the card's rows.
  `composer`: `{ text,
  running }` (`running` turns send into Stop and fades the Microphone). Task 46: the composer holds the Microphone
  left of send on every chat scene but `consent` (it is absent under the sheet); `listening` fills it and swaps its
  glyph for `wave`, and a blank box then shows `Listening…`; `voiceNote` (`{ text, settings }`) puts a voice failure's
  quiet line above the composer, `settings` a filled `Settings` pill beside it; `micLook: 'alt'` draws the listening
  Microphone red, for `check-chat-voice-listening-alt` only. `end` scrolls the conversation alone to its last entry, under the
  pinned header. `keyboard` draws `Keyboard` and collapses the header to its row. `consent` veils the screen in
  `skyTop` and lays the consent sheet over it.
- An avatar's colour is its id's hash over the first three bands, as in the app; the harness has no ids, so the name
  stands in, and `PEOPLE_BAND` pins Maya, Sam and Priya to the colours the Sharing shots give them. `check-*` scenes are
  measurements, not mockups: never copy them into `ai/ux/primary/`. Step 7c's are `check-chat-confirm-busy` (every new
  kind's in-flight word, for the pill fits) and `check-chat-long-text` (texts at the 100-character cap, on a choose
  card and on two confirmation cards) and `check-chat-item-lists` (renames and deletes from several lists, a long list
  name cut, a box scrolling with headings in it). Task 36 step 9's are `check-chat-confirm-fit-ru` (Russian's Unblock at rest and on its way, shrunk, beside a Remove
  that fits) and `check-chat-confirm-fit-worst` (the widest in-flight words: Serbian's Renaming, Spanish's Unblocking,
  Norwegian's Withdrawing). Task 46's are `check-chat-voice-listening-alt` (the listening
  Microphone in red, the owner's rejected alternative) and `check-chat-voice-long-note` (the longest voice note with no
  pill, for the fit at 375).

Phone sizes, for `measure` (`w h inset insetBottom`): 17e 390 844 47 34 (the canvas); 18 Pro 402 874 62 34 (inset
measured off task 24 step 3's shots, and again off task 20 step 6's: Back's top at 75 pt); 13 mini 375 812 50 34; SE 375
667 20 0.

## Calibration

- The `calib-lists` and `calib-detail` scenes reproduce task 20 step 5's 17e simulator shots
  (`ai/tasks/20-ux/screenshots/step-5/lists-day.png`, `list-detail-bin-shown-{day,night}.png`), on the same 390×844
  canvas.
  - `offsets.py` found every region within 0.67 pt on Lists and 0.00–0.33 pt on List detail.
  - The exception was List detail's 40 pt serif title in a 52 pt `lineHeight`: iOS sets it 1.33 pt higher than CSS
    half-leading does, hence its `top: -1.33`.
- The `calib-account`, `calib-account-editing` and `calib-sign-in` scenes reproduce the same set's `account-*`,
  `account-editing-*` and `sign-in-email-*` shots, day and night (task 25 step 1).
  - Every region is within 0.33 pt: Back, title, cards, labels, picker, pills, confirm, the footer's sun and land, the
    sign-in name, card, field, pills, sun and edges. The one exception is the `Yes, sign out everywhere` label: 0.67 pt
    left, as iOS sets that string a little narrower; its pill is within 0.33.
  - Serif text in a `lineHeight` shorter than its natural line sits higher on iOS than CSS half-leading puts it.
    Account's title takes List detail's `top: -1.33`; Sign in's `ShoppingLoop` (43/54) needs −2.33 and `Sign in`
    (30/38) −1.33.
  - Cards blur what is behind them with `backdrop-filter` (15 px), which the headless shell honours. Card fills come
    within 4 levels of the simulator's in both themes.
- The `calib-sharing` and `calib-sharing-member` scenes reproduce task 20 step 6's 18 Pro shots
  (`ai/tasks/20-ux/screenshots/step-6/sharing-{day,night}.png`, `sharing-member-{day,night}.png`), rendered at
  `W=402 H=874 INSET=62` (task 28 step 2).
  - Every region is within 0.33 pt, day and night: Back, title, the invite bar, its placeholder and `Share`, the sun, the
    land's edge, `People with access`, each card, avatar, name, trash, role picker, badge, `Leave list`, and the hint.
    The heading sits 0.33 pt lower than iOS sets it (serif 24 in a 32 line), left uncorrected at the noise floor.
  - Colours: band 0's land, the sky, avatars and the checked segment exact; card fills within 1 level by day and 4 by
    night, as Account's.
  - SharingScreen raises its header block over `Hillside` (`zIndex: 1`), so the invite bar's shadow falls on the strip;
    the status bar and home indicator are drawn at `zIndex` 5 to stay over it.
- **`AppleButton`'s inside is calibrated against the iPhone 18 Pro simulator** (task 26 step 2). Apple draws the
  native button's inside (logo, words, font, colours); only its frame is design. `APPLE_INSIDE` sizes the title (SF Pro
  Medium, `-apple-system`) at 38.7% of the height and the logo (the system font's U+F8FF) at 36.5%, 6.7 pt apart: at
  52 pt the logo, gap and title width land within 0.3 pt of the simulator's, the text 0.5 pt lower.
- Both fonts have hhea = typo metrics (Nunito Sans 1011/−353, Source Serif 4 1036/−335), so `line-height: normal`
  matches iOS's natural line.
- Band rims are white at `stop-opacity` 0.2 → 0: react-native-svg replaces the token's alpha (KB phone-is-the-product).
- The home indicator is shaded from what is under it, as iOS does: light over dark bands, dark over pale ones.
- **`Keyboard` is traced off task 20 step 1's 17e shots** (`sign-in-email-keyboard-{day,night}.png`, the repo's only
  iPhone keyboard shots): 307 pt tall at 844 (its top at 537), top corners 26, keys 43 tall at a 54 pitch and 32.3 wide
  at a 38.3 pitch. It is the system's drawing, so Apple's colours are literals, as `AppleButton`'s are, and it is drawn
  at 307 on every canvas. An email field's keyboard has no QuickType row; a chat field's likely does (unverified).

## Gotchas

- Desktop Chrome's `--headless=new --screenshot` hangs after the first shot and leaves processes behind. Use the
  headless shell, one process per shot.
- macOS has no `timeout`; a script that calls it silently does nothing.
- A syntax error in `mock.js` leaves the page blank: `render.sh` still prints the PNG paths, then exits 1 with no fit report.
  Run `node --check ai/ux/source/mock.js` first.
- The style serializer appends `px` to numbers except `opacity`, `flex`, `zIndex` and `fontWeight` (`UNITLESS`). Add any
  new unitless property there.
