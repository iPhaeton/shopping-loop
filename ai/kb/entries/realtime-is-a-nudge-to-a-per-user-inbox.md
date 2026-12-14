---
id: realtime-is-a-nudge-to-a-per-user-inbox
title: Realtime is a nudge fanned out to each member's per-user inbox topic, answered by re-reading what it named — everything, a list, or rows of a list
type: decision
status: current
tags: [supabase, realtime, rls, security, state, architecture, notifications]
sources: [ai/tasks/8-realtime/implementation-log-step-1.md, ai/tasks/9-deletion/implementation-log-step-1.md, ai/tasks/11-pagination/implementation-log-step-3.md, ai/tasks/11-pagination/implementation-log-step-5.md, ai/tasks/19-remove-oneself/implementation-log-step-2.md, ai/tasks/23-list-limits/implementation-log-step-1.md, ai/tasks/24-search-and-sort/implementation-log-step-2.md, ai/tasks/28-invitations/implementation-log-step-1.md, ai/tasks/28-invitations/implementation-log-step-3.md, ai/tasks/28-invitations/implementation-log-step-4.md, ai/tasks/28-invitations/implementation-log-step-4-unblock.md, d201611, d3e2d05, c639ae5, 2ab292c, ai/suggestions/realtime-sync.md, supabase/migrations/20260909000000_realtime.sql, supabase/migrations/20261008000000_invitations.sql, supabase/migrations/20261009100000_unblock_restores_invitations.sql, src/lib/listsChannel.ts, src/state/ListsContext/index.tsx, src/state/NotificationsContext/index.tsx, src/state/useHydration/index.ts, ai/tasks/47-invite-by-email/implementation-log-step-1.md, ai/tasks/48-item-nudge-and-pull-to-refresh/implementation-log-step-1.md, 4b3eb39, ai/tasks/48-item-nudge-and-pull-to-refresh/implementation-log-step-2.md, bb2f99d]
last_verified: 2026-11-29
verify: grep -q "realtime.topic() = 'user:' || (select auth.uid())::text" supabase/migrations/20260909000000_realtime.sql && test "$(grep -c 'create policy' supabase/migrations/20260909000000_realtime.sql)" = 1 && ! grep -qi 'create policy' supabase/migrations/20261008000000_invitations.sql supabase/migrations/20261009100000_unblock_restores_invitations.sql && grep -q 'from public.list_members m where m.list_id = target_list' supabase/migrations/20260909000000_realtime.sql && grep -q '^  after update on public.lists$' supabase/migrations/20260909000000_realtime.sql && grep -q "'user:' || r.recipient_id::text" supabase/migrations/20261008000000_invitations.sql && grep -A1 'after insert or update or delete on public.notifications' supabase/migrations/20261008000000_invitations.sql | grep -q 'public.notify_recipient()' && grep -A1 'after insert or update or delete on public.list_invitations' supabase/migrations/20261008000000_invitations.sql | grep -q 'public.notify_list_members()' && ! grep -rq "'postgres_changes'" src && grep -q '{ config: { private: true } }' src/lib/listsChannel.ts && grep -q "'broadcast', { event: 'list/changed' }" src/lib/listsChannel.ts && grep -q "'broadcast', { event: 'notifications/changed' }, () => onNotifications()" src/lib/listsChannel.ts && grep -q "else onChange(listId, typeof itemId === 'string' ? itemId : undefined);" src/lib/listsChannel.ts && grep -q 'refreshSoon(listId, itemId);' src/state/ListsContext/index.tsx && grep -B1 "payload := payload || jsonb_build_object('itemId', new.id);" supabase/migrations/20261126000000_nudge_item_id.sql | grep -q "^  if tg_table_name = 'items' then$" && grep -q 'export const MAX_NUDGED_ITEMS = 50;' src/lib/listsApi/constants.ts && grep -q 'return subscribeToChanges(userId, onNudge, onResubscribe, onNotifications);' src/state/ListsContext/index.tsx && grep -A3 'const onResubscribe = () => {' src/state/ListsContext/index.tsx | grep -q 'onNotifications();' && grep -q 'const NUDGE_DEBOUNCE_MS = 300;' src/state/NotificationsContext/constants.ts && grep -q 'void refreshUnread();' src/screens/BlockedPeopleScreen/useBlockedPeopleScreen.ts && grep -q 'let connected = false;' src/lib/listsChannel.ts && grep -q 'if (connected) onResubscribe();' src/lib/listsChannel.ts && grep -q 'return list.deletedAt > cursor.deletedAt;' src/state/useHydration/index.ts && grep -q 'return list.id >= cursor.id;' src/state/useHydration/index.ts && grep -A1 'after insert or update or delete on public.email_invitations' supabase/migrations/20261122000000_invite_by_email.sql | grep -q 'public.notify_list_members()'
related: [first-fetch-replaces-list-state, writes-retry-from-an-outbox, read-rooted-at-list-members, list-data-scoped-by-rls, server-stamps-done-at, supabase-client-module-boundary, deletion-is-a-tombstone, supabase-local-stack, scope-boundaries, realtime-channel-shared-per-topic, keyset-paging-in-the-order-shown]
---

