# Step 5 — The app: Chat screen, conversation, consent, Account card, entry points

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. **This step needs step 2** (the signed-off images, strings and a11y labels in its log) **and
step 3** (the protocol without cards). Build to step 2's images. Where a string or a label differs
from step 2's log, the log wins. Step 6 adds the cards.

Read the Expo SDK 57 docs for `expo/fetch` before writing the client
([AGENTS.md](../../../AGENTS.md)).

## Modules

| file | what |
|---|---|
| `src/lib/chatApi.ts` | `streamChat(request, { onEvent, signal })`: the POST, the SSE parse, and refusal classification. The one place that knows the protocol's wire shape |
| `src/lib/sse.ts` | a pure SSE frame parser, for chunks split anywhere |
| `src/state/ChatContext.tsx` | `ChatProvider` and `useChat()`: the conversation, the turn, device actions, the consent gate |
| `src/screens/ChatScreen.tsx` | the screen |
| `src/navigation/navigationRef.ts` | `createNavigationContainerRef()`, passed to `RootNavigator`'s `NavigationContainer`, for `open_screen` |

### `chatApi.ts`

- **The request:** `fetch` from `expo/fetch` (streaming on iOS and Android; check how it behaves on
  web), to `<target url>/functions/v1/chat`.
  - The URL is `supabase.ts`'s own target URL. Export it if it isn't exported.
  - Headers: `Authorization: Bearer <access token>` from `supabase.auth.getSession()`, and `apikey`
    with the target's key.
  - Only `src/lib/supabase.ts` imports supabase-js
    ([supabase-client-module-boundary](../../kb/entries/supabase-client-module-boundary.md)).
- **A refusal before the stream** (a JSON body) is classified the way `resultFor` does.
  - **`sessionRevoked`** is read from the raw text, before `serverMessage`
    ([session-revoked-write-redirects](../../kb/entries/session-revoked-write-redirects.md)).
  - **A 4xx is permanent**, shown through `serverMessage`.
  - **A 5xx or a network failure is retryable**, shown as the offline sentence.
- **In the stream,** an `error` event with code `42501` and the revoked text sets `sessionRevoked`
  the same way.
- **The outcome:** `{ conversation, wrote, usage }` from `done`; or an error with its code; or
  `interrupted` when the stream ended without `done` and without an error. An abort counts as
  interrupted.

### `ChatProvider`

**Mounted inside `ListsForSignedInUser`, beside the lists and notifications providers.** So it exists
only while signed in, and sign-out discards the conversation (D7). It reads `useLists()`,
`useNotifications()`, `useTheme()`, `useSorts()`, `useSession()` and `useLingui()`.

- **State:**
  - `entries`, what the screen draws: user messages, assistant text, working lines, action notes,
    errors, notes. Keep it a list of typed entries: steps 6 and 7 add card entries;
  - `conversation` (opaque, from the last `done`);
  - `phase`: `idle`, `sending` or `streaming` (step 6 adds `awaiting`);
  - `usage`.
- **Operations:**
  - `send(text, openListId)`;
  - `stop()`, which aborts the fetch;
  - `newChat()`.
  `send` and `newChat` are refused while a request is in flight.
- **`context`, built per request:**
  - `locale`, `timeZone`, `now`;
  - `screen`: the route under Chat, from the navigation ref's state;
  - `openList`: from the screen's `listId` param, looked up in `useLists().lists` for its name and
    role;
  - `theme`: the stored preference, not the resolved theme;
  - `listSort`, and `itemSort` for the open list.
- **Before sending: the outbox.**
  - If `useLists().pending > 0`, wait up to 5 s for it to reach 0.
  - If it hasn't, send anyway, and add the note "Some changes on this phone aren't saved yet. The
    assistant can't see them." (inherited point 3).
- **After a turn with `wrote`:** `refresh()` from `useLists()` and `refreshUnread()` from
  `useNotifications()`. The realtime nudge comes too, at most once.
