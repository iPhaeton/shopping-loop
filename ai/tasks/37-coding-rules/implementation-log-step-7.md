# Step 7 — implementation log: Rule 1, screen hooks

Date: 2026-11-06. Spec: [description-step-7.md](description-step-7.md). Branch `refactor/coding-rules`, on top of `e25ecc3`
(the owner's commit of step 6). Ten commits, one per unit, nothing pushed.

User requests and answers, verbatim, in order:

1. "Implement step 7"
2. To how `renderItem` should land: "Inline lambda (Recommended)"
3. To commits per screen or none: "I commit per screen (Recommended)"
4. The plan approved as written.

## What was done

- **Thirteen hooks, in the step's order, each unit's gate and browser section passed before its commit:** `useSetNameScreen`,
  `useBlockedPeopleScreen`, `useSignInScreen`, `useListsScreen`, `useChatScreen`, `useNotificationsScreen`,
  `useListDetailScreen`, `useAccountScreen` with `useAssistantCard` and `useAssistantConsent`, `useSharingScreen`, then
  `useAddBar` and `useItemRow`.
- **Allow-list:** 161 entries gone (111 `rule1-state`, 46 `rule1-named`, 4 `rule1-lambda`). 445 listed become 284, 437
  baseline become 276. `--report`: no `rule1-lambda` row, `rule1-state` 100, `rule1-named` 51 under `src`, all providers but
  the 4 reasoned.
- 13 `index.tsx` files: 241 lines added, 1,150 removed. 9 messages moved to hooks (22 catalogs, `#:` lines only). No
  `messages.ts` changed. No suite changed. No checker change.

The lifts used throwaway scripts copying blocks by line number, each block checked against an anchor, so translator
comments were never retyped. Hook bodies keep the component's two-space indent, so nothing needed re-indenting but the
four lambdas that became functions.

## Decisions: where this departs from the description

1. **`renderItem` is an inline lambda in `ListsScreen` and `ListDetailScreen`, the owner's choice, and an exception to D8.**
   It held JSX, a hook holds none, and a screen's `index.tsx` calls no `useCallback`: the rules' A4 example is the only form
   that fits. Two `useCallback`s went. They did nothing: without `strictMode`, `FlatList` calls `_renderer` on every render,
   so `VirtualizedList` already got a new `renderItem` each time, and these screens pass a new `ListHeaderComponent` element
   anyway. Render counts are unchanged, verification 6. The two lambdas run 8 and 10 lines; 10 is A4's limit exactly.
2. **The owner chose commits per unit,** as the step asks. Earlier steps left one tree for the owner to commit. Messages read `37-coding-rules-7: <Screen>`.
3. **`AssistantCard` and `AssistantConsent` got hooks,** though the Files list omits them: step 5's log said so.
4. **Four hooks take no argument** (`useSetNameScreen`, `useBlockedPeopleScreen`, `useSignInScreen`, `useAccountScreen`),
   though the step's shape shows `{ navigation }`: only their JSX navigates. `useChatScreen` takes `route` alone and
   `useNotificationsScreen` `navigation` alone, each as an inline `Pick<…>`, which Rule 2 leaves.
5. **What stays in `index.tsx`:** anything reading `styles`, `colors` or `insets`, or building display text or JSX. So no hook
   needs `useTheme`, and `ground`, `hint`, `header`, `slot`, `modeButton`, `empty`, `behindSheet` and the shared-props objects
   stay. The rest moved in order, including derived values only JSX reads (`busy`, `pinned`, `now`). `days` stays too: `plural`
   needs a plain identifier in scope.
6. **`list.id` became `listId` in `submitRename`,** because the hook has no JSX condition narrowing `list`. It is the same value:
   `list` was found by `listId`. The one changed statement in any moved block.
7. **A ref or setter is returned where a one-line JSX lambda uses it** (`cardsTop`, `setSkyHeight`), so the lambda stays
   byte-identical instead of becoming a handler.
8. **`AddBar`'s hook takes the names `AddBar` reads** (`controlledValue`, `submittable`), so its lines moved unchanged.
   `AddBarInput` and `ItemRowInput` are in `types.ts`, with the only two new comments.
9. **The browser check compares `#root`'s HTML rather than shots,** and it drives flows, not just visits: see verification 7.
10. **The sole-owner refusal in the plan's table was not reachable by a click:** the controls are disabled. Sharing's refusal
    is an invitation that lands quietly before `Invite` is pressed, so `run` shows the database's `they have already been
    invited`.
11. **`git grep -n 'useNavigation(' -- src/screens` prints one line, not nothing:** the sentence in `ListsScreen/index.test.tsx`'s
    header comment, there at `e25ecc3`. No code.

## For the steps ahead

- **Step 8.**
  - `requestCode`, `verifyCode`, `signInWithGoogle` and `signInWithApple` need hoisting: step 6's note stands.
  - `useLingui` from the macro works in a `.ts` hook. These are the first files to use it. The provider hooks can too.
  - `verify:` clauses with `&&` inside a quoted string split wrongly under a naive split on ` && `. Two did here.
- **Every step.**
  - **Reset rows with a snapshot, not an undo script.** `pg_dump --data-only --schema=public` once, then restore inside a
    transaction with `set local session_replication_role = replica` and a `truncate` of all nine tables first. Triggers stay
    off, so a restore sends no realtime nudge. `postgres` may set that role here. The same trick seeds rows an account limit
    refuses (`they already own 100 lists`) and makes a change the screen does not hear about.
  - **Start each section cold:** from `favicon.ico` (same origin, no app), restore, clear `localStorage` but the auth token,
    set `theme-preference`, then load.
  - **A long `FlatList` fills in batches, so its page counts only once it stops growing.** Then one spacer still moves: on the
    same code it read `103` at about 1.2 s and `206` after. Compare those pages with `height: \d{3,}px` normalised.
  - **`[auth.rate_limit] email_sent = 2` applies locally.** `docker restart supabase_auth_shopping-list` clears it and keeps
    every row. A section needing an account with no name can make one through the admin API, spending no email.
  - **The local session key is `sb-127-auth-token`.** The browser profile also holds a stale `sb-gvosanjceygakbubjfkv-…` cloud
    one, so a test for "any `auth-token` key" reads signed in when signed out.
  - **Sign in's titles are not headings.** Wait for their text.
  - **An in-page `fetch` dies with the browser offline.** Post captures through `page.request`.
  - **`browser_run_code_unsafe` has no `require`, and echoes the file it runs.** Serve the script and `eval` it from a one-line
    stub to keep it out of the transcript.
  - **Full Jest beside Metro times out a different handful each run** (7, 4, 0, 0, 2, 0, 0, 0, 0 and 4 tests, unit by unit). Every one passed alone.
  - **A plant can be a no-op again:** `PLANT-Detail` went through `error`, but `pinned` is worked out in the hook from the real
    one, so the banner never drew. Check a miss before believing it.

## Problems hit

- **`String.replace` with a string replacement read `$'` in a `verify:` line,** corrupting two entries. `kb:audit` caught it as a
  shell quote error, before any commit. Restored and rerun with a replacer function.
- **Long-list pages differed and held a commit back, twice:** `blocked-page-one-day` (batches) and both
  `notifications-page-one-*` (the spacer). Each was proved on the same code before going on: see above.
- **Night's chat stopped on a `546`** with `CPU time hard limit reached`, the worker reuse
  [chat-eval-is-the-owners-paid-run](../../kb/entries/chat-eval-is-the-owners-paid-run.md) records. Nothing committed. A rerun of
  the same code passed, 28 of 28.
- **The account chain failed three times on my own walker:** a heading wait, the stale cloud key, and `aria-checked`, which
  web does not carry ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)).
