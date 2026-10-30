# Step 5 — implementation log: the app's chat

Date: 2026-10-30. Spec: [description-step-5.md](description-step-5.md). App code only: no migration, no change under
`supabase/`, no cloud command, nothing committed. Strings English and pseudo; step 9 translates.

User requests, verbatim, in order:

1. "Implement step 5 of ai/tasks/36-ai-chat"
2. Asked before the plan, two answers:
   - restarting the local stack, the placeholder-key restart included: "Restart freely (Recommended)";
   - the paid real-model pass: "Leave it for later (Recommended)". It ran later, at request 4 (Verification, 3).
3. The plan approved as written.
4. "Run the paid test", after the step was reported done: the go-ahead for the real-model pass (Verification, 3).
   The owner restarted the stack with the key from their own terminal; the agent drove the web app.

## What was built

**New modules**
- `src/lib/sse.ts`: `createSseParser(onFrame)` → `{ push(bytes | text), end() }`.
  - Decodes through one `TextDecoder` with `{ stream: true }`, so a chunk may end inside a multi-byte character. Expo's
    winter runtime installs a UTF-8 `TextDecoder` with streaming on native (`expo/src/winter/TextDecoder.ts`).
  - Handles `\n`, `\r\n` (split across chunks too), `\r`, `:` comments, multi-line `data` and other fields. A frame with
    no blank line is dropped.
- `src/lib/chatApi.ts`: `streamChat(request, { onEvent, signal })` → `ChatOutcome`, and `localIso(date)`.
  - The request is a POST through `expo/fetch` to `${SUPABASE_URL}/functions/v1/chat`, with `Authorization: Bearer
    <getSession token>`, `apikey`, `Content-Type` and `Accept: text/event-stream`.
  - On web `expo/fetch` is `globalThis.fetch` (`expo/src/winter/fetch/fetch.web.ts`); its body streams through
    `getReader()` in browsers.
  - **Outcomes:**
    - `done`, carrying the `error` event before it, if any;
    - `failed`, for an `error` with no `done`, which only a revoked session sends;
    - `refused`, before the stream: `{ status, retryable, error }`, with `retryable` = status 0, ≥ 500 or 401, as
      `verdictFor`;
    - `interrupted`: the stream ended early or the signal aborted.
  - `sessionRevoked` is read from the raw `code`/`message`, before any translation.
  - Events go to `onEvent` as `text`, `status`, `action`, and `unexpected` (a `confirm`, or anything newer).
- `src/state/ChatContext.tsx`: `ChatProvider` and `useChat()`. Plain `useState`: the KB audit allows `useReducer`
  only in `ListsContext`.
- `src/state/chatNotes.ts`: the working line and every note's words. It is pure, so `ChatScreen` imports it without
  the provider's dependencies.
- `src/screens/ChatScreen.tsx`.
- `src/navigation/navigationRef.ts`.
- `src/components/ChatButton.tsx` (`CHAT_CLEARANCE = 76`), `ConsentSheet.tsx`, `assistantName.ts` (the one `AI
  assistant` message), `useKeyboardShown.ts`.
- Tests: `sse.test.ts`, `chatApi.test.ts`, `ChatContext.test.tsx`, `ChatScreen.test.tsx`.

