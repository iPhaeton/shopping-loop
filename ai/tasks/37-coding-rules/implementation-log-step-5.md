# Step 5 — implementation log: Rules 3 and 4, hooks and components

Date: 2026-11-06. Spec: [description-step-5.md](description-step-5.md). Branch `refactor/coding-rules`, on
top of `b45cc33` (the owner's commit of step 4). Nothing committed.

User requests and answers, verbatim, in order:

1. "Implement step 5"
2. The plan approved as written. Decisions 5 and 7, and the KB section's last note, depart from it, after it was approved.

## What was done

- 41 allow-list entries are gone: 7 `rule3-hook`, 30 `rule4`, and 4 `rule1-state` (decision 8). 522 entries become
  481, 518 baseline become 477. Three entries stay `baseline` and change file only: `AssistantCard.toggle`,
  `AssistantConsent.pressTurnOn`, `Entry.body`. `--report` has no `rule3-hook` and no `rule4` row.
- Seven hooks each in their own `use<Name>.ts`, and seven context objects in a `context.ts` beside them: six
  providers and `Backdrop`. `themedStyles` in `src/state/ThemeContext/themedStyles.ts`. Context defaults unchanged.
- 30 components moved. 17 icons to `src/components/icons/<Name>.tsx` behind a barrel `index.ts`. Eight to
  `src/components/<Name>/`: `AccountLocale`, `ThemedStatusBar`, `ListsForSignedInUser`, `SkyFill`, `ScreenSky`,
  `HillEdge`, `SwitchTrack`, `Separator`. Five to child folders: `Horizon/CelestialGraphic`,
  `AccountScreen/AssistantCard`, `AccountScreen/AssistantConsent`, `ChatScreen/Intro`, `ChatScreen/Entry`. `Separator`
  was two identical copies, so 31 declarations became 30 (D14).
- 124 import statements re-pointed, and the 11 mocks of the spec. No checker change. `rules:check` still cannot see
  import cycles: the owner was offered that after step 3 and has not asked for it.
- `AccountScreen/types.ts`, `ChatScreen/types.ts`, `Sky/styles.ts` emptied out and are deleted, as is
  `icons/index.tsx`.
- `.po`: 9 messages in 22 catalogs, 198 `#:` lines each way (6 `Intro`, 3 `AssistantCard`). No `messages.ts` changed.
- `ai/ux/source/mock.js:34`'s comment names `src/components/icons/`.
- 61 new source files and this log, 131 changed, 4 deleted.

One throwaway script from the parsed tree (`apply-step5.cjs`, in the scratchpad). It worked in memory and wrote only
once every step had found its exact text. Then every new component read by hand.

## Decisions: where this departs from the description

1. **`AccountLocale` moved too: 30 components, not the table's 29.** Step 1's log says so. It goes to
   `src/components/AccountLocale/`, with `ThemedStatusBar` and `ListsForSignedInUser`.
2. **`theme-tokens-only`'s `StyleSheet.create` clause is not the literal `*.ts` of the spec.** The owner approved this
   in the plan. Read literally the spec breaks twice: `--include='*.ts'` alone stops reading `.tsx`, so a call added
   to a component passes, and it fails at once on the comment at `src/theme/index.ts:7`. The clause is now
   `grep -rlE '^[^*/]*StyleSheet\.create' src --include='*.ts' --include='*.tsx'`, expecting only `themedStyles.ts`.
   It reads every file and skips a line only when `*` or `/` comes before the text, which is what a comment line
   looks like. Verification 11 shows a bare reference is seen, not only a call.
3. **`useFillStyles` became `useStyles`** in `SkyFill/styles.ts`: the layout names the block that, and it was the one
   exception. The plan raised it. Three lines. `--report` would not have asked for it.
4. **A child reads styles it shares with its parent through a second hook.** The spec says shared ones stay with the
   parent and are imported, and one `styles.ts` has one `useStyles`, so `AssistantCard`, `Intro` and `Entry` each
   `import { useStyles as useParentStyles } from '../styles'` and read `parentStyles.x`. That is the only text in the
   moved JSX that changed.
   - `AssistantCard` reads seven from the parent: `card`, `nameRow`, `pressed`, `nameText`, `label`, `value`,
     `confirmText`. It takes `assistantCard`, `assistantNote`, `assistantError`.
   - `Entry` reads `replyText`, `quiet`. It takes 11. `Intro` reads `replyText`. It takes 3.
   - `replyText` stays in `ChatScreen/styles.ts` though `ChatScreen` does not read it: it is shared by two children.
     One child importing the other's `styles.ts` would be worse.
5. **Five comments reworded, not the plan's four.** The fifth is in a suite, `src/state/ChatContext/index.test.tsx:766`,
   found by the plan's own search. Each would have become false. `ChatContext`, `ListsContext`, `NotificationsContext`
   and that suite named `App.tsx` as where `ListsForSignedInUser` is. `src/theme/index.ts:6` named
   `ThemeContext/index.tsx`, and names the folder. Two were rewrapped. The other `App.tsx` comments stay true:
   `StagingMarker` and `SortProvider` are still there, and `App.tsx` still mounts what the suites' wrappers copy.
6. **Two `{@link}`s now name a constant out of scope,** left as they are: `{@link STARS}` in `SkyFill/constants.ts`
   and `{@link SUN_LIFT}` in `CelestialGraphic/constants.ts`. The text stays true, it is only no longer a live link,
   and an import for a comment's sake would be worse.
7. **Four seeded accounts, not the plan's two.** See Problems.
8. **The four `rule1-state` entries went because a child folder is not a screen, not because the code improved.**
   `SCREEN_OR_PROVIDER` matches `src/screens/<Name>/index.tsx` only, and Rule 1 lets other components keep simple
   local state. `AssistantCard` and `AssistantConsent` still hold their `useState`s and their named functions.

## For the steps ahead

- **Step 6.**
  - The render block listed at `src/screens/ChatScreen.tsx:313` is `Entry.body`, now in
    `src/screens/ChatScreen/Entry/index.tsx`. The table's line numbers are older still.
  - A block that becomes a component and shares styles with its parent follows decision 4.
  - **The local database now has rows for verification 5**, listed below, and `invitation_accepted` and
    `invitation_declined` cards only. "Each card shape" still needs a `list_invitation` row, with a
    `list_invitations` row of its own and `notifications_check` satisfied.
  - **A blocked actor's notifications are hidden** by `my_notifications`. Never seed one account as both.
- **Step 7.** `AssistantCard.toggle` and `AssistantConsent.pressTurnOn` are `rule1-named` baseline entries in child
  folders, and the step's Files list names neither. They need `useAssistantCard.ts` and `useAssistantConsent.ts`, or a
  reason.
- **Every step.**
  - **`index` no longer exports a hook,** so a stale `import` of one is a type error. Only a `jest.mock` string can go
    stale, which is what verification 3's `git grep` reads.
  - **Do not leave a page open while a script writes the tree.** Hot reload runs the half-written state and logs
    real-looking errors: see Problems. Judge the console from a fresh load after the last write.
  - **Read the saved HTML, not only the hash.** A hash is happy to match two empty pages: see Problems. The capture
    server (`capture5.cjs`) saves each page, so a difference has text to diff.
  - The navigator keeps earlier screens in the DOM, so one screen's change moves the hash of those stacked on it.
  - `App.tsx` has no suite. Only the browser proves its wiring.
  - The browser tool's `filename` reads only inside the workspace. Pass the script as `code`.
  - `cycles.cjs` run from the scratchpad needs `NODE_PATH=$PWD/node_modules`. A crash there is no result.

## Problems hit

- **The first seed hid the very rows it added.** The same two accounts were both notification actors and blocked, and
  `my_notifications` drops a blocked actor's rows, so Notifications stayed on its empty state. The control still
  passed: both passes matched, on an empty page. Reading the saved HTML caught it. Two more accounts took the blocks,
  and both control passes were rerun.
- **Real-looking errors in the console:** `themedStyles is not a function` and `useSession must be used inside a
  <SessionProvider>`, from `AccountLocale`. Not explained away on sight. They fall at 487 s on the page's clock, 5 s
  after the files were written at about 482 s, with the page still open and hot reloading a tree written one file at a
  time. The reload at 488 s was clean, and every later load logged neither. Verification 5 listens for errors on
  fresh loads, and heard none.
- A full Jest run competing with `kb:audit` and Metro failed 11 tests in 7 suites, 10 of them timeouts. The eleventh,
  in `pseudo.test.tsx`, could not find `Email address`, in the test after one that timed out. All seven suites passed
  alone, one at a time, 190 tests, so noise by the gate's rule. The final run is in verification 1.
- `compare5.cjs` first flagged `Entry`: its own cleaning ate the blank line after `parentStyles`. Fixed in the script,
  not waved through. Then the only difference left was `Separator`.
- `cycles.cjs` crashed on `require('typescript')` from the scratchpad, which reads as a scan unless looked at.
- `echo ======` in zsh is `=cmd` expansion and cut two read-only commands short. A `grep` pattern over `{0,255}` is refused.
- A search by text finds dead KB entries too. I edited superseded `optimistic-list-writes`, and the audit's `superseded` row
  showed it. Check `status:` before editing an entry.
- `coding-rules` is at its budget of 120 lines and gained two facts. One sentence on `baseline` got shorter to pay for it.

## Verification

1. The gate, on the final tree:
   - `npm run typecheck`: 0.
   - `npx jest --silent`: 76 suites, 1,761 tests, none lost. 1,760 pass. One timed out, in `ListDetailScreen`. That suite
     passes alone, 77 tests, and so does the named test: noise by the gate's rule. This run came after the last code
     edit, with the planted edits of verification 5 restored and Metro stopped.
   - `npm run i18n:check`: 0. Both of the gate's `git diff` commands print nothing.
   - `npm run kb:audit`: 98 entries, 0 errors, 33 warnings. `npm run kb:check`: 0 errors, 0 warnings.
   - `npm run rules:check`: 0 to fix, 477 baseline, 481 listed.
   - `npx expo export --platform web`: builds.
2. `--report`: no `rule3-hook` and no `rule4` row. `rule1-state` 211, from 215.
3. `git grep --untracked -nE "jest\.mock\('[^']*Context'" -- 'src/*'` prints nothing. Planted back on a copy, a stale
   mock is found.
4. No test lost. 14 suites changed, 41 lines in and 32 out, and the only line that is not an import or a `jest.mock`
   is decision 5's comment.
5. **Browser, 390×844, Day and Night: Account, Blocked people, Lists, Groceries, Notifications, Chat's opening card.
   One script, four passes: two on `HEAD`, two after.**
   - **`#root`'s HTML: SHA-256 identical on all 12 pages, in all 4 passes.** `lists-night` is `e234c04a`, step 4's hash.
   - **The pages are not empty.** Notifications shows Ana and Ben, Blocked people Cara and Dan, each with one
     `Separator` between its two rows. Chat shows `Try asking`.
   - **It reacts, with the changes found in the saved HTML, not inferred.** `CEL_R` 26 gave `r="26"` on Lists. `SwitchTrack`
     `width: 37` changed its class on Account. `Separator` `height: 11` changed a tag on Blocked people. `Intro`
     `paddingTop: 15` changed its class on Chat. Restored, the second `after` pass gave the baseline again.
   - **Night is the missing-provider test:** `useTheme` falls back to Day without complaint. All six Night pages match.
   - **`AccountLocale`, which no hash can see:** with the saved `locale` set to `pl` in the database and the cached
     session, a reload sends `PUT /auth/v1/user` with `{"locale":"en"}`, and the database reads `en`. The same on `HEAD`.
   - **`ListsForSignedInUser`:** sign out reaches the sign-in screen. Signing back in with a Mailpit code brings the
     lists back, and Lists hashes `e234c04a`.
   - The served bundle holds `src/state/ThemeContext/useTheme.ts`, `src/components/icons/TrashIcon.tsx` and the like.
   - No page error and no `console.error` on any load after the last write.
   - **Not reachable in a browser:** `Entry` needs a sent message, `HillEdge` a keyboard, and `ThemedStatusBar` does
     nothing on web. They rest on verifications 6 and 7. `ChatScreen`'s suite renders the first two.
6. **Moved code is unchanged.** Every module-level declaration at `HEAD` against the tree, keyed by text and ignoring
   `export`, `Props` renames, `parentStyles` and `useStyles`: 675 and 674, the one gone being `Separator`'s second copy.
   All 322 style blocks identical, compared one by one, so the splits lost none.
7. Comments: all 1,994 at `HEAD` against the tree, whitespace aside. Five lost, five gained: decision 5. It cannot see a
   comment in the wrong file, so every comment naming a moved thing, or `above` and `below` in a moved file, was read.
8. Import cycles, the graph under `src/` and `App.tsx`, `import type` and suites counted: 374 files, 0 groups.
   `git grep --untracked -nE "from '\./(index|use)" -- 'src/*/constants.ts' 'src/*/types.ts' 'src/*/styles.ts'` prints
   nothing. No `src` file but the icon barrel re-exports.
9. `npx tsc --noEmit --noUnusedLocals`: no finding.
10. `node ai/ux/source/tokens.mjs` runs, and `tokens.json` is unchanged.
11. WRITING §5, on a scratchpad copy: six entries pass clean, fail on each of 15 planted breaches, and pass again once
    restored. `theme-tokens-only`'s clause catches a call in a `.tsx`, in a plain `.ts` and in `src/theme`, a bare
    `StyleSheet.create` with no call, and `themedStyles` no longer calling it. It stays quiet on a comment in a `.ts` and
    in a `.tsx`.
12. Load order: `ListsForSignedInUser` takes the providers out of `App.tsx`, so 74 modules load ahead of `src/i18n`, not
    15. Everything they run on import was scanned: nothing reads the locale, `t`, `Intl` or `getLocales`.

Not run, as the task says: simulator, paid chat, translation. No chat message was sent.

Rows this step left in the local database, on top of step 4's:

- Accounts `ana5@example.com` (Ana), `ben5@example.com` (Ben), `cara5@example.com` (Cara), `dan5@example.com` (Dan).
- For `maya3@example.com`: an `invitation_accepted` from Ana and an `invitation_declined` from Ben on Groceries, dated
  three and four days back and already read; Cara and Dan blocked; the assistant turned on.

## KB

- **Changed `verify:`, re-pointed at the file the text moved to:**

  | entry | text | now in |
  |---|---|---|
  | `email-language-is-the-saved-account-locale` | `^  useAccountLocale();` | `src/components/AccountLocale/index.tsx` |
  | `session-revoked-write-redirects` | `onSessionRevoked={() => void signOut('revoked')}` | `src/components/ListsForSignedInUser/index.tsx` |
  | `svg-percent-size-frozen-on-ios` | `onLayout=`, `<Svg width={size.width}…` | `src/components/SkyFill/index.tsx` |
  | `theme-provider-suites-fake-the-clock` | `createContext<ThemeContextValue>`, twice | `src/state/ThemeContext/context.ts` |
  | `theme-tokens-only` | `StyleSheet.create` | decision 2 |

  Every negated clause naming a changed folder, and the `<Pressable` and `<TextInput` loops, were read for the trap of
  steps 3 and 4. None reads less now. The loops pick up `AssistantCard`, which has its role and label.
- **Changed prose:** `coding-rules` (a context object sits in `context.ts`; a sub-component's own styles and constants
  go with it and shared ones stay; `AccountLocale`'s path; `sources:` gains this log), `email-language-is-the-saved-account-locale`
  (title, one paragraph, `sources:`), `session-revoked-write-redirects` (one line, `sources:`),
  `svg-percent-size-frozen-on-ios` (link, `sources:`), `theme-tokens-only` (link), `component-suite-earned-by-owned-logic`
  (`icons.tsx`, stale since step 2).
- **Dates:** no entry changed date. Of the 7 changed, 4 say today already. `session-revoked-write-redirects`,
  `theme-provider-suites-fake-the-clock` and `component-suite-earned-by-owned-logic` keep theirs, as step 2's log says.
- **`optimistic-list-writes` was left alone, against the plan.** It still says `App.tsx` wraps the provider, which is no
  longer exact, but its status is `superseded`: a dead entry stays on disk as it was, and points at its replacement. The
  plan listed it from a text search that never read the status. My edit was undone.
- **New:** none.
