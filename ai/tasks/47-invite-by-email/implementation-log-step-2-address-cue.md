# Step 2 follow-up — implementation log: the address cue (placeholder and no-match line)

2026-11-23, after step 2, in the same uncommitted working tree. There is no description file: the user asked in chat.
**No app code changed.** Mockups, the harness, and step 4's description only. Not committed.

## Request

User messages, verbatim, in order:

1. "It is not clear now for the user that they may type a email to invite someone by email. There should be hint.
   Suggest a way to do it."
   - Today the bar's placeholder, `Start typing a name` (`UserAutocomplete.tsx`), is the only text saying what to type.
     When a search finds nobody, no card is drawn at all.
   - So nothing says an address is accepted until a whole one is typed, and step 4's description ("Nothing else on the
     screen changes") would have kept it that way.
   - I proposed four things:
     - the placeholder `Name or email`;
     - a no-match line in the suggestion card;
     - **not** a permanent help line under the bar, because it would sit in the pinned header on every visit and push
       the roster down;
     - the address row showing the address lowercased.
2. "Go ahead"
3. Sign-off (AskUserQuestion):
   - "Signed off as drawn";
   - on which older images to re-render with the new placeholder: "Step 2's three (Recommended)".

## What changed

- **`ai/ux/source/mock.js`**
  - Two constants:
    - `INVITE_PLACEHOLDER = 'Name or email'`;
    - `NO_MATCH = "No one found. If they're not on ShoppingLoop yet, type their email address."`.
  - `SharingScreen` reads two new scene keys:
    - `placeholder`, which defaults to `Start typing a name`, so every older scene re-renders unchanged;
    - `noMatch`, which makes the suggestion card hold only the line, class `nomatch`.
  - `SHARING`, the base of every task 47 scene, now carries `placeholder: INVITE_PLACEHOLDER`.
  - Two new scenes, and two new Sharing measures:
    - `noMatch`: lines, and the widest line against its room, net of the 12/15 padding;
    - `placeholder`: its width against its room.
- **`ai/ux/source/README.md`**: the two keys and the two measures.
- **`ai/ux/primary/`**:
  - 4 new files;
  - 6 re-rendered files: step 2's three scenes that show an empty bar.
- **`description-step-4.md`**:
  - its intro points here, and this log's strings win over step 2's;
  - `UserAutocomplete` gains the lowercased address row, the placeholder and label, and the no-match conditions;
  - the jest list and the looks list gain the matching cases and states.

## Images

| stem (`-quiet-horizon.png`, `-quiet-horizon-moonlit.png`) | state |
|---|---|
| `sharing-screen-invite-email-placeholder` | **new.** Owner view, empty bar: `Name or email` |
| `sharing-screen-invite-email-no-match` | **new.** Bar `Anna Kowalska`; the card holds only the no-match line |
| `sharing-screen-invited-email` | **re-rendered.** The placeholder only |
| `sharing-screen-invited-email-confirm` | **re-rendered.** The placeholder only |
| `sharing-screen-invite-email-cap-note` | **re-rendered.** The placeholder only |

- **The re-renders changed only the placeholder.** In each of the six files, the changed pixels fall inside x 37.7–186.7
  pt, y 191.3–206.7 (y 302.3–317.7 on `-cap-note`, under its pinned note). That box is the old text's.
- **Step 2's other four scenes are unchanged.** `-invite-email`, `-names`, `-long` and `-limit` show a typed value, so
  they re-render byte-identical.
- **Step 2's log still describes these images**, and this log supersedes its placeholder.
- **Not re-rendered, by the user's choice:**
  - task 28's `sharing-screen-invited`;
  - the lost harness's `sharing-screen-invite-header` and `-header-scrolled`.

  All three keep `Start typing a name`, as records of the older design.

## What the images settle

### The placeholder

- **Text:** `Name or email`, in `textMuted` 17, the style every placeholder uses.
- **It is also the field's accessibility label.** That replaces the shared `Name` message, whose comment is "A person's
  name: the label of a field or a value on screen."
- **Width:** 111 pt, against 246 pt of room at 390, 258 at 402 and 231 at 375. The message's comment, "Fits about 22
  characters (20 in Cyrillic) beside the Invite button", still holds.
  - The English is 13 characters.
  - Plausible translations are 15–17: German `Name oder E-Mail`, Polish `Imię lub e-mail`. Those are guesses; the
    translation run decides.
- **Rejected:** `Start typing a name or email` is 28 characters, over the room the comment promises.

### The no-match line

