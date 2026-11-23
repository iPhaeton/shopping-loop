# Step 2 — implementation log: mockups for inviting by email address

Done 2026-11-23:
- harness work in `ai/ux/source/`;
- 14 new PNGs (7 scenes, day and moonlit) in `ai/ux/primary/`.

No app code, no migration, no `ai/kb/` edit. The user signed it off the same day (**User sign-off**, at the end).

## What changed

| file | change |
|---|---|
| `ai/ux/source/mock.js` | See the list below the table. |
| `ai/ux/source/README.md` | The intro line; the `mock.js` row (`AddressStand`, `Notice`, `envelope`, `AddBar`'s value); the Sharing measures; the Sharing scene keys. |
| `ai/ux/primary/` | 14 new files. None overwritten. |

What `mock.js` gained:
- **`ICON.envelope`.**
- **`AddressStand`**, the stand-in for an address's avatar.
- **`Notice`**: `ErrorBanner`'s frame without the error colour.
- **`AddBar` `value`**: one line; a value too long for the field shows its end (auto margin plus `justify-content: flex-end`).
- **`HalfConfirm`'s `anywhere`**: a sentence holding an address may break inside it.
- **Additions to `SharingScreen`:**
  - **suggestion card:** ported from `UserAutocomplete`;
  - **address suggestion row**;
  - **`selected`:** `Invite` live, and the invite role picker in `Hillside`, ported from `SharingScreen`'s `invitePicker`;
  - **`error` / `note`:** pinned above the header (`pinned`, as the app does), with the status-bar strip of the header's sky;
  - **Invited address rows**, with `hint` and `confirm`;
  - **`end` / `scrollTo`:** the header stays put and the body slides under the hill.

  New Sharing measures: `addresses`, `hints`, `pinned`, `suggestions`, and `controls`.
- **Scenes:** the 7 below.

`tokens.json` stays git-ignored.

### Glyph (step 4 copies it into `icons.tsx` as `EnvelopeIcon`)

It follows the existing glyph style: 24 viewBox, stroke 2, round caps and joins. It is drawn at 18 in a 36 disc and 15 in a 30 disc, in the disc band's `ink`.

```
envelope: <rect x="3.5" y="5.5" width="17" height="13" rx="2"/>          (stroke-linejoin round)
          <path d="M4.5 7.5l7.5 6 7.5-6"/>                             (round caps and joins)
```

## Images

- **Size:** all 1170×2532 (390×844 pt @3x).
- **File names:** day is `-quiet-horizon.png`, night is `-quiet-horizon-moonlit.png`.
- **Fit report:** `"clipped":[]` and `"ellipsized":[]` for every new scene.
- **Base view:** every scene is the owner's Sharing of `sharing-screen-invited`:
  - Maya (you, sole owner) and Sam (writer);
  - bar button `Invite`.

| stem | state |
|---|---|
| `sharing-screen-invite-email` | The bar holds `anna.kowalska@gmail.com` (typed, nothing picked, so `Invite` is disabled). The suggestion card shows **one address row**: the envelope, then `Invite by email` over the address. |
| `sharing-screen-invite-email-names` | The address row first, then two name rows (`Anna Kowalska`, `Anna Nowak`), with hairlines between rows. **A layout check only**: `search_users_by_name` matches `lower(name) like '%query%'`, so a whole address meets a name only if the name contains it. In practice the address row shows alone. |
| `sharing-screen-invite-email-long` | `aleksandra.wisniewska-kowalczyk@outlook.com` (43 chars). The bar shows the address's end, as a focused field scrolls to the caret. The row wraps it onto 2 lines, breaking after the hyphen. |
| `sharing-screen-invited-email` | Scrolled until `Invited` rests 11 under the hill (`scrollTo`). *Invited* is oldest first, as `pending_invitations_of` orders it: the long address (writer, `4 d ago`) with the hint under it, Jordan (writer, `2 d ago`), `anna…` (reader, `1 d ago`, no hint), Priya (reader, `5 h ago`). |
| `sharing-screen-invited-email-confirm` | The same, with the withdraw confirm open on `anna…`. The `×` is hidden and the badge moves to the right edge, as on a name row today. Under the row: the sentence, then `Cancel` and `Withdraw`. |
| `sharing-screen-invite-email-limit` | The refusal `You can invite 10 people by email a day.` is pinned above the header (`ErrorBanner`, red). The pick stays made: the bar holds the address, `Invite` is live, and the role picker shows on the hill (Writer). |
| `sharing-screen-invite-email-cap-note` | The daily-cap note is pinned in the same place, with no red: `bannerSurface`, a `surfaceOutline` ring and `text` ink. The bar is empty and the picker hidden, as after any success. Scrolled to the end: *Invited* shows Jordan, Priya, and `anna.kowalska@gmail.com` (writer, `Invited just now`). |

**Not drawn**, as the description says: the email, and the invitee's Notifications screen. The keyboard is not drawn in the suggestion scenes either, as no mockup draws it.

**Review drafts** were rendered and then dropped once the user had picked:
- `sharing-screen-invite-email-letter` and `sharing-screen-invited-email-letter`: the first-letter stand-in;
- `sharing-screen-invited-email-narrow`: a name row's layout.

Their code is gone from the harness too. What they showed is under **What the images settle**.

## What the images settle

### The address row in the suggestions

- **Position:** first in `UserAutocomplete`'s card. The card hangs 6 under the bar, 20 in, with shadow `0 8 28 barShadow`.
- **Geometry:**
  - padded 15 on the sides and 8 top and bottom, at least 44 tall;
  - the 30 stand-in, then 12, then the text column.
- **Text:**
  - `Invite by email` at 14/19 in `textSecondary`;
  - the address at 17 in `text`, natural line height (23.19), with `overflowWrap: anywhere`. It breaks at a hyphen or between characters, and is **never cut**.
- **Heights:** one line, 58.2 + borders (card 230–290 at 390); two lines, 81.4 (card 230–313).
- **Under it:** name rows exactly as today (44, a 30 avatar, a `divider` hairline above each row after the first).
- **Choosing it** fills the bar's selection, as choosing a person does:
  - the bar shows the address;
  - `Invite` goes live;
  - the header's role picker appears.

  Drawn in `-limit`.

### The address row on *Invited* (the user's pick: full width)

- **Layout:** the 36 stand-in sits on the left, **centred on the whole text block**, 13 from it. The text block is:
  - **the address**, the full width to the card's right edge (17 `text`, natural line height, `overflowWrap: anywhere`, never cut);
  - under it, a 36-tall line holding `Invited {age}` (14/19 `textSecondary`, `flex: 1`), then the role badge, 13, then `×`. That line is centred.
- **Card heights:** one-line address 87; two lines 110. A name row is 70.
- **The badge and `×` keep their x whatever the address's length:** 64 and 15 pt from the card's right edge, as on a name row. They sit on the `Invited …` line, 20 pt lower than on a name row for a one-line address, and 23.19 lower per extra line:

  | row | badge [from right, from top] | `×` |
  |---|---|---|
  | name | 64, 21 | 15, 17 |
  | address, one line | 64, 41 | 15, 37 |
  | address, two lines | 64, 64 | 15, 60 |

- **The rejected `narrow` layout** was a name row's, with the address between the stand-in and the badge in about 137 pt at 390. `anna.kowalska@gmail.com` took 2 lines and the long address 4. The badge and `×` never moved.

### The stand-in (the user's pick: the envelope)

- **Disc:** the address's hashed band (`Avatar`'s hash over the first three bands, keyed by the address), with the envelope in that band's `ink`.
- **Accessibility:** hidden, as `Avatar` is.
- **Rejected:** the address's first letter, which reads as a person's initial.