A change by one member reaches every other member in about a second. **The database fans a *nudge*
out to each member's private inbox topic; the client answers it by re-reading what it named** —
everything, one list, or some rows of one list — with reads that are RLS-checked like any other.
There is no new way for data to enter the app.

| piece | where |
|---|---|
| receive policy, the list triggers | [supabase/migrations/20260909000000_realtime.sql](../../../supabase/migrations/20260909000000_realtime.sql) |
| `notify_list_members`, live definition (adds `itemId`) | [supabase/migrations/20261126000000_nudge_item_id.sql](../../../supabase/migrations/20261126000000_nudge_item_id.sql) |
| `notify_recipient`, the `notifications` and `list_invitations` triggers | [supabase/migrations/20261008000000_invitations.sql](../../../supabase/migrations/20261008000000_invitations.sql) |
| `subscribeToChanges(userId, onChange, onResubscribe, onNotifications)` | [src/lib/listsChannel.ts](../../../src/lib/listsChannel.ts) |
| `refreshSoon` (300 ms trailing debounce), `dirty`, `markDirty` | [src/state/useHydration/index.ts](../../../src/state/useHydration/index.ts) |
| the subscription effect, `lastNudge`, `lastNotificationsNudge` | [src/state/ListsContext/index.tsx](../../../src/state/ListsContext/index.tsx) |
| the unread count's 300 ms nudge debounce | [src/state/NotificationsContext/index.tsx](../../../src/state/NotificationsContext/index.tsx) |

**Decision 1: one topic per *user* (`user:<uid>`), not per list, and not Postgres Changes.** **Channel
authorization is evaluated once, at join, and cached for the life of the connection** (measured) —
so any topic whose audience can change mid-connection leaks: `list:<id>` would keep delivering to
somebody whose access was revoked until they reconnected, and could say nothing about a list you
were *just* given. With a per-user topic the **sender** picks the audience per write, so a revoke
takes effect on the same live socket. The receive policy touches no table, which keeps joining flat
as an account grows. Postgres Changes was rejected: it evaluates the `lists`/`items` RLS policies
per subscriber per changed row — the cost [read-rooted-at-list-members](read-rooted-at-list-members.md)
spent a migration avoiding, moved onto the write path — and its filters are one `eq`.

**`realtime.messages` has RLS enabled and exactly one policy, the receive one.** Without it no client
could receive anything on a private channel. There is no insert policy and there must not be:
clients never broadcast, the database does. `private: true` on the client channel is what makes the
server evaluate the policy at all — without it the topic is a public room.

**Two events share the one topic (task 28).** `list/changed` (`{listId, source, op}`, plus `itemId`
from `items`) comes from `notify_list_members`, on five tables — `lists`, `items`, `list_members`,
`list_invitations` and `email_invitations` (task 47: an address invitation's insert, withdraw and
claim). `notifications/changed` (`{source: 'notifications', op}`) comes from `notify_recipient()` on
every change to `notifications`, addressed to `user:<recipient_id>`. Measured: one invite = 1
`notifications/changed` to the invitee + 1 `list/changed` per member; `mark_notifications_read` of n
unread rows = **n** nudges; accept and decline always nudge the invitee; a block nudges the blocker
through its decline's notification update. `unblock_user` nudges per restored invitation, but the
blocked person's *other* notifications reappear through `my_notifications`' filter with **no nudge**,
so `BlockedPeopleScreen` re-reads the bell's count itself. Because one mark sends n nudges, **every
notifications reload is debounced 300 ms**. `onNotifications` decodes nothing; it is bound on the
same channel, never a second one ([realtime-channel-shared-per-topic](realtime-channel-shared-per-topic.md)).