- **Text:** `No one found. If they're not on ShoppingLoop yet, type their email address.` It uses a straight apostrophe, as
  `CAP_NOTE`'s `can't` does.
- **The wording avoids "isn't on ShoppingLoop".** An empty answer doesn't prove the person has no account:
  - `search_users_by_name` drops the list's members and anyone already invited, when it is given `listId`;
  - it matches names only (`%query%`), so the person may have signed up under another name.
- **Look:**
  - the line sits alone in the suggestion card: same place, margins and shadow, absolute, 58 under the bar's top;
  - text 15/20, padded 12 at top and bottom and 15 at the sides, so one line is 44, a suggestion row's height;
  - it takes 2 lines at all three sizes, so the card is 66 tall.
- **It is not pressable and has no role.** VoiceOver reads it as static text when focused. It is not announced, as
  suggestions aren't announced today.
- **Colour:** `text`, not `textSecondary`.
  - By night, at 375×667, the moon glows through the card's blur behind the end of line 2. There `textSecondary`
    measured 3.99, under AA; `text` measures 7.68.
  - At 15 pt and two lines, it still reads as a message, not a name row (17 pt, one line, with an avatar).
- **When it shows** (step 4 builds this):
  - the name search answered `[]` for the **current** trimmed query;
  - the query is 3+ characters (`MIN_QUERY_LENGTH`) and holds no `@`;
  - nothing is selected.
- **When it never shows:**
  - while the debounce or the search is pending;
  - on a failed search: `searchUsers` returns `users: null` on error and `[]` on an empty answer;
  - for a query holding `@`, because the user is already typing an address, and once `isEmailAddress` passes, the
    address row takes the card.

### The address row, lowercased (no image)

The field keeps `autoCapitalize="words"`, for names, so iOS types `Anna.kowalska@…`. The address row shows and selects
the trimmed address lowercased. The database lowercases anyway (`invite_by_email`'s `lower(trim(p_email))`), so this
only stops the row from showing a capital.

## Measures (`measure=1`)

| | 390×844 (inset 47) | 402×874 (62) | 375×667 (20) |
|---|---|---|---|
| placeholder width / room | 111 / 246 | 111 / 258 | 111 / 231 |
| no-match lines (widest / room) | 2 (308.9 / 318) | 2 (308.9 / 330) | 2 (295.1 / 303) |
| suggestion card top–bottom | 230–296 | 245–311 | 203–269 |

- At 375, line 1 breaks before `ShoppingLoop`; at 390 and 402, after it.
- Every render reports `"clipped":[]`.

## AA contrast (rendered fills)

**Method:**
- For each line, I find its glyphs' x extent from the pixels within 40 of the ink.
- Across that extent, in 6-pt windows, the background is the pixel farthest from the ink.
- The table gives the worst window.

| text | 390 Day / Night | 402 Day / Night | 375 Day / Night |
|---|---|---|---|
| no-match line, `text` (drawn) | 11.42 / 11.08 | 11.42 / 11.08 | 11.42 / **7.68** |
| no-match line, `textSecondary` (rejected) | 5.48 / 5.76 | 5.48 / 5.76 | 5.48 / **3.99** |

**The placeholder is unchanged:** it uses the same `textMuted` on the same bar as `Start typing a name`, measuring 3.49
by day and 7.61 by night. That is today's placeholder style, not a new finding.

## Final copy and a11y labels (step 4 asserts these verbatim)

- **Placeholder:** `Name or email`. Keep the existing comment, "Placeholder of the field … Fits about 22 characters
  (20 in Cyrillic) beside the Invite button."
- **Field accessibility label:** `Name or email`.
- **No-match line:** `No one found. If they're not on ShoppingLoop yet, type their email address.`
  - Its comment should say when it shows (a name search found nobody).
  - `ShoppingLoop` is never translated.
- **The address row** shows the address lowercased. Its visible text and label are otherwise step 2's.

## Verification

- **New and task 47 scenes:** all 9 render `"clipped":[]` in both themes.
- **Before the copy**, the 33 scenes with an image in `ai/ux/primary/` (66 files) re-rendered byte-identical to those
  files. That covers step 2's uncommitted images.
- **Calibration:** the 7 scenes (14 files) are byte-identical to step 2's calibration renders. `calib-sharing*` were
  rendered at 402×874, inset 62.
- **After `placeholder` moved into `SHARING`:**
  - only the 3 scenes above changed, inside the placeholder's box;
  - the 2 new scenes are byte-identical to the renders the user reviewed;
  - the 10 copied files `cmp` equal to those renders.
- **App code:** `npm run typecheck` is clean, and nothing under `src/` or `supabase/` changed.

## Problems hit

- **The first contrast sample read 1.86** at x 362–364, y 292. That was the hill, outside the card's rounded corner, so
  sampling was restricted to the text's area.
- **The generic `lines()` measure counts padding as a line.** The `noMatch` measure subtracts the 24 pt of padding
  instead.
- **Claude Code's safety check refused a zsh-only loop** (`${(f)…}`, `${#arr}`) as a possible removal. The command
  deleted nothing; I re-ran it in plain syntax.

## KB candidates

- **`phone-is-the-product`'s stale records.**
  - These still show the bar's old placeholder, `Start typing a name`: task 28's `sharing-screen-invited*`, and the
    lost harness's `sharing-screen-invite-header` and `-header-scrolled`.
  - The design is now `Name or email`, and the app moves to it in step 4.
  - Step 2's `sharing-screen-invited-email*` and `-cap-note` were re-rendered and are current.
- **Text on a floating card near the hill can fail AA where the sun or moon shows through its blur.**
  - The suggestion card hangs over the hill's edge.
  - At 375×667 by night, `textSecondary` measured 3.99 over the moon's glow.
  - Check a card's text against the rendered fills at the smallest phone, not the token pair alone.
- **Why the no-match line says "No one found", not "isn't on ShoppingLoop".**
  - The search drops members and anyone already invited, and matches names only.
  - Step 4's code comment is likely enough; listed in case the librarian sees an entry's worth.
