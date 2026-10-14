# Step 5 — implementation log (2026-10-14): the layout pass, on web at the iPhone 13's size

Spec: [description-step-5.md](description-step-5.md). Decisions D1–D14: [description-step-1.md](description-step-1.md).

**Commit.** The user committed the step as `d151e7f` *29-i18n-5*. It holds the code, the catalogs, the review
rounds and the screenshots. This log was written afterwards, on the user's request at the start of step 6, from
the session's records. It is uncommitted. `/librarian deposit 29` was not run (step 7).

## The user's overrides

- **2026-10-14:** "Do not use simulator. Use web for the checking, adjust the screen size to match the phone
  screen size."
- **The plan proposed 402×874** (iPhone 18 Pro) and was rejected: "Screen size: it should look fine on iphone 13".
  So every check ran in Chromium through Playwright, at a **390×844** CSS-px viewport, against the local stack:
  - 390×844 is the iPhone 13's points;
  - it is also the mockups' size;
  - the iPhone 13 is the user's registered dev device.
- **Consequences:**
  - No Maestro flow was built.
  - No phone has been checked for languages: the result is *signed off on web at 390×844*, not on iOS.
  - The spec's "iPhone 18 Pro simulator" and [phone-is-the-product](../../kb/entries/phone-is-the-product.md)'s
    simulator rule were set aside for this step, by the user.

## Web's limits, as they bore on the result

- **Fonts are the same, the renderer is not.** Nunito Sans and Source Serif 4 load through `expo-font` from the
  same `@expo-google-fonts` files. Chromium's shaping can still differ from CoreText by a pixel or two. So the
  audit also reports **tight** text, and the tight list below is owed a look on a phone.
- **react-native-web has no `adjustsFontSizeToFit`.** `numberOfLines={1}` renders as `text-overflow: ellipsis`.
  A font-scaling fix (spec rule 2) would be invisible here, so none was used.
- **No safe-area insets on web.** Headers sit higher. Widths match, and widths are what decide fit.
- **Device scale.** The CDP `Emulation.setDeviceMetricsOverride` with `deviceScaleFactor: 2` was reset by
  `page.screenshot`, so the shots are 1× (390×844 PNGs). This was accepted.

## How the pass ran

- **The states:** step 2's table plus `lists-create`, **36 states** in all. They were reached in English by
  accessible names, as maya3 (most), a fresh `i18n-s5-3@example.com` (Set name, empty Lists) and the limit
  testers `i18n-s5-1/2` (at-limit, full list).
- **One `browser_run_code_unsafe` per state group (g1–g7):**
  - it loops `en` then all 21 other catalogs;
  - for each one: `window.__setDevLocale(<catalog>)` (`src/i18n/devLink.ts`), wait, screenshot, audit;
  - then back to `device`.