**Decision 2: the message is a nudge, and decoding a field that only chooses what to re-fetch is not
"enriching" it.** The client decodes `listId` and, since task 48, `itemId`; it discards `source`/`op`.
Neither is dispatched to the reducer or trusted as the *value* of anything. `refreshSoon(listId,
itemId)` counts them into `dirty` (`markDirty`): a burst naming only rows of a list makes one
`fetchItemsByIds` per list; any nudge for that list without `itemId` in the burst, or more than
`MAX_NUDGED_ITEMS` (50) of its rows, re-reads the list whole; no list id (a malformed payload, or a
resubscribe, which cannot know what it missed) means everything. Measured: **66,075** bytes per
nudge per member before, **151** for a one-row read after. Why the payload
otherwise stays this thin: [replay](../../../src/state/replay.ts) stays the one place that knows how
server truth and pending writes combine; a dropped message costs staleness where a mis-applied delta
would cost divergence; `done_at` arrives correct because it is read
([server-stamps-done-at](server-stamps-done-at.md)); and the receive policy is **topic-only**, so a
payload reaches everyone on the topic unchecked — a value that only chooses what to re-fetch is safe
because the fetch is RLS-checked. Do not add a field the client would trust rather than re-read.

**`itemId` sits in its own `if (tg_table_name = 'items')`**, like the `lists` branch: `list_members`
has no `id`, so `new.id` must not be evaluated for other tables. **Either side may ship first**: an
app without task 48 ignores `itemId`; the app against a database without the migration gets no
`itemId` and re-reads the whole list.

**Delivery is at-most-once, measured.** Anything sent while a socket was down is gone: no queue, no
ack, no redelivery. Hence `onResubscribe`, which fires only on a **reconnect** (a `SUBSCRIBED` after
the channel's first), never on the initial connect. It may have missed either kind of nudge, so
`ListsContext` makes it stand for **both**: a full re-read and a `lastNotificationsNudge` bump.
`broadcast: { replay }` exists, but redelivers duplicates and is bounded by a limit and three days'
retention. **`realtime.send` swallows its own failures**, so a nudge that cannot be written never
aborts the user's write.

**Realtime is an optimisation over a path that already works.** A socket that never connects costs
latency, not correctness. The repairs for a lost message are the foreground, the resubscribe and a
pull: on Lists, a list or Sharing a pull is the foreground's `reloadAll`; on Notifications a nudge's
`reload` plus `refreshUnread`; on Blocked people page 1 again. Do not delete the
`AppState`/`visibilitychange` effects — `ListsContext`'s
([first-fetch-replaces-list-state](first-fetch-replaces-list-state.md)) or `NotificationsContext`'s
twin — as now-redundant.

**Three details in the realtime migration that look tidyable and are not.**

- **`after update on public.lists`, never `after insert or update`.** Trigger name order would run
  `notify_on_list_create` before `on_list_created`, when the creator has no `list_members` row yet —
  creation is covered by the membership trigger.
- **The `delete` arm on `list_members` and its `departed` variable** are the un-share notification:
  the membership read cannot find someone who has just stopped being a member.
- **The fan-out's `where list_id = ?` wants `list_members`'s primary key** `(list_id, user_id)`, not
  the `(user_id, created_at)` index the read path was built around.

**Deletion needed no realtime change.** A soft delete is an `UPDATE`
([deletion-is-a-tombstone](deletion-is-a-tombstone.md)). The nightly purge's cascade to
`list_members` fires the `departed` arm, nudging members at 03:30 about a list that left their
fetch 30 days ago — harmless.

**What it does not solve.** Last-write-wins is unchanged — realtime makes it *visible*. A single
message dropped with the socket up leaves that list stale until a resubscribe, foreground or pull;
**a dropped row nudge leaves that row stale until the next full re-read** (task 48, D5). Echo
suppression was declined: your own write nudges you back in ~30 ms, now one row read for an item. A
nudged list shows only if it sorts inside the pages loaded (`withinLoadedRange`): one newly shared
joins the end of your live stream, so past a page it waits for a scroll
([scope-boundaries](scope-boundaries.md)); one binned elsewhere heads the bin, `(deletedAt, id)`
**descending**, and shows at once. Flip the bin's comparison and the only symptom is a newly binned
list missing until a scroll.

**Cloud has schema-level proof only, for the 2026-09-10 migration**
([supabase-local-stack](supabase-local-stack.md)); ~1 s is a local figure. **If you re-run the
security probe, tag every message with its recipient** — with one shared collector the writer's own
echo counts as a message a removed member received.
