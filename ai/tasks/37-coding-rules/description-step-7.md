# Step 7 — Rule 1: screen hooks

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 6.**

Each of the nine screens gets `src/screens/<Screen>/use<Screen>.ts`, holding its state, refs, effects
and handlers. Its `index.tsx` keeps only what Rule 1 allows a screen: `useStyles()`, `useTheme()`,
`useLingui()`, `useSafeAreaInsets()`, the hook call, and JSX.

Do them smallest first, one commit each, so a regression has one screen to blame.

| order | screen | lines at `fa88e98` | `useState` | `useRef` | effects | `useCallback` | `useMemo` |
|---|---|---|---|---|---|---|---|
| 1 | `SetNameScreen` | 155 | 4 | 2 | 2 | 0 | 0 |
| 2 | `BlockedPeopleScreen` | 319 | 8 | 5 | 1 | 0 | 0 |
| 3 | `SignInScreen` | 376 | 7 | 0 | 1 | 0 | 0 |
| 4 | `ListsScreen` | 484 | 6 | 0 | 1 | 4 | 3 |
| 5 | `ChatScreen` | 557 | 4 | 3 | 1 | 0 | 0 |
| 6 | `NotificationsScreen` | 690 | 10 | 9 | 3 | 0 | 0 |
| 7 | `ListDetailScreen` | 697 | 9 | 0 | 4 | 5 | 4 |
| 8 | `AccountScreen` | 765 | 17 | 3 | 0 | 0 | 0 |
| 9 | `SharingScreen` | 811 | 13 | 0 | 2 | 1 | 0 |

(Line numbers and counts predate step 6, which shrinks some of these.)

Two components join them, by the same pattern: `AddBar` gets `useAddBar` for `change` and `submit`, and
`ItemRow` gets `useItemRow` for its multi-statement JSX lambda. Neither has a suite of its own, but
the list screens' suites exercise both.

## The shape

```ts
export function useSetNameScreen({ navigation }: Props) {
  // the lifted statements, in their original order
  return { name, error, pending, editName, submit };
}
```

- **It takes `navigation` and `route` from the screen's props.** Never `useNavigation()`: tests stub
  those props ([screens-take-navigation-props](../../kb/entries/screens-take-navigation-props.md)).
- **It returns one flat object.** No JSX in a hook: JSX is a component, and it stays in `index.tsx`
  or a child.
- It calls `useLingui()` itself if it builds text. The screen keeps its own call for the text in its
  JSX.
- Its helper types go in the folder's `types.ts`.

## What can go wrong

The lift itself is safe: a hook's body runs where the component's did. These are the ways to break it.

- **Effect order.** Effects run in declaration order across the component and its hooks. Lift
  everything, with nothing left behind in the component and nothing re-sequenced, and the order holds.
- **Memoised rows.** `ItemRow` and `ListRow` are `memo`, so that a tick on one row re-renders that row
  alone, and `ListsScreen` and `ListDetailScreen` hand them `useCallback` handlers. Pass those same
  functions through. Never
  wrap one in the JSX (`onOpen={(id) => screen.open(id)}`), and never pass the hook's whole result to
  a row: a fresh object every render defeats `memo`, silently.
- **Early returns.** `AccountScreen.tsx:79` (`if (state.status !== 'signedIn') return null;`) and
  `SetNameScreen.tsx:55` sit after their hooks, and the handlers below them rely on the narrowing.
  The hook has to run before the guard, and every hook must still run on every render. Keep the
  guards in `index.tsx`, and have the hook cope with the wider type without changing what renders or
  when. Do not add a wrapper component to get the narrowing back: that changes the tree.
- **`useStyles()` stays first in the component**, before any early return.
- **A hook whose `useEffect` reads a value now derived in the JSX.** Move the derivation up with it,
  and keep its position relative to the effects.

## KB

Most re-pointing here goes from `src/screens/<Screen>/index.tsx` to `use<Screen>.ts`. Props named in
`verify:` lines (`'disabled={pending || pendingEverywhere}'`) stay in the JSX, so they stay in
`index.tsx`. Keep each check asserting what it asserted.

## Files

Each of the nine folders gains `use<Screen>.ts`. `src/components/AddBar/useAddBar.ts`,
`src/components/ItemRow/useItemRow.ts`.

## Verification

1. The gate, after each screen.
2. **Each screen's suite passes unedited.** They render the screen and drive it through labels, so the
   hook is invisible to them. A test that needs changing here means the behaviour changed: fix the
   hook, not the test. Add no hook-level tests.
3. `npm run rules:check` shows no `useState`, `useRef`, `useEffect`, `useLayoutEffect`, `useCallback`,
   `useMemo` or `useReducer` in `src/screens/*/index.tsx`.
4. `git grep -n 'useNavigation(' -- src/screens` prints nothing.
5. **In the browser at 390×844, per screen, against local.** Read `.env`'s
   `EXPO_PUBLIC_SUPABASE_TARGET` first. Take the sign-in code from Mailpit. Drive each flow the
   screen owns: its happy path, one refusal, and one background change.

   | screen | drive |
   |---|---|
   | `SignInScreen` | send a code, a wrong code, resend cooldown |
   | `SetNameScreen` | a too-short name, then a good one |
   | `ListsScreen` | add, rename, bin, restore, search, sort, "Show deleted", scroll past a page |
   | `ListDetailScreen` | the same for items, and check and uncheck |
   | `SharingScreen` | search, invite, change a role, remove, leave |
   | `NotificationsScreen` | accept, decline, a reload while open |
   | `BlockedPeopleScreen` | unblock |
   | `AccountScreen` | rename, theme, sign out, the delete card opens and cancels (no deleting) |
   | `ChatScreen` | turn on, send, stop. `CHAT_PROVIDER=fake` is free: `docs/chat-eval.md` |

   Compare with shots taken at the start of the step, for each screen as it is finished.
6. When all nine are done, ask the owner whether they want a simulator pass, since the phone is the
   product and web is only a stand-in for it. Do not boot one unasked.