- **States whose text lives in React state** (sign-in error, list-full banner, Sharing's offline refusal) were
  re-triggered per locale, by position-based selectors, after the switch.
- **Coverage lines:** remove `lists:<uid>` from `localStorage`, reload, and abort keyset continuations
  (`or=`) with `page.route`.
- **Offline:** `context.setOffline`.
- **The limit states** came from a scratch copy of `.maestro/seed.mjs`:
  - 99 lists, plus "Owned 100" with 1,000 items;
  - 50 lists shared in from `i18n-s5-2`;
  - binned afterwards.
- **Scripts:**
  - the scripts live in `.playwright-mcp/step5/` (gitignored), because the MCP's `filename` option accepts
    only workspace roots;
  - shots were written to the session scratchpad first and copied into the repo at the end (see Problems).

### The layout audit (`.playwright-mcp/step5/audit.js`)

- **What it does:** it is injected into the page and defines `window.__layoutAudit()`. For every outermost RNW
  `<Text>` (`dir="auto"`) on the visible screen it records:
  - the DOM path, the rect and the line rects;
  - the line count;
  - the slack in its box.

  React Navigation's hidden screens underneath are skipped: they are `aria-hidden` and off-screen.
- **Kinds:**
  - **cut:** ellipsis or line clamp with `scrollWidth > clientWidth` or `scrollHeight > clientHeight`;
  - **spill:** text leaves its nearest pressable ancestor (button, radio, link, checkbox, switch, tab) by more
    than 1 px;
  - **wrap / wrap-long:** more lines than the same path has in `en`;
  - **overlap:** two unrelated text leaves intersect;
  - **offscreen:** a right edge past 390;
  - **tight:** a one-letter probe would no longer fit. The first metric, ≥ 95% of the box, gave false positives
    and was replaced;
  - **drawing:** text within 6 px of the decorative SVG shapes (sun, birds; shapes < 150 px, outside buttons).
    Text below the shape's centre is skipped: the Sharing heading's "sun glow" hit was hidden behind the hill;
  - **controls:** offscreen, overlap and crowding, with gaps tracked up to 80 px. These were added after the
    first version missed the List-detail Share pill running off screen;
  - **placeholder width:** the text input's placeholder against its box.
- **`window.__layoutDiff(en, other)`** reports only what English does not already do, so structural quirks
  cancel out.
- **Capacity:** the room was measured in the page with canvas `measureText` and the real faces: Nunito Sans
  400/500/600 and Source Serif 4. This gave each tight control's capacity in characters, Latin and Cyrillic.

### Review

- **The four long catalogs:** I viewed `de`, `fi`, `hu` and `pseudo` shot by shot.
- **The other 17:** as contact sheets (PIL, scratchpad `sheet.py`).
- **Every audit finding** was read per state.
- **Cross-check:** a scratch pass of `scripts/translate/icu.mjs` → `lengthHint` listed every overrun against
  the comments' hints, with no API call.

## Defects found, and their fixes

**All fixes are rule 1** (a shorter translation), plus one code change the user chose (the small `RolePicker`).
**No rule-2 or rule-3 layout change was made.** English renders the same: the first-pass and final English shots
differ only in data that changed between passes, and in gradient dithering.

**How rule 1 was applied:**
1. Each tight message's comment hint was set to the measured capacity, with a separate Cyrillic figure. These
   are comment-only edits: `npm run i18n:extract` changes only `#.` lines, and the IDs and translations stay.
2. Each language's failing messages were `--force`d with a note (below).

| state(s) | locales | what | fix, and the hint now |
|---|---|---|---|
| `lists` and the other Lists states | de pt-PT cs sk sl ru uk bg; it sr touched the buttons | title "My Lists" wrapped to 2 lines (226 px at 40 px serif; de 245, uk 227, bg 313) | `RootNavigator.tsx` + `ListsScreen.tsx`: "fits about 10 characters (9 in Cyrillic), so a plain 'Lists' is fine" |
| `lists-bin`, `list-detail` | fr bg hu be ru sr uk | "Show deleted" ran into the birds/sun (birds start x 249 on Lists, 230 on List detail) | `ShowDeletedToggle.tsx` (×2): "Fits about 17 characters (14 in Cyrillic): a drawing of the sun and birds sits to its right." |
| `list-detail` | fi pseudo es fr pl cs sk sr-Cyrl sr-Latn be ru uk bg (tight: it hr) | To Do sort face "To Do First" cut with … (97 px at 15.5) | `SortButtons.tsx`: "Fits about 11 characters (10 in Cyrillic) … anything longer is cut off." Forced: "To Do First" in fr es fi pl cs sk hr sr-Cyrl be ru uk bg, and its pair "To Do Last" in the same locales except fi and hr. |
| `list-detail` header | pl be ru uk bg | Rename + Share pills pushed Share off-screen (ru 276–406), and Back touched + | `ListDetailScreen.tsx`: joint hint "together about 19 characters (16 in Cyrillic)" |
| `blocked-people*`, Account and Notifications buttons | 13 languages | "Blocked people" title cut | ×4 comments: "Fits about 15 characters (13 in Cyrillic): the screen's title is set large." |
| `account-auto` | fi es it sl | Appearance "Auto" segment cut (80 px at 17) | "Fits about 8 characters" |
| `account-auto` | es fr pt-PT | "Sign out of all devices" cut (262 px) | "Fits about 30 characters." |
| `account-auto` | ru | "Blocked people" button cut 266 > 262 | with the title above |
| `account-edit-name` | de pt-PT fi pl be | "Save name" cut | "about 11" |
| `account-sign-out-confirm` | de fr es pt-PT fi hu be | "Yes, sign out everywhere" cut | "Fits about 20 characters (16 in Cyrillic)." |
| `account-delete-confirm` | fr it pt-PT be ru uk bg | "Yes, delete my account" cut | the same hint |
| `notifications-block-confirm` | be ru | "Block" cut | `NotificationsScreen.tsx`: "about 12 characters (11 in Cyrillic)" |
| `sharing` | bg (tight pt-PT) | invite placeholder "Start typing a name" clipped 235 > 198 | `UserAutocomplete.tsx`: "Fits about 22 characters (20 in Cyrillic) beside the Invite button." |
| `sharing-invited` | sr-Cyrl (3 lines) | "Invited {age}" wrapped to 3 lines beside the role badge | `SharingScreen.tsx`: "Keep it to about 14 characters before the age: it sits beside a role badge." 2 lines elsewhere were accepted. |
| `sharing*` member rows | it es be bg (tight fi sv ru) | member-row `RolePicker` (compact, 84 px segments) "Owner" cut | "Fits about 9 characters (8 in Cyrillic): one of three equal segments." Forced: Owner in es it be bg, Writer in sv fi. |
| `sharing-picked`, `sharing-offline` | fi pseudo es it sv nb cs sk sl hr sr be ru uk bg | small invite `RolePicker` (53 px segments at 15.5) cut, overlapping | **the user's decision** ("Short words for small one"): see below |

**The small `RolePicker` (`src/components/RolePicker.tsx`).**
- **Before:** the small picker and the member rows shared one message per role, so a word that fitted a member
  row was cut in the small picker.
- **Now:**
  - `size === 'small'` picks its own `t({ context: 'short', … })` messages, hinted "Fits about 6 characters (5
    in Cyrillic) … A short word; abbreviate with a period only if the language has none.";
  - member rows keep the full words;
  - English reads the same in both, so its rendering is unchanged.
