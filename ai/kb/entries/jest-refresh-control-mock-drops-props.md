---
id: jest-refresh-control-mock-drops-props
title: Jest's RefreshControl mock renders a bare RCTRefreshControl, so a pull is fired on that child of the scroll view, inside two acts
type: gotcha
status: current
tags: [testing, rntl, jest, pull-to-refresh]
sources: [ai/tasks/48-item-nudge-and-pull-to-refresh/implementation-log-step-2.md, bb2f99d]
last_verified: 2026-11-29
verify: grep -q 'return <RCTRefreshControl />;' node_modules/@react-native/jest-preset/jest/mocks/RefreshControl.js && for f in ListsScreen ListDetailScreen NotificationsScreen SharingScreen BlockedPeopleScreen; do grep -q "'RCTRefreshControl'" src/screens/$f/index.test.tsx || exit 1; done
related: [rntl-14-api-changes, queries-go-through-a11y-labels]
indexed: false
---

**The jest mock of `RefreshControl`
(`node_modules/@react-native/jest-preset/jest/mocks/RefreshControl.js`) renders `<RCTRefreshControl />`
with no props.** With a custom `refreshControl` element, the scroll view's host has no `onRefresh`,
so the obvious `fireEvent(scrollView, 'refresh')` does nothing, and a `testID` put on the control
never reaches a host to be queried by.

**What the suites do instead** (Lists, List detail, Notifications, Sharing, Blocked people; see
`scrollView()` and `pull()` in [src/screens/ListsScreen/index.test.tsx](../../../src/screens/ListsScreen/index.test.tsx)):
walk up from the screen's `header` role to the host whose props hold `refreshControl`, and fire
`refresh` on its `RCTRefreshControl` child — `fireEvent` walks up from there to the element's
`onRefresh`. Whether it spins is read from `view.props.refreshControl.props.refreshing`.

**Then two `act`s, not one `await fireEvent`.** `fireEvent` resolves to the handler's return value —
here the pull's whole read — so awaiting it hangs on a read the test is holding. And updates after
the read landed outside `act` never rendered, even under `waitFor`. So `pull()` starts the pull
inside one `act` and returns `finish(release)`, which releases the held read and awaits the handler
in a second `act`. The hook's own suite
([src/components/usePullToRefresh/index.test.ts](../../../src/components/usePullToRefresh/index.test.ts))
calls `onRefresh()` directly the same way: start in one `act`, settle and await in the next.

**What to do:** copy `pull()` for a new screen with a pull; do not reach for `testID` or
`fireEvent(scrollView, 'refresh')`. If the preset's mock ever forwards its props, this entry is
retired and the plain form works.