### The hint (D9)

- **Text:** `Not joined yet? If they signed up with another address, find them by name.`
- **Style:** 15.5/22 in `landHint`, padded 4, on the land: the section's hint style.
- **Spacing:** **6 under its card; the next card 14 under the hint**, so it reads as the row's.
- **Lines:** 2 at 390, 402 and 375.
- **When:** under every address row whose `createdAt` is 3 or more days before the read. In the scene, the 4-day row has it and the 1-day row does not.

### The withdraw confirm

- **Form:** the half-width confirm, as on a name row.
- **Sentence:** `The invitation to anna.kowalska@gmail.com will be withdrawn.` (15/21 `textSecondary`). It may break inside the address (`anywhere`) and takes 2 lines at all three widths.
- **Buttons:** `Cancel` (outline md) and `Withdraw` (danger md), half each, 11 apart.

### The inviter's cap (`IE001`)

- **Where:** `ErrorBanner`, pinned above the header with the safe-area inset, as Sharing pins any refusal today. The header keeps only `HEADER_GAP` over Back.
- **Size:** 1 line at all three widths; the pinned block is 0–117 at 390.

### The daily-cap note

- **Wording:** `ShoppingLoop can't send more invitation emails today. The invitation is saved, so let them know yourself.` `ShoppingLoop` is never translated.
- **Look:** `ErrorBanner`'s frame (radius 20, padded 16/12, margins 20 and 16 top, 15 sans) with the error colour taken out: a `bannerSurface` fill, a `surfaceOutline` ring and `text` ink. That is the family of Sign in's `notice`.
- **Where:** the same pinned place as a refusal, above the header. *Invited*, with the new row, is below it.
- **Size:** 3 lines at all three widths; the pinned block is 0–157 at 390.
- **When it goes:** at the next write on the screen, or when you leave the screen. That is the lifetime `run` gives a refusal today: `setError(null)` at its start, and the state is local. It never goes on a timer. Only one pinned message shows at a time, and a refusal replaces it.

