---
id: navigate-reuses-only-the-focused-route
title: React Navigation 7's navigate(name, params) reuses a route only when it is the focused one — to return to one already in the stack, pass { pop: true }
type: gotcha
status: current
tags: [navigation, react-navigation, chat]
sources: [ai/tasks/36-ai-chat/implementation-log-step-5.md, node_modules/@react-navigation/routers/src/StackRouter.tsx, src/navigation/RootNavigator/index.tsx, src/state/ChatContext/index.tsx]
last_verified: 2026-11-12
verify: test "$(grep -c 'getId={({ params }) => params.listId}' src/navigation/RootNavigator/utils.tsx)" = 2 && grep -q "{ pop: true }" src/state/ChatContext/index.tsx
related: [screens-take-navigation-props]
indexed: false
---

`navigate(name, params)` reuses an existing route of that name only if it is the **focused** one
(`case 'NAVIGATE'` in `StackRouter.tsx`, routers 7.6.4); otherwise it pushes a new one. To go back to a
screen already in the stack and update its params, pass `{ pop: true }`: it pops to the newest route
of that name and pushes if there is none. The assistant's `open_screen` in `ChatProvider` does
exactly this through `navigationRef.navigate(screen, params, { pop: true })`.

**Same-named screens need an id.** `ListDetail` and `Sharing` carry
`getId={({ params }) => params.listId}` in `RootNavigator`'s `screensFor` (`utils.tsx`), so neither `pop` nor a plain navigate
reuses another list's screen with a new `listId`.

**A reused screen sees only new params.** `Lists` and `ListDetail` start their local `showDeleted`
from `route.params.showDeleted` and follow it with `useEffect(…, [route.params])`; each navigate
passes a new params object. Checked on web: a second `open_screen` into the same list's bin reused
the same `ListDetail` instance.