**Changed**
- `supabase.ts` exports `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- `supabaseTarget.ts`: `chatAvailable()` = `pickTarget() === 'local' || onStaging()`.
- `serverMessages.ts`: a `CHAT` table, `CHAT_CODES`, and `chatMessage(code, { resetsAt })` (decision 2).
- `resolveTheme.ts` exports `clockTime`.
- `navigation/types.ts`:
  - `Lists: { showDeleted?: boolean } | undefined`;
  - `ListDetail: { listId; showDeleted? }`;
  - `Chat: { listId?: string } | undefined`.
- `RootNavigator.tsx`:
  - `ref={navigationRef}`;
  - `getId={({ params }) => params.listId}` on ListDetail and Sharing;
  - the `Chat` route, titled `AI assistant`, registered only when `chatAvailable()`.
- `App.tsx`: `<ChatProvider>` inside `NotificationsProvider` in `ListsForSignedInUser`.
- `icons.tsx`: `ChatIcon` and `StopIcon`, from step 2's log; StopIcon has `strokeWidth 2`, as the harness's svg root
  strokes it.
- `Hillside.tsx`: `HillEdge` (the collapsed header's foot).
- `ShowDeletedToggle.tsx` exports `SwitchTrack`, which Account's card reuses.
- **Lists and ListDetail:** `showDeleted` starts from `route.params?.showDeleted ?? false`, and
  `useEffect(..., [route.params])` follows every later navigate. Each navigate makes a new params object, so an
  unchanged value still resets a bin the user opened by hand.
- **The six screens:**
  - `{chatAvailable() ? <ChatButton …/> : null}` is the root's last child;
  - List detail and Sharing pass `{ listId }`, and their scroll's bottom padding is `insets.bottom +
    (chatAvailable() ? CHAT_CLEARANCE : spacing.xl)`;
  - Lists needs none: its `ListFooterComponent` is 520 tall.
- **AccountScreen:**
  - `AssistantCard` after Appearance (a `switch` role, label `AI assistant`, `On`/`Off` with `context: 'setting'`, and
    the sentence);
  - `AssistantConsent`, which renders `ConsentSheet` over the screen;
  - the delete-confirm reveal target plus `CHAT_CLEARANCE`, so the button can't cover `Yes, delete my account`.
- **Tests extended:**
  - `serverMessages.test.ts` reads `chat/protocol.ts`'s `FAILURES`: both quote styles, and `status: null`;
  - `supabaseTarget.test.ts`;
  - the six screen suites, and `pseudo.test.tsx`, which now covers Account's card and the consent sheet;
  - `catalogs.test.tsx` and `ListsScreen.test.tsx` stubs gained `route`;
  - `scripts/translate/po.test.ts` counts 10 contexts, from 8: `On`/`Off` (`setting`).
- **Catalogs:** `i18n:extract` and `i18n:compile`. 49 new messages; every other locale falls back to English until
  step 9.

## Decisions (beyond the spec, or choosing within it)

1. **`open_screen` navigates with `{ pop: true }`, and ListDetail and Sharing have a `getId`.**
   - React Navigation 7's `navigate` reuses a route only when it is the focused one. Otherwise it pushes:
     `StackRouter` NAVIGATE in `@react-navigation/routers` 7.6.4.
   - From Chat, the spec's "updates its params instead of mounting it again" therefore needs `pop: true`. That goes
     back to the newest route of that name, popping Chat and anything above it, and pushes when there is none.
   - Without `getId`, `pop` would return to *another* list's ListDetail and hand it a new `listId`. With it, only a
     screen for the same list is reused.
   - The floating button keeps plain `navigate('Chat', { listId })`.
2. **The chat codes have their own table, not `fromEdgeFunction`.**
   - `invalid_request` is already an Apple code in `EDGE_FUNCTIONS` with other English, and that table matches by
     code alone.
   - Only `chatApi`'s callers read `chatMessage`, and they know the answer came from `chat`.
   - `over_quota` takes `resetsAt`. With `'midnight UTC'` its English is the server's exactly, which the drift test
     asserts.
3. **A 5xx shows the offline sentence only when its body has no chat code.** `chat_not_configured` (500) shows its own
   sentence, as step 2's log has it.
4. **Text written before a tool call becomes an `aside`:** the working line's 15/21 ink, left-aligned, no card.
   - It streams into the open reply. When a `status` event follows, that entry turns into an aside.
   - Not hidden, because it can be the turn's only answer: text before a turn-ending `sign_out`, or before a last
     `open_screen`. Haiku's progress lines are useful too.
   - Not left as the reply, because Sonnet's English notes to itself in a Russian chat ("Exact match is Celina
     Test; invite.") would read as the answer.
   - A segment that starts after a tool call drops the `\n\n` the server puts between calls' text.
5. **The draft lives in `ChatProvider`.** `open_screen` can pop Chat, and step 2 says unsent text survives leaving.
6. **`Not now` on Chat goes back; on Account it closes the sheet.** The Chat sheet shows while `!consented ||
   consentAsked`; `consentAsked` is set by a `consent_required` refusal.
7. **Sending from an outdated or full chat starts a new chat with that text.** Step 2's image shows Send enabled.
8. **"The generic error"**, for an unexpected `confirm` or an unknown code, is chat's `invalid_request` sentence.
9. **Session actions** run exactly as Account's buttons, errors included:
   - `signOut()` / `signOutEverywhere()` error → an error entry;
   - `deleteAccount()` → `sessionRevoked` signs out (`'revoked'`), `retryable` gives Account's "You need a connection
     to delete your account.", anything else its message.
10. **Interrupted:**
    - "Stopped. Changes made so far are kept." when Stop was pressed, "The connection dropped. …" otherwise. Both
      strings are in step 2's log; the spec named only the first.
    - Then `refresh()` and `refreshUnread()`.
11. **Context:**
    - `screen` is the route under the focused `Chat` in `navigationRef.getRootState()`;
    - `openList` is the Chat route's `listId`, looked up in `useLists().lists`;
    - `timeZone` is `deviceTimeZone() ?? 'UTC'`, since the server needs a non-empty string;
    - `now` is `localIso`, ISO with the device's offset.
12. **Notes need a name the phone has.** A `set_sort` or `open_screen` for a list missing from `useLists().lists`
    still runs, with no note.
13. **`set_sort`'s `{order}`** is the face of the first key the sort compares: To Do First/Last, else A–Z/Z–A.
    - When only the date is lit, the note is a whole message, `Lists sorted by date` or `{list} sorted by date`.
    - Step 2's log glued `by date` into `{order}` as a fragment, which `lingui-message-conventions` forbids.
14. **New strings not in step 2's log:**
    - `You need a connection to change this setting.`, for a failed consent write; a 4xx shows `serverMessage`;
    - the two `… sorted by date` notes;
    - `On`/`Off` with `context: 'setting'`, since the sort buttons' `Off` is a VoiceOver state with another comment.
15. **Shared messages repeat their source's comment exactly**, so each is one catalog entry:
    - Appearance's Day/Night/Auto;
    - the sort faces;
    - the screen titles;
    - Account's site-link labels, the consent sheet's `Privacy Policy` included;
    - `You need a connection to delete your account.`
16. **The web composer** measures its text area on each draft change: height 0, then `scrollHeight`.
    react-native-web's `onContentSizeChange` reports a `scrollHeight` that never falls below the current height, so
    the first version grew to five lines and stuck there. Native inputs grow by themselves to `maxHeight`.

## Problems hit

- **RNTL 14 does not flush a synchronous `act(() => …)`.** `act(() => void chat.send(…))` left every later update
  queued, and the provider tests read `phase: 'idle'`. They use `await act(async () => { void chat.send(…) })`.
- **`jest.requireActual('../state/ChatContext')`** pulls in `SessionContext` → Google sign-in's native module, and
  `supabase.ts`, which throws without env. That is why the text helpers moved to `chatNotes.ts`, and
  `ChatScreen.test.tsx` mocks `ChatContext` whole.
- **`npm run kb:audit`, first run: 2 errors, both this step's, both fixed in the code.**
  - `component-suite-earned-by-owned-logic`: I had written `src/components/ChatButton.test.tsx`; only a component
    owning async logic earns a suite. Deleted. Its keyboard-hide and production cases moved to
    `BlockedPeopleScreen.test.tsx`.
  - `supabase-client-module-boundary`: `ChatButton` imported `chatAvailable` and `ConsentSheet` imported `siteUrl`
    from `lib/`, and presentational components import nothing from `lib/`. The screens now call `chatAvailable()`,
    as `App.tsx` does for `StagingMarker`. `ConsentSheet` takes `onPrivacyPolicy`.
- **One full `npm test` failed 2 tests in `ListDetailScreen.test.tsx`.** That suite took 41 s, with Metro and the
  stack running. The suite alone passed 77/77, and the next two full runs passed 1,627/1,627. The failing names
  weren't captured. Step 3's log saw the same kind of timing flake.
- **On web, `accessibilityElementsHidden`/`importantForAccessibility` do nothing,** so the snapshot under the
  consent sheet still lists the screen behind it. These props are for VoiceOver and TalkBack; web accessibility is
  not a goal.

## Verification

**1. Tests and checks**
- `npm run typecheck`: clean.
- `npm test`: 74/74 suites, 1,627/1,627 tests. Step 4 left 70 and 1,520.
- `npm run i18n:check`: PASS sync, compiled, email. The "Missing message ID" line is the existing runtime `<Trans>`
  in `NotificationsScreen`.
- `npm run kb:audit`: 93 entries, 0 errors, 15 "ground moved" warnings, every one an uncommitted file of this step.
  After the `kb-writer` hand-off: 95 entries, 0 errors, the same 15 warnings.

**2. Web, 390×844, local stack, `CHAT_PROVIDER=fake`, free**
- `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET` is commented out, so web goes to local. Nothing was on 8081 before `npm run
  web`.
- **Stack:** `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=5`, restarted between states. Throwaway accounts
  `chat5-a-k1@example.com` (`Chat Five k1`, deleted by the run) and `chat5-b-k1@example.com` (`Chat Five b k1`,
  left).
- Screenshots are in `screenshots/step-5/`. Web has no status-bar inset, so every header sits about 47 pt higher than
  in step 2's images. Expo's web dev-tools button (bottom-left) is not the app.

| state | result |
|---|---|
| consent (`chat-consent`) | Sheet over the veiled new chat, matching step 2. `Turn on` wrote `{"version":1,"at":"…"}` to `raw_user_meta_data` (psql) |
| new chat (`chat-screen-new`) | Matches step 2. The composer was 145 pt tall before decision 16, and 52 after |
| writes through the chat | `create_list` ×5, then `add_items` ×6 on Groceries: `open_screen` showed all six on List detail |
| aside (`check-create-lists`, `check-aside-and-working`) | The fake's `Fake: calling …` / `say` text precedes its `status`, so it became the faint aside, the reply a card |
| working line | A `MutationObserver` saw `Looking things up…` then `Making changes…` during a `list_lists`+`add_items` turn. Too brief to photograph on fake; `chat-screen-working` shows the Stop state instead |
| `open_screen` ListDetail (`list-detail-screen-chat`) | Pushed above Chat (none in the stack); the button with its ring over the deep bands; the note `Opened Groceries` |
| `open_screen` ListDetail bin, from a second Chat above it | Went back to the **same** ListDetail (same DOM refs), now showing the bin; Back then landed on the first Chat. Note `Opened deleted items in Groceries` |
| `set_theme`, `set_sort` ×2 (`chat-screen-moonlit`) | Night at once; notes `Theme set to Night`, `Lists sorted A–Z`, `Groceries sorted To Do First`; Lists' magnifier dot shows the sort |
| `set_list_deleted` + `open_screen` Lists bin | The root Lists (same instance) opened its bin, Pharmacy in it: the post-`wrote` `refresh` |
| `open_screen` Sharing, Notifications, Account | Each opened; notes as step 2's table |
| `open_site_page` privacy | A new tab at `https://shopping-loop.com/privacy`; note `Opened Privacy Policy` |
| entry points (`lists-screen-chat-moonlit`, `list-detail-…`, `sharing-…`, `notifications-…`, `blocked-people-…`, `account-screen-assistant`) | The button on all six, where step 2 puts it. Account's card matches `account-screen-assistant` (Appearance on Day here, Auto there) |
| Turn off on Account | No confirm; the chat cleared; `raw_user_meta_data ? 'ai_chat_consent'` is **false**: GoTrue deletes a key set to `null` rather than storing `null` |
| Chat while off | The sheet again; `Not now` went back to Account. Turn on from Account's sheet (`account-consent`) wrote a new consent |
| Stop (`check-stopped`) | Stop at once, then the note `Stopped. Changes made so far are kept.` Finding below |
| offline (`chat-screen-offline`) | `docker stop` on the edge runtime: Kong answered 503, so the error banner, and the text back in the composer, matching step 2 |
| over quota (`chat-screen-over-quota`) | Restart at `CHAT_DAILY_LIMIT_USD=0.02`: 429, notice "It resets at 1:00 AM" (midnight UTC on the browser's CET clock), the text back |
| outdated (`chat-screen-outdated`) | A fake conversation, then a restart with `CHAT_PROVIDER=anthropic CHAT_ANTHROPIC_API_KEY=placeholder-not-a-key`: 409 before any model call (`ai_usage` unchanged at 22 calls). Old entries dimmed, the notice with `New chat`, the text back, matching step 2. The notice's New chat cleared it and kept the draft. Nothing was sent on that stack |
| `sign_out` | Sign in, and after signing back in the chat was empty (D7); consent stayed |
| `sign_out_everywhere` | `auth.sessions` for the account went from 2 to 0 |
| `delete_account` | Sign in said "Your account was deleted."; the account and its lists gone (psql 0, 0) |

- **Not checked on web:**
  - the keyboard collapse: web raises no keyboard events, so `chat-screen-keyboard` is tests only;
  - `conversation_full`: the fake reports 0 tokens, so tests only;
  - a server `consent_required`: the client gates first, so tests only.
- **Finding, for the owner (server behaviour, not this step's to change):** Stop aborts the app's fetch at once, but
  the function finishes its model call in flight and runs that call's tools.
  - The turn with `waitMs: 15000` logged `chat turn: aborted calls=1 wrote=true`, and its `add_items` ("Ice") landed
    about 15 s after Stop.
  - The function only learns the client left at its next write, as step 1 designed. So a change can land after
    "Stopped. Changes made so far are kept.", and the `refresh()` on interrupt runs before it; realtime brings it
    later.
  - With a real model the window is the rest of the current call plus its tools.
- **Not a design state, an observation:** between Send and the first event (the outbox wait, then the first model
  call, which step 3 measured at 4–21 s on Sonnet), the screen shows only the user's bubble and Stop. Step 2 drew no
  "waiting for the model" line.
- Console: every error was one provoked on purpose (503, 429, 409), or a realtime socket reconnecting during a stack
  restart. Nothing came from the new code.
- **Left in place:**
  - the stack runs `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=5`, with no Anthropic key (checked);
  - `chat5-b-k1@example.com`.

  Metro and the browser are closed.

**3. The real-model pass (request 4), 2026-10-30, $0.0519**
- **Stack:** the owner ran `unset CHAT_PROVIDER CHAT_DAILY_LIMIT_USD; read -rs CHAT_ANTHROPIC_API_KEY && export
  CHAT_ANTHROPIC_API_KEY; npx supabase stop && npx supabase start` in their own terminal.
  - The runtime held a key (checked without printing it). Provider unset, so `anthropic:claude-sonnet-5-5`, effort
    `low`, limit 0.25.
  - No function source had changed since step 4; this step changed nothing under `supabase/`.
- **Setup, on the fake stack beforehand:**
  - `chat5-paid-k1@example.com` (`Paid Chat k1`), with an empty `Groceries` made in the UI and the assistant turned
    on through the sheet;
  - `chat5-b-k1@example.com` (`Chat Five b k1`) as the invitee.
- **One conversation** on web at 390×844. Turns 1–6 came from Chat opened on Lists; turns 7–8 from Chat opened by
  Groceries' button, which `open_screen` had pushed.

| turn | calls | µ$ | ms (turn) | notes and reply |
|---|---|---|---|---|
| 1 "add milk and eggs to Groceries" | 3 | 23,115 | 5,612 | "I've added milk and eggs to Groceries." |
| 2 "what's still left on Groceries?" | 2 | 4,858 | 4,492 | "Two items are still left on Groceries:" then `• milk`, `• eggs` |
| 3 "tick off the milk" | 2 | 3,756 | 2,991 | "Milk is ticked off. Eggs are still left on Groceries." |
| 4 "invite Chat Five b k1 to Groceries as a reader" | 3 | 6,463 | 4,780 | "I've invited Chat Five b k1 to Groceries as a reader. They'll join once they accept." |
| 5 "switch to the night theme" | 2 | 2,895 | 3,580 | note `Theme set to Night`; "The theme is now night." The app went Night at once |
| 6 "open Groceries" | 2 | 3,774 | 2,791 | note `Opened Groceries`; List detail opened over Chat; "Groceries is now open." |
| 7 "dodaj chleb do Groceries" | 2 | 3,848 | 3,783 | `Dodano "chleb" do listy Groceries.` |
| 8 "przełącz na jasny motyw" | 2 | 3,200 | 2,708 | note `Theme set to Day`; "Motyw jest teraz jasny." |

- **Rows, as `postgres`:**
  - Groceries holds `milk` (done), `eggs` and `chleb`, none binned;
  - one invitation, `reader pending`, to `Chat Five b k1`.
- **`ai_usage`** for the day: turns 8, calls 18, input 36, output 1,183, cache read 149,350, cache write 10,026,
  `cost_micros` 51,909. That is the sum of the eight `chat turn` lines.
- **Readings:**
  - **Cost.** Turn 1 is 45% of the total: its first call wrote the 7,400-token cached prefix (19,444 µ$). Every later
    turn cost 0.29–0.65 ¢.
  - **The prefix stayed cached.** Each call's `cache_read` equals the previous call's `cache_read + cache_write`,
    across turns too. So the app sends back `done.conversation` byte for byte.
  - **Speed.** Calls took 1.0–2.7 s. The first call took 2.2 s, against 21 s and 4 s in step 3's runs (the strict
    schemas were already compiled). Text came only from each turn's last call, so the reply appeared at the turn's
    end; the working line ran until then.
  - **No aside** in 8 turns: Sonnet wrote no text before a tool call, so decision 4's path wasn't exercised on a
    real model here (step 4 saw it in 5 of 76 turns).
  - **Language and form.** Replies were in the message's language. The Polish was impersonal or stative ("Dodano",
    "jest teraz"), with no gendered form. The list name and the typed "chleb" were kept as written. `•` lines as the
    prompt asks.
  - **Device actions** applied as each `action` arrived. The notes were in the app's language (English), the
    replies in Polish: notes are catalog text (D11).