## Measures (`measure=1`)

`addresses` is [lines, widest line, room] in pt.

| scene | 390×844 (47/34) | 402×874 (62/34) | 375×667 (20/0) |
|---|---|---|---|
| suggestion, `anna…` | 1, 206.5 / 276 | 1, 206.5 / 288 | 1, 206.5 / 261 |
| suggestion, long | 2, 187.3 / 276 | 2, 187.3 / 288 | 2, 187.3 / 261 |
| *Invited*, `anna…` | 1, 206.5 / 271 | 1, 206.5 / 283 | 1, 206.5 / 256 |
| *Invited*, long | 2, 187.3 / 271 | 2, 187.3 / 283 | 2, 187.3 / 256 |
| hint | 2 lines | 2 | 2 |
| withdraw sentence | 2 lines | 2 | 2 |
| refusal (pinned) | 0–117 | 0–132 | 0–90 |
| note (pinned) | 0–157 | 0–172 | 0–130 |

- **Room on the SE:** at 375 an *Invited* address has 256 pt, so roughly 30 characters fit on one line.
- **The cap-note scene:** its last card ends at 786 on the 390 canvas, above the safe area's 810.

## AA contrast (rendered fills, both themes)

| element | colour | day | night | need |
|---|---|---|---|---|
| `Invite by email` on the suggestion card | `textSecondary` | 5.47 | 6.51 | 4.5 |
| address on the suggestion card | `text` | 11.39 | 12.52 | 4.5 |
| address on an *Invited* card | `text` | 11.27 | 9.65 | 4.5 |
| `Invited …` on an *Invited* card | `textSecondary` | 5.41 | 5.01 | 4.5 |
| hint on band 0 | `landHint` | 4.52 | 5.27 | 4.5 |
| note on `bannerSurface` | `text` | 12.21 | 9.28 | 4.5 |
| refusal on `bannerSurface` | `error` | 6.17 | 5.19 | 4.5 |
| envelope on its disc, bands 0/1/2 | band `ink` | 9.43 / 7.79 / 5.80 | 5.27 / 6.77 / 8.67 | 3 |

All pass.

## Final copy and a11y labels (step 4 asserts these verbatim)

`anna.kowalska@gmail.com` stands for any address. An address is always shown and read **as typed, lowercased** (the database keeps it lowercase) and **in full**: never cut, never inflected. Lingui comments must say so.

