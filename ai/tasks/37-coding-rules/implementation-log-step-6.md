# Step 6 — implementation log: Rule 1, helpers and render blocks

Date: 2026-11-06. Spec: [description-step-6.md](description-step-6.md). Branch `refactor/coding-rules`, on
top of `8da2691` (the owner's commit of step 5). Nothing committed.

User requests and answers, verbatim, in order:

1. "Implement step 6"
2. To "restart the stack on the fake provider?": "Restart on fake (Recommended)"
3. To how to treat `reloadPages`' `reread`: "Hoist it, lists in and out (Recommended)"
4. The plan approved as written.
5. "Continue", while the full Jest run was going.

## What was done

- **Allow-list:** 36 entries gone, 14 `rule1-render` and 22 `rule1-named`. 4 more swap `baseline` for a reason.
  481 listed become 445, 477 baseline become 437. `--report` has no `rule1-render` row, and `rule1-named` under `src`
  falls from 119 to 97.
- **22 helpers at module level.** `smooth`'s `at`, `n` (`Landscape`); `hillEdge`'s `at` (`Horizon`); `land`
  (`HorizonFooter`); `luminance` (`bands`); `event` (`sun`); `at` (`resolveTheme`); `cursor` (`listCache`); `text`, `named`,
  `pad` (`chatApi`); `rereadLists`, `rereadItems` (`reloadPages`); `handle` (`devLink`); `appearanceLabel` (`AccountScreen`);
  `noticeFor` (`SignInScreen`); `roleName` (`ConfirmCard`); `inviteAs` (`SharingScreen`); `roleBadge`
  (`SharingScreen/helpers.ts`); `setRoleOf` (`MemberCard`); `roleLead`, `held` (`NotificationCard`). `displayNameFor` and
  `sentence` were module-level already and moved with their block, as did `SortButtons`' `labelFor`, `describe`, `off`.
- **4 kept, each with a written reason:** `createSseParser`'s `dispatch`, `line`, `take` close over the parser's mutable
  state. `readStream`'s `cancel` is added to and removed from the signal's listeners, so it must be one function closing
  over `reader`. `handle` was checked the same way and moved: it reads only a parameter.
- **14 render blocks, 13 new components.** `NotificationsScreen/NotificationCard`, `BlockedPeopleScreen/BlockedPersonCard`,
  `SharingScreen/MemberCard`, `SharingScreen/InvitationCard`, `src/components/DangerConfirm`, `ChatScreen/Entry/EntryBody`,
  `ConfirmCard/Outcome`, `SegmentedPicker/Segment`, `SortButtons/SortButton`, `UserAutocomplete/Suggestion`,
  `AccountScreen/SiteLink`, `Landscape/RimGradient`, `HorizonFooter/RimGradient`. `ChatScreen.map` needed none: decision 3.
- `.po`: 70 messages in 22 catalogs, 1,540 `#:` lines each way. No `messages.ts` changed.
- 37 new source files and this log, 57 changed (22 of them `.po`). No suite changed. No checker change.

One throwaway script (`apply-step6.cjs`, in the scratchpad) copied blocks by line range, each range checked against an
anchor, so translator comments were never retyped. It worked in memory and wrote only once every step had found its text.
Then every new component was read by hand.

## Decisions: where this departs from the description

1. **`reloadPages`' `reread` is not pure.** The step lists it under pure helpers, but it reassigned the enclosing `let
   lists`. The owner chose to hoist it. `rereadItems` takes `lists`, reassigns its own parameter as before, and returns it,
   or `null` where it returned `false`. The caller holds `live` and `bin`. The result is unchanged: `items/pageLoaded` only
   touches `list.id`'s row (`updateList`), and on failure `replace` overwrites that row either way. So a failed `bin`
   leaving `lists` unfolded, instead of half folded, ends the same. It is the one hoist that is not a pure move, and the
   one comment reworded, since `false` became `null`.
2. **Two helpers beyond the step's groups, `appearanceLabel` and `held`.** They touch no setter or ref. The step's "about
   35" also counts handlers (`openList`, `toggle`, `onDeleteCardLayout`), which go with their screens in step 7, and
   provider functions, which step 8 names.
3. **`ChatScreen.map` needed no component.** Step 5 made it `<Entry>`, and it was one line over the limit.
4. **The 10-line limit reaches the call site.** A `.map` around an element with seven props, one per line, is 11 lines. So
   `NotificationCard`, `MemberCard`, `InvitationCard`, `Entry` and `Segment` take their shared props from one object built
   in the parent: `card`, `memberCard`, `invitationCard`, `entryProps`, `segment`. None of those children is `memo`.
5. **A prop keeps the name of the value it replaces** (`setConfirmingRemoveUserId`, `run`, `answer`, `navigation`), not the
   `on…` of older props, so the moved lines stay byte-identical (D8). Destructuring keeps the body's names: `{ notification:
   n, … }`, `{ sortKey: key, … }` (`key` is reserved), `{ index: i, … }`.
6. **`NotificationCard` is one component, not one per shape.** Every shape shares `body` and the values derived above it,
   and they differ by two conditions. Splitting would have passed all of that as props.
7. **`DangerConfirm` is in `src/components/`, though only Sharing uses it.** The Layout rule: two parents, `MemberCard` and
   `InvitationCard`, even with both in one folder. `roleBadge` has the same two users, so `SharingScreen/helpers.ts`.
8. **The two `RimGradient`s stay apart,** nearly identical, by D14. Merging them is the owner's to ask for.
9. **`useLingui();` moved into `SortButton`** with its comment and the text it re-renders for, as the step allows. The
   parent has no text left.
10. **`ConfirmCard`'s `ending ?` became `outcome ?`.** `ending` was null exactly when `outcome` was absent, so the
    IIFE's first line went. `Entry` became `Entry(props)`, since it only passes them on.
11. **Measurement comments at the head of `NotificationsScreen/styles.ts` and `BlockedPeopleScreen/styles.ts` moved to the
    cards' `styles.ts`,** where most of what they measure now is. Text unchanged.
12. **The step cites `ListsScreen` for module-level `t`, which takes only `plural` from there.** `SortButtons` was the real
    precedent. Five files now hold a module-level `t` and `const { t } = useLingui()` together, which none did. The
    project's Babel, run in memory first, compiles the helper to the global `i18n._`, leaves the component on the hook's
    function, and gives the same ids.
13. **Two KB clauses changed text, not only path:** decision in KB below.
14. **The browser pass covers more than the step's four screens.** Its list predates the small blocks: Account, Lists,
    Groceries and Sign in draw them too.

## For the steps ahead

- **Step 7.**
  - The objects of decision 4 exist only for the line limit. A hook's flat result can feed them. Its warning about
    whole-result objects is about `ItemRow` and `ListRow`, which are `memo`; these children are not.
  - Keep decision 5's prop names when `answer`, `run`, `unblock` and the setters move into hooks, or the children's lines
    change for nothing.
  - `now` stays one value per screen render, passed down. `Date.now()` in a child would change when ages are measured.
  - Its line counts predate this step. `AssistantCard.toggle` and `AssistantConsent.pressTurnOn` still need their hooks.
  - **`Entry` and `ConfirmCard` are reachable in a browser on the fake provider,** which step 5 said they were not.
- **Step 8.** `requestCode`, `verifyCode`, `signInWithGoogle` and `signInWithApple` read nothing from the provider, and a
  hook's function that closes over nothing is a `rule1-named` breach, so they will need hoisting too. Its text names only
  `ChatProvider`'s.
- **Every step.**
  - **The local stack is now on the fake provider, with the owner's key gone from it.** It held a real Anthropic key and no
    `CHAT_PROVIDER`, so a browser message would have been a paid call. Read `docker inspect` before any chat message: see
    [chat-eval-is-the-owners-paid-run](../../kb/entries/chat-eval-is-the-owners-paid-run.md). The owner re-enters the key
    for a paid run, from `docs/chat-eval.md` section 1.
  - **The fake provider spends the daily allowance.** `CHAT_FAKE_COST_USD` defaults to $0.01 a model call against a $0.25
    limit, so 25 calls end the day's chat. `delete from public.ai_usage` for the account, zero-token rows only.
  - **A fake card needs its ids read first:** `{ "fake": [list_lists, list_members, the waiting call], "say": …, "then": … }`
    in one message. `then` keeps the reply deterministic, where the default prints JSON.
  - **Width 390 cannot show rounding in `hillEdge`.** Its scale is exactly 3.9, so its points carry one decimal. A rounding
    change needs another width.
  - **A planted change can be a no-op.** Find each on its own element: the navigator keeps Lists under every screen, so one
    change there moves every hash and proves nothing about the rest.
  - **Count what a comparison read.** See Problems.
  - `HillEdge` and `ThemedStatusBar` remain unseen in a browser.

## Problems hit

- **The second control pass died on `You've used today's assistant allowance`,** with a console error and a timeout. Two
  walks had spent 25 fake calls. The row in `ai_usage` showed 0 tokens and $0.25. The reset clears zero-token rows for that
  account before each theme, so a real call's row would survive it.
- **`withdraw_invitation` deletes the row,** so the first reset, a status update, could not undo it. It re-inserts.
- **The comment comparison first read 1,338 comments where step 5 read 1,994,** because it took trivia only from each
  node's start. "None lost" from that would have meant little. Rewritten to walk every token: 2,024, suites included.
- **Two plants showed as missed, and neither was the app.** My tracing parser treated `<path>` as having no closing tag, so
  nesting after an icon slipped, which hid `Outcome`. And `Horizon`'s `toFixed(1)` was a no-op at 390 wide. Fixed the parser,
  and planted `y + 1`, which every hill path showed.
- **The script left two slips:** `HorizonFooter/RimGradient` two spaces too deep (its block sat deeper than `Landscape`'s),
  and one long line in `reloadPages`. Found reading the files.
- `AccountScreen` kept `Linking`, `Pressable`, `siteUrl` and `i18n`: `--noUnusedLocals` found them.
- `echo =====` in zsh cut a read short again, hiding `InvitationCard` until reread. Use `printf`.
- Two tests timed out in the full run: verification 1.

## Verification

1. The gate, on the final tree:
   - `npm run typecheck`: 0.
   - `npx jest --silent`, Metro stopped: 76 suites, 1,761 tests, none lost. 1,759 pass. Two timed out at 5 s, each the first
     of its kind in its file: `pseudo.test.tsx` "leaves no English on the email step" and `useAccountLocale.test.tsx`
     "replaces a different saved language". Each suite passes alone, 5 and 10 tests: noise by the gate's rule.
   - `npm run i18n:check`: 0. Both of the gate's `git diff` commands print nothing.
   - `npm run kb:audit`: 98 entries, 0 errors, 29 warnings. `npm run kb:check`: 0 errors, 0 warnings.
   - `npm run rules:check`: 0 to fix, 437 baseline, 445 listed.
   - `npx expo export --platform web`: builds.
2. `--report`: no `rule1-render`, and `rule1-named` 97 under `src`. Left: the 4 reasoned, and the rest steps 7 and 8.
3. No test changed: `git diff --stat -- '*.test.*'` prints nothing, and no suite is untracked.
4. **Language switch, `__setDevLocale('pseudo')` and back, no reload.** 9 screens, 27 captures, byte-identical before and
   after; each changes under pseudo and returns to its English hash. Read in the saved pages: `roleLead`, `roleBadge`,
   `setRoleOf` and `inviteAs` (in `aria-label`s), `roleName`, `Outcome`, `SiteLink`, `BlockedPersonCard`.
   `noticeFor`: with `auth.sessions` deleted, a role change came back 403, Sign in showed `You were signed out on another
   device.`, and it switched to pseudo and back. `Ana` stayed `writer`. Signing in with a Mailpit code brought the lists back.
5. **Browser, 390×844, Day and Night, one script, 42 pages a pass, the chat on the fake provider.**
   - `#root`'s HTML: **byte-identical on all 42 pages**, between two passes on `HEAD` and two after, compared with `cmp`.
   - No page error and no `console.error` in any pass. The 403s of verification 4 are that test's own.
   - The served bundle holds `NotificationCard`, `MemberCard`, `DangerConfirm`, `EntryBody`, `Outcome`, `SortButton`,
     `RimGradient`.
   - **The pages are not empty:** every Notifications shape (pending, `You joined`, `Declined`, `No longer available`, an
     accepted one opening and one not, one `Unread` dot) and its Block confirm. Sharing as owner, with the remove and
     withdraw confirms, suggestions and the invite picker, and as member with Leave. Chat's opening card, bubble, reply,
     cards, `Cancelled`, `Not done: a list must keep at least one owner`, `Done`.
   - **It reacts:** 16 plants, one per new component and in `n`, `land` and `Horizon`'s `at`, each found on its own
     element in the saved HTML. The tree was then restored, proved by SHA-256 of every changed file, and the last pass
     gave the baseline again.
   - `CHAT_PROVIDER=fake` read from `docker inspect`, key absent, before the first message.
6. **Moved code.** Every source line at `HEAD` against the tree, whitespace aside. All 173 only at `HEAD` and 532 only in
   the tree were read: imports, signatures, moved `key`s, `parentStyles.`, `confirm(…)` turned into props, new `Props` and
   `styles.ts` scaffolding, the objects of decision 4, `rereadItems`' caller.
7. **Comments:** 2,024 at `HEAD`, 2,030 in the tree, whitespace aside. One reworded (decision 1), six added on new `Props` and
   objects, none lost.
8. Import cycles, `import type` and suites counted: 411 files, 0 groups. The `git grep --untracked` on `constants`, `types`
   and `styles` prints nothing. No `src` file but the icon barrel re-exports. No stale `jest.mock`.
9. `npx tsc --noEmit --noUnusedLocals`: no finding. `node ai/ux/source/tokens.mjs` runs, and `tokens.json` is unchanged.
10. WRITING §5, on a scratchpad copy: 4 entries pass clean, fail on each of 36 planted breaches, and pass once restored. That
    covers every re-pointed clause, the negated `removeMember` one, and both halves of the `<Pressable` loop.
11. **Geometry past 390:** `hillEdge` and `smooth` at `HEAD` against the tree, widths 320 to 1,400, four `dy`: 8,648 paths, none
    differs, 3,888 hill paths with two decimals.
12. `npx jest scripts/translate scripts/code-rules`: 83 pass.

Not run, as the task says: simulator, translation, paid chat. Every chat message went to the fake provider.

**Unverified on a phone:** `RimGradient` now sits as a component inside `<Defs>`. `Defs` renders its children as they are, and
each `Stop` stays a direct child of `LinearGradient`, which is what `extractGradient` reads, so no change is expected, but only
web has shown it. It belongs in the simulator pass step 7 asks the owner about.

Rows this step left in the local database, on top of steps 4 and 5:

- Ana's lists Picnic (Maya a writer), Bakery, Garden and Attic (binned). Ana a writer on Groceries.
- Invitations: to Maya on Bakery (pending), Picnic (accepted), Garden (declined), Attic (pending, so no longer available); to
  Ben on Groceries and Hardware (pending).
- Six notifications for Maya on those, one unread. Ids start `a6`, `b6`, `c6`.
- A fresh session for `maya3@example.com`, from the Mailpit sign-in.

## KB

- **Changed `verify:`:**
  - `queries-go-through-a11y-labels`: 29 clauses. 28 re-point at `MemberCard`, `InvitationCard`, `helpers.ts`,
    `NotificationCard`, `BlockedPersonCard`, `Suggestion` and `Segment`, the negated `removeMember` one included, which would
    otherwise have passed reading nothing. `message: 'Confirm leave list' }),` now ends `})}`, a call argument become a prop.
    `labelFor={appearanceLabel}` became `labelFor={(choice) => appearanceLabel(appearances, choice)}`. Each asserts what it did.
  - `lingui-message-conventions`: `useLingui();` now in `SortButton`.
  - `chat-confirmation-cards-name-only-what-was-read`: "imports nothing from `lib`" also reads `ConfirmCard/Outcome/index.tsx`,
    so it reads as much as it did.
- **Changed prose:** `lingui-message-conventions` (`SortButton`; `sources:`), `coding-rules` (a hoisted helper and
  `helpers.ts`; `sources:`). `coding-rules` stays at 120 lines: its opening note lost a line to pay.
- `queries-go-through-a11y-labels`' prose stays: it says what screens show, and its links still reach them.
- **Dates:** no entry changed date. Three say today already, and `queries-go-through-a11y-labels` keeps `2026-10-19`, as step 2's
  log says for an entry with a pending warning.
- **New:** none. The key in the local stack is already in `chat-eval-is-the-owners-paid-run`.
