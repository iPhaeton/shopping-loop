# Step 2 — implementation log: mockups for item notes

Done 2026-11-27:
- harness work in `ai/ux/source/` (`mock.js`, `README.md`);
- 14 new PNGs (7 scenes, day and moonlit) in `ai/ux/primary/`.

No app code, no migration, no `ai/kb/` edit, no commit. The owner signed it off the same day (**Owner sign-off**,
at the end). Step 3 builds to these images and takes every string below verbatim.

## What changed

| file | change |
|---|---|
| `ai/ux/source/mock.js` | See the list below the table. |
| `ai/ux/source/README.md` | The intro line; the `mock.js` row (`AddBar`'s `cancel`, `Note`, `ItemEditor`, the two chevrons); List detail's measures; List detail's scene keys and the task 49 scenes. |
| `ai/ux/primary/` | 14 new files. None overwritten. |

What `mock.js` gained:
- **`ICON.chevronDown` and `ICON.chevronUp`**: `chevronRight` turned down and up (`M5 9l7 7 7-7`, `M5 15l7-7 7 7`; 24 viewBox, stroke 2, round caps and joins).
- **`AddBar`'s `cancel`**: the app's `onCancel` word (`Cancel`, 17 sans in `text`, padded 4 and 8) before the button. No earlier mockup drew the rename editor, so the harness never had it.
- **`ItemRow`**:
  - an item with `note` draws `Note` under today's row; `open` unfolds it;
  - an item with `editing` draws `ItemEditor` in its place;
  - a row with no note is built exactly as before (only a class name was added), so it renders byte-identical.
- **`ListDetailScreen`**: `scrollTo` (a row's title) slides the rows up under the pinned header until that row rests at the hill's foot; `keyboard` draws `Keyboard` and drops the home indicator, as Chat does.
- **Boot**: a pass after the fonts load shows a note's control only when the note runs past 2 lines (`scrollHeight` against `clientHeight` under `-webkit-line-clamp: 2`; an open note by its height). `WebkitLineClamp` joined `UNITLESS`.
- **Measures** (`measure=1`, List detail): `rows`, `notes` (lines in full and shown, control, text [left, right], where the last line ends), `editor`, `noteField`, `keyboard`.
- **Scenes**: the 7 below, plus the check `check-notes-longest`.

`tokens.json` stays git-ignored.

### Glyphs (step 3 adds them to `ChevronIcon` as `direction: 'down' | 'up'`)

```
chevronDown: <path d="M5 9l7 7 7-7"/>     (stroke 2, round caps and joins)
chevronUp:   <path d="M5 15l7-7 7 7"/>
```

## Images

- **Size:** all 1170×2532 (390×844 pt @3x), by the owner's answer (see **Deviations**).
- **File names:** day is `-quiet-horizon.png`, night is `-quiet-horizon-moonlit.png`.
- **Fit report:** `"clipped":[]`, `"ellipsized":[]`, `"shrunk":[]` for every new scene.
- **Base view:** a writer's Groceries in the resting search mode: `+` and `Share`, no `Rename` (an owner's), the search field and sort buttons. The rows are `list-detail-screen-search-sorted`'s, in the order added: Oat milk, Eggs, Sourdough bread, Cherry tomatoes, Coffee beans (done), Greek yogurt, Olive oil (done), Bananas.
- **No floating chat button**, as in every `list-detail-screen` scene but `-chat`.

| stem | state |
|---|---|
| `list-detail-screen-notes` | Oat milk has no note (today's 60 pt row). Eggs: `Free range, 12`, one line (82). Sourdough bread: a 603-character note folded at 2 lines with `…` and the chevron (102). Cherry tomatoes: `On the vine if they look fresh and red, otherwise the small sweet punnet.`, exactly 2 lines at 390, so no chevron (102). Coffee beans: done, its note plain (102). Greek yogurt has a 4-line note, folded. |
| `list-detail-screen-notes-open` | Sourdough bread's note in full: 17 lines, the row 402 tall, the chevron pointing up on the last line. Scrolled so the row rests under the header and its end shows. |
| `list-detail-screen-note-editing` | The pencil's editor on Sourdough bread, scrolled to rest under the header, the keyboard up. The rename bar (`Sourdough bread`, `Cancel`, `Save`), then the note field at its 3-line maximum, the 4th line showing in its bottom padding. The editor spans 350–514; the keyboard starts at 537. |
| `list-detail-screen-note-editing-empty` | The editor on Oat milk, which has no note: the field one line tall, placeholder `Add a note`. Editor 350–470. |
| `list-detail-screen-notes-reader` | A reader's view of the same rows: `Share` alone (no `+`: a reader has no create mode), the search, `Read only — you can see this list but not change it.` under it, no pencil or bin. Notes fold as for a writer, at the same width. |
| `list-detail-screen-bin-notes` | `list-detail-screen-bin`'s rows; Butter, binned, has a 4-line note folded with the chevron, and Restore. No pencil. |
| `list-detail-screen-search-note` | The search `oat`: Oat milk matches by its title, Greek yogurt by its note alone, which shows unfolded (4 lines, chevron up). |

`check-notes-longest` (not copied into `ai/ux/primary/`): a 1,000-character note, the D2 limit, unfolded.

**Review drafts** were rendered and dropped once the owner picked, and their code is gone from the harness:
- `review-notes-word`: `More` / `Less` (15 `sansMedium`, underlined) in place of the chevron;
- `review-notes-short`: the note stopping at the title's column (x 64–268), short of both buttons;
- `review-notes-struck`: a done row's note struck through with the title.

## What the images settle

### The note on a row

- **Type:** 15 `fonts.sans`, 20 a line, in the band's **full `ink`** (`bandAt(colors, index).ink`). The title stays 19 `sansMedium`. The note is quieter by size and weight alone, as Lists' subtitle is (15 sans in the band's ink).
  - **Why not a dimmer colour:** none clears AA on every band. `textSecondary` gives 1.01–4.52 on Day's bands and 2.74–7.73 on Night's. The ink at 85% gives 4.38 on Day band 2 and 4.33 on Night band 0. `ItemRow/styles.ts` already keeps a done title at full ink for the same reason.
- **Place:** under today's row, which keeps its geometry. The note block starts 12 above the row's bottom (`NOTE_LIFT`: for a one-line title, at y 48, the round buttons' bottom), with 14 below it. Row heights: one note line 82, two 102. A two-line title pushes the note down with it.
- **Width:** the text runs from x 64 (under the title, past the checkbox) to `W - 74` (316 at 390, 328 at 402, 301 at 375): under the pencil, stopping 12 short of the bin button's column.
- **The control's slot:** 36 wide in the bin button's column (x 328–364 at 390), on the note's **last line** (`alignItems: 'flex-end'`, the slot one line tall). The slot is kept when empty, so a note wraps the same with or without a control.
- **Folded:** at most 2 lines, ending in `…` (`numberOfLines={2}`). **The control shows only when the note runs past 2 lines**, decided from the text's layout: a note of exactly 2 lines has none.
- **Unfolded:** the note in full; the row grows downward; the chevron points up at the end of the last line.
- **The control:** the chevron, 16 pt, in the band's ink; down when folded, up when unfolded.
- **Tapping:** anywhere on the note block (text and chevron) folds or unfolds it. It never ticks the item: the note sits outside the checkbox's `Pressable`.
- **A done row:** the note stays plain. The title's strike and the filled tick say it is done.
- **A reader's row and a binned row:** the same note at the same width, folding as on a writer's row. A binned row has no editor.
- **A search match on the note alone** (D8) shows the note unfolded, with its control in the unfolded state.

### The editor

- **In place of the row, as today.** Today's rename bar (`AddBar`: the title field, `Cancel`, `Save`), 4 under the row's top as now; 8 below it, the note field; 8 below that.
- **Save and Cancel stay in the bar**, where they are today. A separate row of buttons under the note field would not fit above the keyboard (below).
- **The note field:** the bar's surface (`surface`, a 1 pt `surfaceOutline` rim, `barShadow`) at radius 20, 20 in from each side like the bar; 17 `sans` on 22 lines in `text`, padded 16 at the sides (the bar's text inset) and 12 above and below. Placeholder `Add a note` in `textMuted`, as every field's placeholder.
- **Height:** it grows with its text from 1 line (48 tall) to **3 lines (92)**, then scrolls inside itself. At the maximum the 4th line shows in the bottom padding, which tells there is more. Editor heights: 120 with an empty note, 164 at the maximum.
- **It opens** with the title field focused (`autoFocus`, as today) and the note field at its top.
- **Cancel** works as today (`AddBar`'s `onCancel`): it closes the editor and saves nothing. With notes, it drops both drafts.
- **Return:** in the title field it saves, as today (`returnKeyType="done"`); in the note field it starts a new line.
- **Save** sends a rename only if the title changed and a note write only if the note changed (D4).
- **Above the keyboard:** when the keyboard opens, the edited row rests right under the pinned header. Step 3 scrolls it there.

| | header ends | editor at its maximum | keyboard top | clear |
|---|---|---|---|---|
| 390×844 | 350 | 350–514 | 537 | 23 |
| 402×874 (18 Pro) | 365 | 365–529 | 567 | 38 |
| 375×667 (SE) | 323 | 323–487 | 360 | −127 |

The SE has 37 pt between the header and the keyboard (the harness draws the keyboard 307 tall on every canvas), so even today's 52 pt rename bar does not fit there. That limit predates this task; the editor adds to it. A QuickType row above the keys, if the note field gets one (unverified, as the README says of chat fields), takes about 44 more: at 390 that would leave the maximum-height field short by about 21.

## Measures (`measure=1`)

`notes` per scene: [lines in full, lines shown, control].

| note | 390×844 (47/34) | 402×874 (62/34) | 375×667 (20/0) |
|---|---|---|---|
| Eggs | 1, 1, none | 1, 1, none | 1, 1, none |
| Sourdough bread (603 chars) | 17, 2, chevron | 16, 2, chevron | 18, 2, chevron |
| Cherry tomatoes | 2, 2, none (ends at 297 of 316) | 2, 2, none | **3**, 2, chevron |
| Coffee beans | 2, 2, none | 2, 2, none | 2, 2, none |
| Greek yogurt | 4, 2, chevron | 4, 2, chevron | 4, 2, chevron |
| Butter (bin) | 4, 2, chevron | 4, 2, chevron | 4, 2, chevron |
| the 1,000-character note, open | 27 lines, row 602 | 26, row 582 | 30, row 662 |

- **The 1,000-character note** is taller than the room under the header at every size (494 pt at 390). Its end, and the up chevron, scroll into view with the list. Tapping anywhere on it folds it.
- **Cherry tomatoes** wraps to 3 lines on the SE and gets a chevron there. That is right: the app decides from the real layout.

## AA contrast

Computed from the tokens; band fills are flat.

| element | colour | day | night | need |
|---|---|---|---|---|
| note on bands 0–5 | band `ink` | 9.43 / 7.79 / 5.80 / 5.75 / 7.14 / 10.86 | 5.27 / 6.77 / 8.67 / 10.74 / 12.80 / 14.87 | 4.5 |
| chevron on bands 0–5 | band `ink` | as above | as above | 3 |
| note field text | `text` on `surface` | 12.00 | 11.74 | 4.5 |
| note field placeholder | `textMuted` on `surface` | 4.07 | 6.10 | placeholder, as every field's |

The note's contrast is the title's, on every band: at least 5.27 (Night band 0).

## Final copy and accessibility (step 3 asserts these verbatim)

`Eggs` stands for any item's title, read as typed and never inflected (Lingui comments must say so, as the existing `Rename {itemName}` comment does).

| element | role and state | a11y label | a11y hint | visible text |
|---|---|---|---|---|
| a note past 2 lines | `button`, `expanded` false / true | the **whole** note, whatever is shown | folded: `Shows the whole note`; unfolded: `Folds the note to two lines` | the note, folded with `…` |
| a note of 1 or 2 lines | none (plain text) | its text | none: a tap does nothing | the note |
| the chevron | hidden from VoiceOver | — | — | `chevronDown` / `chevronUp` |
| the pencil | `button` (unchanged) | **`Edit Eggs`**, in place of today's `Rename Eggs` | — | the pencil |
| the note field | text field | `Note` | — | placeholder `Add a note` |
| the title field, Cancel, Save | unchanged | `Item name`, `Cancel`, `Save` | — | unchanged |

- **Reading order on a row:** the checkbox (the title), the note, the pencil, the bin. Restore takes the bin's place on a binned row; a reader's row has the checkbox and the note.
- The checkbox's label and hints are unchanged; the note is not part of its label.

## Verification

- **Baseline before any edit:** every scene with a PNG in `ai/ux/primary/` (71 of the 83 stems; the other 12 come from before the harness), re-rendered from the committed harness, was byte-identical to its PNG (142 files, `cmp`). The 18 calibration and check scenes were rendered as a second baseline (36 files), and `calib-sharing` and `calib-sharing-member` at `W=402 H=874 INSET=62` (4 files).
- **After the edits, and again after the drafts were removed:** the same 182 files are byte-identical, and every fit report is unchanged. **So a row with no note is pixel-identical to today's**, as is every other screen.
- **The 14 new files** are byte-identical to the renders the owner reviewed.
- **Measures and contrast:** as above.
- **`npm run typecheck`:** clean. No file under `src/` or `supabase/` changed.
- **`npm run kb:audit`:** `117 entries, 109 mechanically checked, 5 error(s), 52 warning(s)`. The 5 errors are the ones already open after step 1: task 48's four (`first-fetch-replaces-list-state`, `realtime-channel-shared-per-topic`, `realtime-is-a-nudge-to-a-per-user-inbox`, `writes-retry-from-an-outbox`) and step 1's expected `session-still-valid-guards-writes` (its fix is in step 1's log). This step adds one warning: `phone-is-the-product`'s ground, `ai/ux/source/README.md`, has uncommitted changes. That entry's 123-line length warning predates this step.

## Deviations from the description

- **Drawn at 390×844, not "the harness's 18 Pro frame"**, by the owner's answer, as in task 47: all earlier mockups are 1170×2532, including the `list-detail-screen` ones these extend. The 18 Pro and SE figures are in **Measures** and the editor table.
- **"Dims or strikes through"** became **plain or struck**: no dimmer ink clears AA on every band.
- **The pencil's label changes** to `Edit {itemName}`. The description did not ask; the owner chose it, since the pencil now edits the note too.

## Problems hit

- **The first "exactly 2 lines" note** ended its second line well short of the edge. The wording was re-measured until the second line ended 19 pt short of the edge (297 of 316).
- **The unfolded 603-character note ran off the screen** below the header, hiding its up chevron. Added `scrollTo`, which rests a row under the header, as Sharing's does.
- **The isolation check refused compound shell commands** (a loop with `cmp` and `cd`), so the render-and-compare runs live in a scratchpad script, `compare.sh`.

## Owner sign-off

The owner's answers, 2026-11-27:
- **Size:** "390×844 like the set (Recommended)".
- **Control:** "Chevron (Recommended)".
- **Note width:** "Under the pencil (Recommended)".
- **Done note:** "Plain (Recommended)".
- **Pencil label:** "Edit Eggs (Recommended)".
- **Sign-off:** "Signed off as drawn", on the review page (a local `review.html` in the scratchpad, opened with `open`). It covers:
  - the seven screens;
  - the editor keeping `Save` and `Cancel` in the title bar, and the note field growing to 3 lines, then scrolling;
  - `Add a note`, the label `Note`, the hints `Shows the whole note` / `Folds the note to two lines`, and `Edit Eggs`.

Step 3 may build to these images.

## KB candidates

The description's table, corrected to what was done, then what it misses.

| entry | change |
|---|---|
| phone-is-the-product | See the bullets below the table. |
| theme-tokens-only | No dimmed ink clears AA on every band; secondary text on a band uses the band's full `ink`, quieter by size and weight. |

Changes to `phone-is-the-product`:
- **New mockups.** Seven stems, day and moonlit, at 390×844 by the owner's call (not the 18 Pro): `list-detail-screen-notes`, with `-notes-open`, `-note-editing`, `-note-editing-empty`, `-notes-reader`, `-bin-notes` and `-search-note`.
- **New glyphs:** `ICON.chevronDown` and `chevronUp`, the note's unfold control. Step 3 adds them to `ChevronIcon`.
- **New harness abilities:** a note under an item row, folded or open, with its control shown only past 2 lines; the pencil's editor (the rename bar with `Cancel`, then the note field); `Keyboard` on List detail; List detail scrolled under its pinned header (`scrollTo`).
- **The first mockups of the rename editor.** `AddBar`'s `Cancel` word had never been drawn.

Also learned:
- **No dimmed colour is readable on every band.** `bandAt` picks `text` or `onPrimary` per band, and the weakest bands clear AA only just: Day band 2 at 5.80 and band 3 at 5.75, Night band 0 at 5.27. `textSecondary` fails on most bands, and the ink at 85% fails on Day band 2 (4.38) and Night band 0 (4.33). Secondary text on a band, like a note, takes the band's full ink and is quieter by size and weight, as Lists' subtitle and a done title already are. This candidate is for `theme-tokens-only`, or for wherever `bandAt`'s contrast rule lives.
- **On the SE (375×667), nothing fits between List detail's pinned header and the keyboard** in the resting search mode: 37 pt. Today's rename bar is hidden there too.
- **Design decisions step 3 builds to**, if not recorded elsewhere:
  - the note runs under the pencil, and its control sits in the bin button's column on the note's last line;
  - the control shows only past 2 lines, decided from layout;
  - the whole note is the toggle, and it sits outside the checkbox;
  - the editor keeps `Save` and `Cancel` in the title bar, and the note field grows to 3 lines, then scrolls.
- **Review workflow (as in task 47):** a local `review.html` in the scratchpad, opened with `open`, with the drafts first and the recommended look marked.