- **Three new message IDs.** `scripts/translate/po.test.ts`'s context count went 5 → 8. That is the only edit to
  an existing suite.

### Translation runs

The user ran both batches in their own terminal. Outputs were `tee`d to `/tmp/translate-s5-*.txt`.

| batch | what | cost |
|---|---|---|
| round 1, `.playwright-mcp/step5/step5-translate.sh` | 19 runs, one per locale, each `--force`ing that locale's failing IDs with a note, plus the 3 new short role names everywhere | $0.83 |
| round 1 review | `--review --message` over the 20 changed IDs × 19 locales (38 requests): review round 3 | $1.02 |
| round 2, `step5-fixes.sh` | 5 single-message fixes, each with its own note: de and hu "Blocked people" (`PT8soR`), hu "Yes, sign out everywhere" (`eU-GxK`), be "Rename" (`2wxgft`), sl short "Writer" (`cjFHI9`, 55 of 53 px) | $0.20 |
| round 2 review | the 4 IDs in de/hu/be/sl (8 requests): review round 4 | $0.20 |
| **total** | | **$2.25** |

**Restored from step 4 without an API call** (`restore.mjs`, `writeTranslations` from HEAD):
- **pl "Udostępnij" and ru "Поделиться" (Share):** round 1 had made them "Wyślij" (Send) and "Передать"
  (Transfer). The step-4 words now fit beside the shorter Rename.
- **sv member-row "Redigerare" (Writer):** round 1 had made it "Redig."; the full word fits.

### The review's flags