- **Afterwards:**
  - `npx supabase stop`, then a start with `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=5` and the key unset; the runtime
    then held no key (checked);
  - Metro and the browser are closed;
  - the throwaway accounts `chat5-paid-k1@` and `chat5-b-k1@` and their rows remain.
- Screenshots: `screenshots/step-5/paid-turns-1-5.png`, `paid-turn-6-opened.png`, `paid-turns-6-8.png`.

**4. No simulator.** The owner checks the phone on TestFlight in step 10.

## KB entries written or changed

Through `kb-writer`, in one batch. Afterwards `npm run kb:check` reported 95 entries, 0 errors and 0 warnings, and
every touched entry's `verify:` exited 0.

**Updated**
- **`scope-boundaries`:** a "task 36 (steps 1–5)" row: local and staging only, UI parity, Sonnet 5.5, own tools only,
  D6 until step 6, and production, voice and web search out. `INDEX.md`'s scope line now ends "…and an AI chat (local
  and staging only), in".
- **`session-revoked-write-redirects`:** `ChatProvider` is the seventh caller that checks the flag inline.
- **`server-messages-recognised-on-the-phone`:** the separate `CHAT` table and why, the drift test's
  `answeredByTheChat`, and `over_quota`'s `{time}`.
- **`screens-take-navigation-props`:** `navigationRef`, the one navigation outside a screen, and why; nine routes.
- **`phone-is-the-product`:** the chat screens are checked on web at 390×844 only, until the owner's TestFlight check
  in step 10. The keyboard collapse being Jest-only did not fit the line budget; it is recorded in this log.
