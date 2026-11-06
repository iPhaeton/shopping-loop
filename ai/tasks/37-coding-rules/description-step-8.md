# Step 8 — Rule 1: provider hooks

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 7.**

Each provider's body moves into a hook in its folder, leaving a thin wrapper. This is the same lift
as step 7, but on the code where timing is the behaviour, so it comes last and gets its own step
(D9). Smallest first, one commit each.

| order | provider | to | lines at `301db77` | named nested | `useCallback` | `useRef` | effects |
|---|---|---|---|---|---|---|---|
| 1 | `SortProvider` | `useSortValue` | 93 | 0 | 1 | 2 | 1 |
| 2 | `NotificationsProvider` | `useNotificationsValue` | 104 | 2 | 1 | 3 | 3 |
| 3 | `ThemeProvider` | `useThemeValue` | 188 | 0 | 2 | 0 | 4 |
| 4 | `ListsProvider` | `useListsValue` | 462 | 5 | 0 | 11 | 8 |
| 5 | `SessionProvider` | `useSessionValue` | 492 | 5 | 10 | 5 | 2 |
| 6 | `ChatProvider` | `useChatValue` | 704 | 10 | 11 | 13 | 3 |

```tsx
export function SortProvider({ children }: Props) {
  const value = useSortValue();
  return <SortContext.Provider value={value}>{children}</SortContext.Provider>;
}
```

`ThemeProvider` also holds back its children until fonts and the stored preference are in:
`if (preference === null || !(fontsLoaded || fontError)) return null;`. That guard stays in the
provider, so the hook returns what it needs. It also calls `useLingui()`, which must stay reachable
from the render so a language switch re-renders it.

The named functions nested in `useCallback`s (`ChatProvider`'s `done`, `onSaved`, `onAbort`, `nameOf`,
`ignore`, `current`, `finish`, `unsend`, `reopenCards`, `onEvent`) follow Rule 1 like any other:
`nameOf` and `ignore` capture no ref and can hoist; the ones reading `live`, `generation` or `waiters`
are allowance A1 and stay.

## What must not move

These are the timing facts a lift could break. Read each before touching its provider. The code alone
will not tell you they matter.

| provider | read | the fact |
|---|---|---|
| `SessionProvider` | [restored-session-state-waits-for-evidence](../../kb/entries/restored-session-state-waits-for-evidence.md) | `AuthState` stays `loading` until a name-cache read or fetch decides. Setting `signedIn` sooner flashed the full app on every cold start |
| `SessionProvider` | [session-revoked-write-redirects](../../kb/entries/session-revoked-write-redirects.md) | the revoked-session flag and its callers |
| `ListsProvider` | [first-fetch-replaces-list-state](../../kb/entries/first-fetch-replaces-list-state.md) | nothing writes before `status` is `'ready'`, and every dispatch or page fold read back in the same commit sets its refs synchronously |
| `ListsProvider` | [writes-retry-from-an-outbox](../../kb/entries/writes-retry-from-an-outbox.md) | the outbox, the on-disk queue of unsent writes |
| `ListsProvider` | [realtime-is-a-nudge-to-a-per-user-inbox](../../kb/entries/realtime-is-a-nudge-to-a-per-user-inbox.md) | a nudge (a broadcast saying "something changed") answers with the same fetch |
| `ChatProvider` | [chat-runs-as-the-caller-conversation-on-the-device](../../kb/entries/chat-runs-as-the-caller-conversation-on-the-device.md) | the conversation lives in memory, on the device |

A ref written and read in one commit is why D8 forbids re-sequencing. `useHydration`, `useOutbox`,
`usePaging`, `useListWrites` and the other hooks in `src/state/` already sit in their own files and are
not this step's concern, beyond any Rule 2 or 5 work already done.

## KB

`ChatContext`'s entries assert absences in a named file (`! grep -q 'useReducer(' …`). A check for
something's absence passes trivially if the file it names no longer holds the code. Re-point these
with care: after this step they must name `useChatValue.ts`, not `index.tsx`. 
`account-deletion-forces-signed-out-and-clears-twice`'s `verify:` extracts the `deleteAccount` `useCallback` from the session provider's file and
checks the order of its lines, so it re-points at `useSessionValue.ts` and keeps every step.

## Files

Each of the six folders gains its hook.

## Verification

1. The gate, after each provider.
2. `src/state/*/index.test.tsx` pass **unedited**.
3. `npm run rules:check` shows no named function and none of the listed hooks in a provider's
   `index.tsx`, and the allow-list holds no baseline Rule 1 entry under `src/`.
4. Every `verify:` naming `ChatContext`, `SessionContext` or `ListsContext` names the hook file where
   the code now lives. Confirm by negative-testing two of them on a scratchpad copy (WRITING §5).
5. In the browser at 390×844, against local:
   - sign in, reload, and watch for a flash of the app before the name resolves;
   - sign out, and sign out everywhere from a second browser, so the first is redirected on its next
     write and the write is kept for the next sign-in;
   - go offline, add an item, come back, and see it saved once;
   - with a second browser on the same list, change an item and see the first update on its own;
   - in Auto, Day and Night, confirm the theme applies with no remount (a half-typed draft survives);
   - one chat turn with a confirmation card, on `CHAT_PROVIDER=fake`.
6. Ask the owner again about a simulator pass, if step 7's answer left it open.