**Round 3 flagged 28.**
- **Fixed 4:** in round 2.
- **Restored 2:** pl and ru Share.
- **Kept 22:**
  - **The "Yes, …" confirm buttons** (es, fi, be, ru, uk, bg) dropped "everywhere", "Yes" or "my account".
    The sentence just above each button says what it does.
  - **The To Do sort labels** (pl, sk, hr, sr-Cyrl, ru, uk, bg) now name the group shown first (e.g. "Не
    куплено"/"Куплено", not bought/bought). They no longer say "first", and neither does the "Date" button beside
    them. VoiceOver still reads the full "To do first".
  - **ru "Изменить" and uk "Змінити"** for Rename, both meaning Edit or Change. In the list header the only
    thing that button changes is the name.
  - **hu "Törölt elemek"** (Deleted items) for "Show deleted": a generic word that also covers lists.

**Round 4 flagged 3, all kept** for the same reasons:
- hu "Igen, kijelentkezem";
- be "Змяніць";
- be "Так, выйсці".

### The user's hand edits (each overwritten by a later `--force` of its ID)

- **ru `NMVMEI` "To Do First" → "Активные"** (was the kept "Не куплено"). It fits: 73 of 97 px. Its pair "To Do
  Last" stays "Куплено"; I offered to change it, and there was no answer.
- **be `LtI9AS` "Owner" (member row) → "Уладальнік".**
  - Round 1 had made it "Гаспадар" to fit, and the review didn't flag it.
  - The step-4 word "Уладальнік" is the one the be catalog uses everywhere else.
  - **The user accepted the cut:** "Уладальнік" is **cut to "Уладаль…" on every Sharing member row** (91 px
    needed, 84 available). The audit reports it, and `fixes/sharing-member-roles.png` shows it.
  - The small picker's short form is still "Гасп.", which abbreviates the old word. I offered "Улад."; there was
    no answer.

## Pseudo-only and tight

**Pseudo only.** Every real language fits these. They are recorded, not fixed: pseudo can't be shortened, and no
fix would leave English untouched.
- the To Do sort face (2 px over);
- all three small-picker options;
- the Blocked people title (10 px over);
- both "Yes, …" confirm buttons on Account.

**Tight.** These fit on web with less than one letter to spare, so check them first on a real phone:
- member-row roles: fi "Muokkaus", sv "Redigerare", ru "Владелец"/"Редактор", uk and bg "Редактор";
- the small picker: pl "Edytor", hr "Uredn.";
- it "Prima da fare";
- the uk titles "Спільний доступ" and "Обліковий запис" (within one letter of 350 px);
- the ru List detail header (173 of 174 px);
- hu "Név mentése";
- the fr and sr delete confirms.

**Accepted, not defects.** In each case the card or line grows and nothing is cut:
- card headings wrap to two lines: "Check your email" in fi hu fr it pt-PT pl bg pseudo;
- the Sign in subtitle goes to 3 lines in es fr pt-PT be uk;
- the sign-in error banner goes to 2 lines in cs sk be uk;
- the Lists no-matches hint wraps;
- the fr bin sentence wraps;
- "Invited …" is on 2 lines;
- the be remove-confirm has a 1 px descender spill;
- tight but fitting on the add bar: it "Le mie liste" and sr "Моје листе", 218 of 226 px.

## Spec §4 and §5

- **§5:** a fresh context with `locale: 'de-DE'`, signed out, opens in German.
  See [web-de-DE-sign-in.png](screenshots/step-5/web-de-DE-sign-in.png).
- **§4, through its web equivalent.** On web, expo-localization's `getLocales()` reads `navigator.languages`, so
  `addInitScript` overrode it in fresh contexts:

  | `navigator.languages` | result |
  |---|---|
  | `['ja','pl']` | Polish |
  | `['ja']` | English |
  | `['sr-Latn']` | Serbian Latin |
  | `['sr']` | Serbian Cyrillic |

- **Owed to a phone session, not done:**
  - Settings → ShoppingLoop → Language;
  - `-AppleLanguages` through `simctl launch`;
  - which language the Sign in with Apple button follows, which doesn't render on web.

## Problems hit

- **Metro's ⚡ reload badge appeared in screenshots.** Its watcher reacts to any PNG written inside the project.
  So every shot went to the scratchpad and was copied into `ai/tasks/…/screenshots/step-5/` only at the end. The
  first pass's sign-in shots were lost to this and re-shot; their audits were valid.
- **The MCP's `filename` option refuses paths outside the workspace roots.** The scripts moved to
  `.playwright-mcp/step5/`. `page.addScriptTag({ path })` and `page.screenshot({ path })` take any path.
- **The first "tight" metric over-reported.** It was replaced by a one-letter probe.
- **The sun-glow false positive and the missed off-screen pill:** see the audit kinds above.
- **The scroll-to-end helper** scrolled a decorative layer on Account. That shot was dropped and `scrollTop` reset,
  which is why the step has 36 states, not 37.
- **Apostrophes in hint comments** ("screen's", "list's") inside single-quoted strings. Those strings became
  double-quoted. Typecheck is clean.
- **The Account driver matched "Cancel" exactly,** but the name editor's button is "Cancel editing name". Fixed
  with `/^Cancel/`.
- **Blocking Priya also declined her pending invitation, and unblocking doesn't restore a declined one.** A new
  invitation ("Lake trip") was seeded for the Notifications states.
- **The web dev server was killed between sessions twice.** It was restarted each time.

## Verification

- **The user's sign-off:**
  - 36 comparison sheets, `screenshots/step-5/sheets/<state>.png`, columns `en | de | fi | hu | pseudo`, grouped
    by screen;
  - full-size shots in `step-5/{en,de,fi,hu,pseudo}/`;
  - 12 before/after strips for the other 17 languages in `step-5/fixes/`.

  The user committed the step after the be "Уладальнік" edit.
- **The final audit:** no cut, spill, wrap, overlap or off-screen text in any real language across 36 states × 22
  catalogs. The exception is be "Уладальнік", accepted by the user.
- **Tests and checks:**
  - `npx jest`: 49 suites, 1,163 tests pass;
  - `npm run typecheck` is clean;
  - `npm run i18n:check` passes;
  - `git diff --stat 42ed80b -- '*.test.*'` shows only `po.test.ts`;
  - `npm run kb:audit` shows the same 6 failing entries as at `42ed80b`, checked in a worktree:
    account-deletion-forces-signed-out-and-clears-twice, apple-revoke-leaves-an-email-less-returning-sheet,
    queries-go-through-a11y-labels, screens-take-navigation-props, session-revoked-write-redirects and
    session-still-valid-guards-writes.
- **Browser console:** only failures caused on purpose:

  | what | count |
  |---|---|
  | 403 on code verify (wrong-code attempts) | 66 |
  | 400 on `add_item` (adds to the full list) | 44 |
  | aborted requests (coverage lines) | 78 |
  | offline errors | 53 |

  There were no Lingui or polyfill messages.

## State left

- **Local database:**
  - new accounts `i18n-s5-1`, `-2` and `-3@example.com` ("Empty Tester S5"); the 150 seeded lists are binned;
  - maya3 has two extra declined invitations from Priya, "Beach day" and "Lake trip";
  - Milk is not done, Pharmacy and Grove are restored, and Appearance is back to Day.
- **Services:** web server, Supabase and Docker were left running into step 6.
- **Paths:**
  - `.playwright-mcp/step5/` holds the drivers, the audit and the batches;
  - `/tmp/translate-s5-*.txt` will not survive a reboot; its numbers are above.

## KB candidates

| entry | change |
|---|---|
| phone-is-the-product | Task 29's languages were signed off **on web**, in Chromium at the iPhone 13's 390×844, through `de`, `fi`, `hu` and `pseudo` plus the other 17 by sheet, by the user's override of the simulator rule (2026-10-14). They are **unverified on any phone**. Fix order held: a shorter translation first; no layout code changed. The tight list in this log is the first thing to check on a phone. |
| theme-reaches-native-surfaces | **Not checked:** which language Apple's button follows under a per-app language. Owed to a phone session. |
| maestro-drives-the-native-ui | **No flows built** for languages. The web switch is `window.__setDevLocale('<catalog>'|'device')` (`src/i18n/devLink.ts`, dev only). `-AppleLanguages` through `simctl launch` is untested. |
| new: length hints carry measured capacity | A message on a tight control carries "Fits about N characters (M in Cyrillic)" in its comment, measured from the control's px room with the real faces. The model obeys it. A hint edit is comment-only (`i18n:extract`, translations kept); a re-translation is `--force <id> --note`. Rule 1 (a shorter translation) comes before any layout change. |
| new: one English word, two rooms → `context: 'short'` | `RolePicker`'s small invite picker has its own `context: 'short'` role messages (about 6 characters, period abbreviations allowed), and member rows keep full words (about 9). English reads the same in both. |
| new: hand edits a `--force` would overwrite | ru `NMVMEI` "Активные", be `LtI9AS` "Уладальнік" (knowingly cut to "Уладаль…" on Sharing member rows, 91 px of 84). Any `--force` of those IDs in those locales undoes the user's choice. |
| new: web layout audit | `.playwright-mcp/step5/audit.js` (`__layoutAudit`, `__layoutDiff(en, other)`): cut, spill, wrap, overlap, offscreen, tight (one-letter probe), drawing, control crowding. It diffs each locale against `en` in the same state. It is gitignored scratch, so a later layout pass would rebuild or recover it. |
| environment | react-native-web has no `adjustsFontSizeToFit`, and `numberOfLines={1}` renders an ellipsis, so font-scaling fixes cannot be seen on web. Metro's watcher shows its ⚡ badge in shots after any PNG write inside the project, so shoot to a scratch dir and copy at the end. Playwright MCP's `filename` accepts only workspace roots (`.playwright-mcp/` is gitignored and allowed). |
| scope-boundaries / review | Accepted translation trade-offs: "Yes, …" confirm buttons may drop "Yes", "everywhere" or "my account" (the sentence above says it); To Do sort labels name the group shown first. |