- **Device actions** (step 3's table), applied as each `action` arrives, each adding its note:
  - `set_theme` → `setPreference`.
  - `set_sort` → `setListSort` or `setItemSort`.
  - `open_screen` → `navigationRef.navigate(screen, params)`, where `params` carries
    `{ listId, showDeleted }`.
  - `open_site_page` → `Linking.openURL(siteUrl(page, i18n.locale))`.
  - `sign_out` → `signOut()`.
  - `sign_out_everywhere` → `signOutEverywhere()`, and `delete_account` → `deleteAccount()`, each
    exactly as `AccountScreen`'s confirm runs it, errors included.
    - **At once, with no confirm** (D6, request 3). Step 6 puts a card in front of both.
    - On success the session ends, and the stack swaps.
    - On failure, an error entry shows the message.
  An unknown action name is ignored and logged in dev. An older app can then meet a newer server.
- **A `confirm` event can't arrive before step 6.** If one does, show the generic error and log it
  in dev.
- **Errors, by code:**
  - `consent_required` → the consent sheet.
  - `conversation_outdated` and `conversation_full` → New chat. The old entries stay on screen,
    dimmed, until New chat.
  - `over_quota` → its sentence, with midnight UTC shown in local time.
  - Revoked → `signOut('revoked')`, inline, as the other RPC-calling screens do.
  - Offline → the offline sentence. The unsent text goes back into the composer.
  - `interrupted` → "Stopped. Changes made so far are kept." Then `refresh()`. The `conversation`
    stays the one from before the interrupted turn: the server never sent the new one.
- **Consent (D9):**
  - **On:** `session.user.user_metadata.ai_chat_consent?.version === 1`.
  - **Turn on:** `saveUserMetadata({ ai_chat_consent: { version: 1, at: <now ISO> } })`, never
    `updateUser` directly
    ([user-metadata-writes-are-serialized](../../kb/entries/user-metadata-writes-are-serialized.md)).
  - **Turn off:** `saveUserMetadata({ ai_chat_consent: null })`, and `newChat()`. Check that GoTrue
    really clears the key, and record how.

### `ChatScreen`

Takes navigation props, never `useNavigation()`, and draws its own header, Back included
([screens-take-navigation-props](../../kb/entries/screens-take-navigation-props.md)).

- **The route:** `Chat: { listId?: string } | undefined` in `RootStackParamList`.
- **The screen:** step 2's frame, entries, composer, states and consent sheet, built from existing
  components and theme tokens.
- **Reply text is plain `Text`.** It renders no Markdown, and no link from reply text is tappable.
- **Text written before a tool call** (added 2026-10-29, from step 4's paid runs): a model may write
  text and then call a tool, and `loop.ts` streams it as part of the reply, with a blank line before
  the next call's text. Step 1 saw none; step 4 saw it in 5 of 76 Sonnet 5.5 turns, among them
  English notes to itself in a Russian chat ("Exact match is Celina Test; invite."), and progress
  lines in the chat's language from Haiku ("Najpierw sprawdzę…"). The owner chose to handle it here,
  not in the prompt or the function: on the stream, it is the text that a `status` event follows.
  Decide how the screen shows it (fainter, beside the working line, or not at all), and record why.
- **Accessibility:** every control has a role and a label
  ([queries-go-through-a11y-labels](../../kb/entries/queries-go-through-a11y-labels.md)). A reply that
  finishes streaming is announced once, as a whole, not word by word.
- **Keyboard:** use `useKeyboardReveal` or the existing keyboard handling, matched to step 2's image.
  While the keyboard is up, the header collapses to its row (Back, a small `AI assistant`, New chat)
  over the hill's edge (`chat-screen-keyboard`): the full header left the SE 33 pt of conversation.

### `Lists` and `ListDetail` accept `showDeleted`

- **The routes:** `Lists: { showDeleted?: boolean } | undefined`, and
  `ListDetail: { listId: string; showDeleted?: boolean }`.
- **The screens:** each starts its local `showDeleted` from the param, and follows a later change of
  it. `navigate` to a route already in the stack updates its params instead of mounting it again.
- **Nothing else in the screens changes.**

### Entry points and the production gate

- **The button:** one floating round chat button on every signed-in screen (request 5): Lists, List
  detail, Sharing, Account, Notifications and Blocked people, where step 2's images put it, with the
  chat glyph copied into `icons.tsx` from the harness. On List detail and Sharing, it passes
  `{ listId }`.
  - It hides while the keyboard is up.
  - Each screen's scroll gets a bottom inset of the clearance step 2's log gives, so its last row
    comes out from under the button.
- **`chatAvailable()`** in `supabaseTarget.ts`, beside `onStaging()`: true on the local target and on
  staging, false on production (D8).
  - Entry points render only when it is true.
  - The Account card renders only when it is true.
  - The production task removes the gate.

### The Account card

Step 2's `account-screen-assistant`: the assistant on or off.

- **Turn off** withdraws consent and clears the conversation. No confirm: turning it back on asks
  again.
- **Turn on** opens the consent sheet.

### Strings and server messages

- **Every fixed string is a Lingui message.** That covers the screen, the action notes, the states,
  the consent sheet and the Account card.
  - Write each with the comments step 2's log gives, by
    [lingui-message-conventions](../../kb/entries/lingui-message-conventions.md): `{name}` rules,
    "Fits about N characters", `plural` from `@lingui/core/macro`.
  - Names inside notes are a person's or a list's name as typed, never inflected.
- **`serverMessages.ts`** maps every `chat` code from step 1's `FAILURES` table in `fromEdgeFunction`.
  - Extend `serverMessages.test.ts`'s drift test to read `supabase/functions/chat/protocol.ts`'s
    `FAILURES` too. Keep that constant in `apple.ts`'s exact `const FAILURES = {` … `} as const;`
    shape, so the test can slice it.
  - The stream-only codes (`refused`, `turn_limit`) are mapped the same way.
- **The catalogs:** `npm run i18n:extract`, then `npm run i18n:compile`. English and pseudo only;
  step 9 translates.
  - Run `npm run i18n:check`. If it fails only because the other locales are empty, record that in
    the log: step 9 closes it. Any other failure is this step's.

## Tests

Jest, by a11y labels, with `chatApi` mocked at its module seam.

- **`sse.ts`:**
  - frames split across chunks at every byte position;
  - `: ping` comments ignored;
  - a multi-line `data`.
- **`chatApi.ts`:**
  - each pre-stream status classified;
  - the revoked text, both before and inside the stream;
  - `interrupted` on an early end.
- **`ChatProvider`:**
  - send → stream → `done`, with `refresh` and `refreshUnread` called only when `wrote`;
  - the outbox wait, and its note;
  - each device action calls its context function, `signOutEverywhere` and `deleteAccount` included,
    and each one's failure shows an error entry;
  - an unknown action is ignored;
  - `consent_required` opens the sheet;
  - Turn on and Turn off write metadata through `saveUserMetadata`;
  - outdated and full lead to New chat;
  - over quota;
  - offline keeps the text;
  - revoked → `signOut('revoked')`;
  - sign-out unmounts the conversation.
- **`ChatScreen`:**
  - each of step 2's states renders its strings;
  - Stop aborts;
  - send is disabled when the text is blank.
- **Lists and ListDetail:** the `showDeleted` param starts the bin, and a param change follows.
- **The entry points:** each of the six screens shows the chat button, and it navigates to `Chat`,
  with `{ listId }` from List detail and Sharing.
- **`chatAvailable()`:** for local, staging and production. The entry points and the Account card
  hide on production.

## Verification

1. `npm test` and `npm run typecheck` pass.
2. **On web at 390×844, against the local stack, with `CHAT_PROVIDER=fake`. Free.**
   - Read `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET`, and check for a Metro already on 8081, before
     launching ([supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md)).
   - Use a throwaway account.
   - Drive every state with `{"fake": [...]}` messages:
     - a reply;
     - each device action, including `open_screen` into the bin, `sign_out`, `sign_out_everywhere`
       and `delete_account`. **Throwaway accounts only:** `delete_account` deletes the account it
       runs in;
     - over quota (`CHAT_DAILY_LIMIT_USD=0.02`);
     - outdated (restart the stack with a changed `CHAT_MODEL`);
     - offline (stop the edge runtime container);
     - Stop mid-turn;
     - a write made through the chat appearing on the list's screen.
   - **Screenshot only the changed screens** (Chat, its consent sheet, the entry points, Account),
     beside step 2's images. Note every difference.
3. **One real-model pass, only on the owner's go-ahead.** About eight messages on web, in English and
   Polish: add and tick items, invite someone, change the theme, open a list. Record the cost.
4. **Ask before booting the simulator.** The owner checks the phone in step 10.
5. `npm run kb:audit`. Investigate any failure. Never change code or a check to make one pass.

## After this step

- Write `implementation-log-step-5.md`, with screenshots in `ai/tasks/36-ai-chat/screenshots/step-5/`.
- **Hand to `kb-writer`, in one batch:**
  - **scope-boundaries:** an AI chat on staging, at UI parity, Claude Sonnet 5.5, the app's own
    tools only. Confirmation cards and prompt-injection protection follow in steps 6 and 7.
    Production, voice and web search are out. The
    suggestion stays a proposal beyond what this task built.
  - **session-revoked-write-redirects:** `ChatProvider` joins the screens that check the flag
    inline.
  - **server-messages-recognised-on-the-phone:** the drift test reads `chat`'s `FAILURES` too.
  - **screens-take-navigation-props:** `ChatProvider` navigates through a container ref, the one
    navigation outside a screen. Say why.
  - **phone-is-the-product:** the chat screens are checked on web only until the owner's TestFlight
    check in step 10.
