# Step 6 — Rule 1: helpers and render blocks

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 5.**

The first half of Rule 1: nested helpers leave their functions, and long JSX blocks become components.
Stateful handlers are steps 7 and 8. `supabase/functions` is step 9.

## Helpers

About 35 of the 87 named nested functions touch no setter or ref. Each becomes a module-level
function, taking what it captured as parameters. The checker lists them. The groups:

**Pure geometry and parsing:** `smooth`'s `at` and `n` (`Landscape`), `hillEdge`'s `at` (`Horizon`),
`land` (`HorizonFooter`), `contrastRatio`'s `luminance` (`bands`), `sunEvents`' `event` (`sun`),
`byClock`'s `at` (`resolveTheme`), `isCursors`' `cursor` (`listCache`), `readStream`'s `text`,
`cardOf`'s `named`, `localIso`'s `pad` (`chatApi`), both `reread`s (`reloadPages`).

**Closure state, so maybe not.** `createSseParser`'s `dispatch`, `line`, `take` (`sse`) close over the
parser's mutable buffer: that is allowance A1, and they stay. Check `readStream`'s `cancel` and
`listenForDevLocaleLinks`' `handle` the same way, and record each one kept in the allow-list with its
reason.

**Text helpers.** `roleName` (`ConfirmCard`), `roleLead` (`NotificationsScreen`), `roleBadge`,
`inviteAs`, `setRoleOf` (`SharingScreen`), `noticeFor` (`SignInScreen`) capture only `t` from
`useLingui()`. At module level, take `t` from `@lingui/core/macro`, as
[searchCopy.ts](../../../src/lib/searchCopy.ts) and `ListsScreen` already do.

- **The calling component keeps its `useLingui()` call**, or it stops re-rendering when the language
  changes ([lingui-message-conventions](../../kb/entries/lingui-message-conventions.md)).
- `message`, `comment` and `context` stay byte for byte. The message id hashes the first and last, and
  the translating model obeys the second. Gate item 3 catches a slip.
- Keep each `switch` whole. A message is never assembled from fragments.

## Render blocks

Every JSX block over 10 lines nested in a component. Line numbers are at `301db77`:

| file | block | lines |
|---|---|---|
| `src/screens/NotificationsScreen.tsx:304` | `renderCard` | 182 |
| `src/screens/SharingScreen.tsx:417` | `.map` | 108 |
| `src/screens/SharingScreen.tsx:553` | `.map` | 69 |
| `src/screens/ChatScreen.tsx:313` | render lambda | 59 |
| `src/screens/SharingScreen.tsx:255` | `confirm` | 35 |
| `src/screens/BlockedPeopleScreen.tsx:165` | `renderCard` | 30 |
| `src/components/SegmentedPicker.tsx:54` | `.map` | 28 |
| `src/components/ConfirmCard.tsx:153` | render lambda | 28 |
| `src/components/UserAutocomplete.tsx:113` | `.map` | 26 |
| `src/components/SortButtons.tsx:48` | `.map` | 20 |
| `src/components/Landscape.tsx:134` | `.map` | 13 |
| `src/components/HorizonFooter.tsx:77` | `.map` | 13 |
| `src/screens/ChatScreen.tsx:171` | `.map` | 11 |
| `src/screens/AccountScreen.tsx:521` | `.map` | 11 |

Each becomes a component in a child folder (Layout), named for what it shows: `NotificationCard`, not
`Row`. `NotificationsScreen`'s `renderCard` holds several card shapes, and it may want a component per
shape: decide from the code, and say which in the log.

What changes when a function becomes a component:

- **It no longer sees the parent's scope.** Everything it read arrives as a prop, handlers included.
  Its props go in its `types.ts`, its styles in its `styles.ts`, and it calls `useStyles()` and
  `useLingui()` itself. If it renders text and the parent has no other reason for `useLingui()`, the
  parent's call may go. Otherwise leave it.
- **Keep the `key` on the same element, and the accessibility props exactly as they are.** Tests
  reach everything through labels ([queries-go-through-a11y-labels](../../kb/entries/queries-go-through-a11y-labels.md)).
- **Defined at module level, it keeps its identity across renders**, so a text field inside never
  remounts. A component defined inside another would lose focus on every keystroke, which is one
  reason Rule 1 forbids it.
- Add no `memo`. Rendering stays as it was (D8).

## Files

Every file in the two lists, and each new child folder.

## Verification

1. The gate. Item 3 expects `#:` changes only, for messages that moved with their block.
2. `npm run rules:check` shows Rule 1's helper and render-block counts at 0, apart from allow-list
   entries with a real reason.
3. The suites of the touched screens pass with **no change to a test**. A changed test here means
   a changed behaviour.
4. On web, call `__setDevLocale` from the page on a screen with a hoisted text helper, and confirm the
   text updates without a reload ([languages-are-checked-on-web](../../kb/entries/languages-are-checked-on-web.md)).
   That is the one thing no suite covers.
5. In the browser at 390×844, shoot Notifications (each card shape), Sharing, Blocked people and the
   chat, before and after. Only these screens: they are the ones this step changed.