- **`user-metadata-writes-are-serialized`:** GoTrue deletes a key sent as `null`, and the shape of `ai_chat_consent`.
- **`rntl-14-api-changes`:** a synchronous `act(() => void promise)` is not flushed.
- **`chat-runs-as-the-caller-conversation-on-the-device`:** a `related:` link only. It is at 117 of 120 lines.

**New**
- **`chat-phone-side-streams-and-keeps-the-conversation-in-memory`** (decision, unindexed):
  - `streamChat` over `expo/fetch`, and `sse.ts`;
  - the conversation in memory (D7);
  - the `aside`;
  - Stop leaving the call in flight and its tools running;
  - the presentational chat components' rule;
  - the web textarea height.
- **`navigate-reuses-only-the-focused-route`** (gotcha, unindexed): `{ pop: true }`, `getId` on ListDetail and
  Sharing, and `route.params` followed.

**Dropped**
- Listing `ChatButton` and `ConsentSheet` in `component-suite-earned-by-owned-logic` and
  `supabase-client-module-boundary`: neither entry enumerates components.

**Flagged by the writer, left as is**
- `chat-runs-as-the-caller-conversation-on-the-device` says "Local only until step 10". That is still true of the
  function, which reaches staging only in step 10. The app's `chatAvailable()` already admits staging for then.