- **The first language check proved nothing:** it read the last bracketed text on the page. Rewritten to find the pseudo form of
  "connection".
- Two anchors in `unit7.cjs` were wrong. Each stopped the script before it wrote anything.

## Verification

1. **The gate, after every unit:** `npm run typecheck`, `npx tsc --noEmit --noUnusedLocals`, `npx jest --silent`,
   `npm run i18n:check` and both of the gate's `git diff`s, `npm run kb:audit`, `npm run rules:check`, `npx expo export --platform
   web`. Each timeout passed alone. Final tree, Metro stopped: typecheck and `--noUnusedLocals` clean; 76 suites, 1,761 tests, all pass;
   `i18n:check` 0, both diffs against `e25ecc3` empty; `kb:audit` 99 entries, 0 errors, 25 warnings; `kb:check` 0 and 0; rules 0 to fix,
   276 baseline, 284 listed; export builds; `npx jest scripts/translate scripts/code-rules` 83 pass.
2. **Effect order, mechanically.** Each screen's `use…()` calls in order at `e25ecc3` against `index.tsx` then its hook, nested
   functions excluded: the same on all nine, but for the hook's own `useLingui()` (six screens) and `renderItem`'s `useCallback`
   (two).
3. **No test changed:** `git diff --stat e25ecc3 -- '*.test.*'` prints nothing. No hook-level test.
4. **Rules:** no state hook in any `src/screens/*/index.tsx`.
5. **Moved code,** every line at `e25ecc3` against the tree, whitespace aside. 21 lines only at `e25ecc3`, not imports: the two
   `renderItem` blocks, four lambdas' heads and tails, `renameList(list.id, name)`. 98 only in the tree: signatures, `return`s and
   destructures, `submitRename`, `changeQuery`, `selectUser`, the two types. All read. **Comments:** 2,030 at `e25ecc3`, 2,032 now,
   none lost, the two added being the types' docs.
6. **`memo`, a counter planted in `ListRow` and `ItemRow`, restored after.** The same at `e25ecc3` (twice), after `ListsScreen`, after
   `ListDetailScreen`, after `useItemRow`: load 4, mode switch 0 and 0, search 1, clear 4, open 5, tick 10, untick 10, rename bar 0 and
   0; on 405 items, open 157, tick 304, untick 304, rename bar 0. A plain re-render costs no row. A write costs every row, at
   `e25ecc3` too: see KB.
7. **Browser, 390×844, local database, Day and Night, 220 pages a pass.**
   - **Byte-identical on all 220,** `before1` against `before2`, `after1` and `after2`, compared by a script reading whole files. The
     four `*-page-one` pages have that one spacer normalised, nothing else.
   - **Each unit's sections after its lift:** 24, 12, 14, 32, 28, 24, 44, 64, 34 and 110 pages, none differing.
   - **It drives flows:** add, rename, bin, restore, search, no match, three sorts, Show deleted and past a page, for lists (105) and
     items (405). Check, uncheck, a reader's view, a binned list. Invite, role change, remove, withdraw, leave, a refusal, a nudge.
     Accept, decline, Block and back, a refusal, offline, a nudge reload, page two. Unblock, offline, page two. Chat's bubble, reply,
     Stop, cards, `Cancelled`, `Done`, the switch off, both consent sheets, Turn on. Rename, a taken name, three themes, both confirms
     (no deleting), sign out. The name gate: too short, taken, good. Sign in: wrong code, countdown, start over, resend.
   - **The saved pages hold the states:** `they have already been invited`, `this invitation is no longer open`, `that name is taken`,
     `Token has expired or is invalid`, `You need a connection to answer an invitation.`, `Stopped. Changes made so far are kept.`
   - **Console:** the same nine failed loads a Day pass, all deliberate. No page error, no other `console.error`.
   - **It reacts:** a marker through each of the 13 hooks, each found on its own screen. Restored, 22 of 22 SHA-256 sums.
   - The served bundle holds all 13. `CHAT_PROVIDER=fake`, key absent, read from `docker inspect` before each chat walk.
8. **Language, `__setDevLocale('pseudo')`, no reload.** With the browser offline, four messages built in hooks appear in pseudo:
   `[········Ŷōũ ńēēď à ćōńńēćţĩōń ţō ũńƀĺōćķ śōḿēōńē.········]` and those of `answer`, `run` and `saveName`. Stored in state, the banner keeps
   its language when switched back. Lists and List detail change under pseudo and return to their English bytes.
9. **Import cycles,** `import type` and suites counted: 424 files, 0 groups. `git grep` on `constants` and `types` importing an
   `index` or a hook prints nothing.
10. **WRITING §5, on a scratchpad copy:** 27 breaches, 27 caught, covering every clause re-pointed at a hook and both widened negatives.
    Each entry passes once restored.

**The local database is as found:** a `pg_dump` of `public` after the last pass hashes the same as the one before the first. The seeded
rows, `setname7@example.com` and the 105 `zed…` accounts are gone. Stack still on `CHAT_PROVIDER=fake`, key absent.

Not run, as the task says: translation, paid chat. Simulator: asked of the owner after this step, as verification 6 of the step
requires. `RimGradient` inside `<Defs>`, from step 6, belongs in that pass. The `.env` target is commented out, so web was local.

## KB

- **Changed `verify:`:** `session-revoked-write-redirects` (`SetNameScreen`, `BlockedPeopleScreen`, `NotificationsScreen`, `AccountScreen`,
  `SharingScreen`), `screens-take-navigation-props` (`addListener`), `deletion-is-a-tombstone`, `keyset-paging-in-the-order-shown`,
  `first-fetch-replaces-list-state`, `realtime-is-a-nudge-to-a-per-user-inbox`, `realtime-channel-shared-per-topic`,
  `supabase-client-module-boundary`, `queries-go-through-a11y-labels`. Each re-pointed clause failed where it stood, passes on the hook,
  and asserts what it did.
- **`screens-take-navigation-props`'s two negatives gained `--include='*.ts'`,** as step 2's log warned. They would have passed reading
  nothing in the hooks. Its prose now says a hook takes `navigation` from the screen's props, and its `addListener` link names the hook.
- **Every other negated clause naming these files** reads JSX that stayed: `statusBarSky`, `<SyncBanner`, `'Invite someone'`, `>Deleted</Text>`.
- **`coding-rules`:** `sources:` gains this log.
- `lingui-message-conventions` stays: its rule is about components, and "text already stored in state keeps its language" held.
- **New:** [every-write-re-renders-every-mounted-row](../../kb/entries/every-write-re-renders-every-mounted-row.md), from verification 6:
  `ItemRow`'s doc comment and the one above `toggle` claim a tick re-renders one row, and it re-renders them all, because six of
  `useListWrites`' seven writes depend on `lists`. Left alone here by D8. Written by `kb-writer`, `indexed: false`, linked from
  `writes-retry-from-an-outbox`. Its `verify:` passes on the tree and fails on a copy with `[lists, enqueueOp]` replaced.
- **Dates:** no existing entry changed date, as steps 2 to 6.
