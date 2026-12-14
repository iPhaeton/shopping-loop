---
id: chat-phone-side-streams-and-keeps-the-conversation-in-memory
title: The chat on the phone streams through expo/fetch in chatApi.ts, keeps the conversation in memory in ChatProvider, and Stop does not stop the server at once
type: decision
status: current
tags: [chat, expo, sse, state, web]
sources: [ai/tasks/36-ai-chat/implementation-log-step-8.md, ai/tasks/36-ai-chat/implementation-log-step-5.md, ai/tasks/36-ai-chat/description-step-5.md, src/lib/chatApi/index.ts, src/lib/sse/index.ts, src/state/ChatContext/index.tsx, supabase/functions/chat/sse/index.ts, supabase/functions/chat/loop/index.ts, supabase/functions/chat/loop/Turn.ts, ai/tasks/49-item-notes/implementation-log-step-4.md, ae909e2]
last_verified: 2026-11-29
verify: grep -q 'streamChat' src/lib/chatApi/index.ts && grep -q "from 'expo/fetch'" src/lib/chatApi/index.ts && grep -q 'export const SUPABASE_URL' src/lib/supabase.ts && grep -q 'signal.aborted' supabase/functions/chat/loop/Turn.ts && ! grep -q 'useReducer(' src/state/ChatContext/index.tsx && ! grep -qE "from '.*/lib/" src/components/ChatButton/index.tsx src/components/ConsentSheet/index.tsx
related: [anthropic-is-the-chats-processor, chat-confirmation-cards-name-only-what-was-read, chat-runs-as-the-caller-conversation-on-the-device, screens-take-navigation-props, session-revoked-write-redirects, component-suite-earned-by-owned-logic, supabase-client-module-boundary]
indexed: false
---

Task 36 step 5's app side of [the chat](chat-runs-as-the-caller-conversation-on-the-device.md).

**One module knows the wire format: [src/lib/chatApi/index.ts](../../../src/lib/chatApi/index.ts) (`streamChat`).**
It POSTs through `expo/fetch`, not supabase-js (whose `functions.invoke` buffers the whole body), to
`${SUPABASE_URL}/functions/v1/chat` with the session token and `apikey`; `supabase.ts` exports
`SUPABASE_URL` and `SUPABASE_ANON_KEY` for it. [src/lib/sse/index.ts](../../../src/lib/sse/index.ts) parses SSE
from bytes with a streaming `TextDecoder` (Expo's winter runtime installs one on native). On web
`expo/fetch` is the browser's `fetch`.

**The conversation lives in memory only.** `ChatProvider` holds it in `useState` (`ListsContext` is
still the only `useReducer`) and is mounted inside `ListsForSignedInUser`, so sign-out discards it
(D7). Device actions apply as each `action` event arrives; since step 6 `ChatPhase` also has `awaiting` for confirmation cards ([chat-confirmation-cards-name-only-what-was-read](chat-confirmation-cards-name-only-what-was-read.md)). Text the model writes before a tool call
(the one a `status` event follows) shows as a fainter `aside` entry — neither hidden nor passed off as
the reply; the owner delegated that choice to step 5, reason in `ChatContext.tsx`'s doc comment.

**Stop does not stop the server at once.** The app aborts its fetch immediately, but the function
learns the client left only at its next write to the stream (`sse/index.ts`), and the `Turn` class (`loop/Turn.ts`, `endBeforeCall`) checks
`signal.aborted` only before the next model call. So the model call in flight finishes and that call's
tools run: a fake turn with `waitMs: 15000` logged `chat turn: aborted calls=1 wrote=true`, and its
`add_items` landed ~15 s after Stop — after the app's "Stopped. Changes made so far are kept." and its
`refresh()`; realtime brought the rows. Do not promise "nothing more happens" after Stop.

**`ChatButton` and `ConsentSheet` are presentational**: they import nothing from `lib/`; screens call
`chatAvailable()` and pass `onPrivacyPolicy`, as `App.tsx` does for `StagingMarker`. Neither has its
own suite (no owned async logic); the button's keyboard-hide and production-hide cases sit in
`BlockedPeopleScreen.test.tsx`. Importing `lib/` there failed `kb:audit` for
[supabase-client-module-boundary](supabase-client-module-boundary.md) and
[component-suite-earned-by-owned-logic](component-suite-earned-by-owned-logic.md).

**Web only: a multiline `TextInput`'s `onContentSizeChange` never shrinks.** react-native-web reports
the textarea's `scrollHeight`, which stays at its current height, so sizing from it grows to the max
and sticks. `ChatScreen` measures on each draft change instead (height 0, read `scrollHeight`,
restore) in a web-only `useLayoutEffect`.

**A full chat.** `conversation_full` arriving inside the stream before `done` (step 7c) dims the chat and offers New chat, as the 413 refusal does, but leaves cards still waiting answerable: the server lets a card tap through on a full chat (owner, 2026-11-09).

**Consent is versioned in the app only.** `CONSENT_VERSION` (`src/state/ChatContext/constants.ts`) is 4 since task 49 step 4 (owner, 2026-11-27), when the line began naming notes. Version 3 was task 36 step 8's (owner, 2026-11-24), when "to Anthropic, in the USA" became "to Anthropic, a US company" because the model runs on global inference ([anthropic-is-the-chats-processor](anthropic-is-the-chats-processor.md)). Version 2 was step 7c's, when the wording began naming email addresses and saying names go only when the assistant must read them (owner, 2026-11-12). Accounts that agreed to an older version are asked again. The server still accepts any version from 1 (`admit`, `loop/index.ts`) and the eval fixture still writes 1. The privacy pages and Support repeat the consent line; reword the sheet, the pages and the version together.