| element | a11y label | visible text |
|---|---|---|
| suggestion: address row | `Invite anna.kowalska@gmail.com by email` (role `button`) | `Invite by email`, then the address |
| suggestion: stand-in | hidden | envelope |
| bar, picker, button after picking the address | unchanged: field `Name`, `Invite as writer` (and the others), `Invite` | the address in the bar; `Invite` |
| *Invited*: address row | none on the row; its texts are read in order | the address; `Invited 1 d ago` (`ago()`'s forms: `just now`, `5 min ago`, `2 h ago`, `3 d ago`); badge `Reader`/`Writer`/`Owner` |
| *Invited*: stand-in | hidden | envelope |
| withdraw `×` | `Withdraw the invitation to anna.kowalska@gmail.com` | `CloseIcon` |
| withdraw sentence | — | `The invitation to anna.kowalska@gmail.com will be withdrawn.` |
| withdraw cancel / confirm | `Cancel` / `Confirm withdraw the invitation to anna.kowalska@gmail.com` | `Cancel` / `Withdraw`, then `Withdrawing…` |
| hint (D9), at 3 days or more | — | `Not joined yet? If they signed up with another address, find them by name.` |
| inviter's cap (`IE001`) | `ErrorBanner` (role `alert`) | `You can invite 10 people by email a day.` |
| daily-cap note | its text | `ShoppingLoop can't send more invitation emails today. The invitation is saved, so let them know yourself.` |

**Changes from the description's wording:**
- **`Invited 2 d ago`, not "2 days ago".** That is what `ago()` prints.
- **The address `×` names the invitation, not the person.** A name row's label is `Withdraw Maya's invitation`; with an address, a possessive reads badly, so the label reads `Withdraw the invitation to …`.

## Verification

- **Baseline before any edit:** the 26 committed scenes, re-rendered from the committed harness, were byte-identical to `ai/ux/primary/` (52 files, `cmp`).
- **After the edits:** the same 26 scenes are byte-identical again (52 files).
- **Calibration scenes:** `calib-sharing` and `calib-sharing-member` (at `W=402 H=874 INSET=62`), plus `calib-lists`, `calib-detail`, `calib-account`, `calib-account-editing` and `calib-sign-in`, render byte-identical between the committed harness and this one (14 files).
- **The 14 new files** are byte-identical to the renders the user reviewed. The drafts were dropped after review and the harness re-rendered.
- **Measures and contrast:** as above. Contrast was read from rendered pixels with a small Node PNG decoder, since PIL isn't installed.
- **`npm run typecheck`:** clean. No file under `src/` or `supabase/` changed.
- **`npm run kb:audit`:** `91 entries, 84 mechanically checked, 0 error(s), 1 warning(s)`. The warning is `phone-is-the-product`'s ground: `ai/ux/source/README.md` has uncommitted changes, which this step made. The deposit re-verifies it.

## Deviations from the description

- **Drawn at 390×844, not "the harness's 18 Pro frame"**, by the user's answer. All 76 earlier mockups are 1170×2532, including `sharing-screen-invited`, which these extend. The 18 Pro and SE figures are in **Measures**.
- **"Address row above two name matches"** is drawn, but it is a layout check (see Images).
- **`Invited 2 d ago`**, as `ago()` prints it.
- **The hint's spacing** is 6 above and 14 below, not the section hint's 10.

## Problems hit

- **The narrow column:** a name row's layout leaves an address about 137 pt at 390, so even ordinary addresses wrapped. I drew a full-width alternative; the user picked it.
- **`end` scrolled the *Invited* heading half under the hill.** Added `scrollTo`, which rests the heading 11 under the hill, where `People with access` rests.
- **The user couldn't find the review images:** the scratchpad is outside the workspace, and VS Code's explorer doesn't show it. Fixed by a local `review.html`, a grid of day and night pairs with the two choices first, opened with `open`.
- **A missing `)` in `wideRow`:** `render.sh` exits on a page error with no report line. `node --check ai/ux/source/mock.js` found it.

## User sign-off

The user's answers, 2026-11-23:
- **Size:** "390×844 like the set (Recommended)".
- **Stand-in:** "Envelope (Recommended)".
- **Row layout:** "Full width (Recommended)".
- **Sign-off:** "Signed off as drawn", given on the review page. It covers:
  - `Invite by email` over the address;
  - the hint and its place;
  - the withdraw confirm's text;
  - the refusal pinned where refusals go;
  - the note's look, its place and when it goes.

Step 4 may build to these images.

## KB candidates

The description's table, corrected to what was done, then what it misses.

| entry | change |
|---|---|
| phone-is-the-product | See the bullets below the table. |

Changes to `phone-is-the-product`:
- **New mockups.** Seven stems, day and moonlit, drawn at 390×844 by the user's call (not the 18 Pro):
  - `sharing-screen-invite-email`, with `-names`, `-long`, `-limit` and `-cap-note`;
  - `sharing-screen-invited-email`, with `-confirm`.
- **New glyph:** `ICON.envelope`, the address stand-in, which step 4 copies into `icons.tsx`.
- **New harness abilities:** Sharing's suggestion card, a value in the bar, the invite role picker, the pinned refusal and note, and scrolling under the pinned header.
- **Still current:** `sharing-screen-invited` for name rows.

Also learned:
- **`sharing-screen-invited` draws *Invited* newest first** (Priya `5 h ago` above Jordan `2 d ago`). The app shows oldest first: `pending_invitations_of` orders `created_at` ascending, and `fetchInvitations` says "oldest first". The new scenes follow the app. Since images win over prose for looks, the old record's order could be "fixed into" the app by mistake. **The order is the function's, not the mockup's.**
- **Design decisions step 4 builds to**, if not recorded elsewhere:
  - an address row on *Invited* is full width (the address over `Invited …`, badge and `×`), not a name row's layout;
  - the envelope stands in for the avatar;
  - the hint sits 6 under its card and 14 above the next;
  - the daily-cap note is `ErrorBanner`'s frame without the error colour, in the refusal's pinned place, and lives as long as a refusal does.
- **Review workflow:** images in the scratchpad are invisible from VS Code's explorer. A local review page (`review.html`, opened with `open`) is how the user saw them.
- **Harness gotcha:** a JS syntax error in `mock.js` makes `render.sh` exit silently after the PNG paths. Run `node --check ai/ux/source/mock.js` first.
