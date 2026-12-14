# Step 5 — Rules 3 and 4: hooks and components

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 4.**

## Rule 3 — hooks

Seven hooks live in a component's file. Each moves to its own file. The context object moves to
`context.ts` in the same folder, so the hook and the provider can share it without a cycle.

| hook | from | to | files naming it |
|---|---|---|---|
| `useTheme` | `src/state/ThemeContext/index.tsx` | `…/ThemeContext/useTheme.ts` | 32 |
| `useSession` | `…/SessionContext/index.tsx` | `…/SessionContext/useSession.ts` | 12 |
| `useLists` | `…/ListsContext/index.tsx` | `…/ListsContext/useLists.ts` | 7 |
| `useNotifications` | `…/NotificationsContext/index.tsx` | `…/NotificationsContext/useNotifications.ts` | 5 |
| `useSorts` | `…/SortContext/index.tsx` | `…/SortContext/useSorts.ts` | 4 |
| `useChat` | `…/ChatContext/index.tsx` | `…/ChatContext/useChat.ts` | 3 |
| `useBlurTarget` | `src/components/Backdrop/index.tsx` | `…/Backdrop/useBlurTarget.ts` | 2 |

`themedStyles` is not a hook, but it returns one and calls `useTheme`: it moves to
`src/state/ThemeContext/themedStyles.ts`, and every `styles.ts` re-points at it.
`StyleSheet.create` moves with it, so `theme-tokens-only`'s `verify:` re-points at that file, and its
`--include='*.tsx'` must become `*.ts`.

**The context defaults stay.** `ThemeContext` defaults to the day palette rather than throwing, which
is what lets every screen suite render without a provider.

### The trap: a stale `jest.mock` does not fail

These eleven mocks replace a hook on the provider's module. Once the hook has moved, each still
"works" on `index`, while the consumer imports the real hook, which reads the context's default. The
suite then fails confusingly, or worse, passes for the wrong reason.

```
src/i18n/pseudo.test.tsx:45                     ChatContext           useChat
src/screens/AccountScreen.test.tsx:58           ChatContext           useChat
src/screens/ChatScreen.test.tsx:12              ChatContext           useChat
src/screens/BlockedPeopleScreen.test.tsx:27     NotificationsContext  useNotifications
src/screens/BlockedPeopleScreen.test.tsx:28     SessionContext        useSession
src/screens/ListsScreen.test.tsx:47             NotificationsContext  useNotifications
src/state/ChatContext.test.tsx:26               ListsContext          useLists
src/state/ChatContext.test.tsx:27               NotificationsContext  useNotifications
src/state/ChatContext.test.tsx:28               SessionContext        useSession
src/state/ChatContext.test.tsx:29               SortContext           useSorts
src/state/ChatContext.test.tsx:30               ThemeContext          useTheme
```

(Paths are from `fa88e98`. Step 2 moved these files: use `path-map.json`.) Re-point each at the hook's
file. Also look for suites that import a real provider and spy on it.

## Rule 4 — components

29 extra components in 10 files.

| file | extra components | go to |
|---|---|---|
| `src/components/icons` | 16 besides `TrashIcon` | `src/components/icons/<Name>.tsx` (D11) |
| `src/components/Sky` | `SkyFill`, `ScreenSky` | `src/components/<Name>/`: three and four screens use them |
| `src/screens/AccountScreen` | `AssistantCard`, `AssistantConsent` | child folders |
| `src/screens/ChatScreen` | `Intro`, `Entry` | child folders |
| `App.tsx` | `ThemedStatusBar`, `ListsForSignedInUser` | `src/components/<Name>/` |
| `src/components/Hillside` | `HillEdge` | `src/components/HillEdge/`: `ChatScreen` uses it too |
| `src/components/Horizon` | `CelestialGraphic` | child folder |
| `src/components/ShowDeletedToggle` | `SwitchTrack` | `src/components/SwitchTrack/`: `AccountScreen` uses it too |
| `src/screens/BlockedPeopleScreen`, `NotificationsScreen` | `Separator` | one `src/components/Separator/` (D14) |

`src/components/icons/index.ts` re-exports all 17, `SyncBanner`'s `CloudPuff` included, so
`from './icons'` keeps resolving and no import site changes (D11). The other moved components have no
barrel: whoever imports `SkyFill`, `ScreenSky`, `HillEdge` or `SwitchTrack` re-points. A component's
constants and styles go with it into its folder, and any it shares
with its old parent stay with the parent and are imported.

`src/components/icons.tsx` is cited by `ai/ux/source/mock.js:34`, and the comment needs the new path.

## Files

The tables above, plus the importers of each moved hook.

## Verification

1. The gate.
2. `npm run rules:check` reports 0 for Rules 3 and 4.
3. `git grep -nE "jest\.mock\('[^']*Context'" -- 'src/*'` prints nothing, unless the mock's factory
   really is the provider.
4. No test was deleted or skipped: the count in gate item 2 holds, and
   `git diff --stat` shows no suite losing lines beyond its mock paths.
5. In the browser at 390×844: sign in, Lists, open a list, Account, Notifications, Blocked people. One
   pass, looking for a missing provider (a screen that renders with default context looks plausible
   but is empty).
