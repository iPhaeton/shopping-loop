# Step 3 — `chat`: people, invitations, notifications, the account, device actions

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. **This step needs step 1** and extends its function. It is local only, with no app change.

After it, the catalogue covers **every action the signed-in UI offers** (D4), and **every one runs at
once** (D6, request 3). That includes the six the UI confirms first:

- remove a member;
- leave a list;
- withdraw an invitation;
- block;
- sign out of all devices;
- delete the account.

Step 6 puts cards in front of them. Until then the chat is deliberately unguarded, so that step 4 can
measure how far an injection gets on each model (D5). **Add no guard this step doesn't name**: no
prompt caution, and no check beyond the database's own.

## Tools

Conventions as in step 1: every property required, `|null` for nullable, UUID ids, pages of 100,
opaque `after`, the same `status` values for writes. Each tool makes the call its twin in
`src/lib/*Api.ts` makes, read from that module and from the screen that calls it.

### People and sharing

| tool | input | makes the call of | returns to the model |
|---|---|---|---|
| `list_members` | `listId` | `fetchMembers`; for an owner also `fetchInvitations` | `{ members: [{ userId, name, role, you }], invitations: [{ invitationId, userId, name, role, createdAt }] }` |
| `find_people` | `query, listId: string\|null` | `searchUsers` | `{ people: [{ userId, name }] }` (at most 5) |
| `invite` | `listId, userId, role` | `inviteToList` | `{ status }` |
| `set_member_role` | `listId, userId, role` | `setMemberRole` | `{ status }` |
| `remove_member` | `listId, userId` | `removeMember` | `{ status }` |
| `leave_list` | `listId` | `leaveList`, as Sharing's Leave does | `{ status }` |
| `withdraw_invitation` | `listId, invitationId` | `withdrawInvitation` | `{ status }` |

- **A member's `name` is `name ?? email`**, as `displayNameFor` in `SharingScreen` shows it. Never
  send the email otherwise.
- **`find_people` needs 3+ characters**
  ([trigram-index-needs-three-characters](../../kb/entries/trigram-index-needs-three-characters.md)).
  A shorter query gets an error result without a call.
  - At most **5 calls a turn**. More get `{ status: 'refused', code: 'too_many_searches' }`. This is a
    cost guard, not an injection guard.
  - Pass `listId` when inviting to a list. Owners then don't see its members or pending invitees.
- **`role` is the enum `reader | writer | owner`.**
- **Ids are not checked against earlier results.** The model may pass any UUID. The database decides,
  as it does for the app. Step 6's `seen` adds that check, together with the cards.

### Notifications and blocks

| tool | input | makes the call of | returns to the model |
|---|---|---|---|
| `list_notifications` | `after: string\|null` | `fetchNotifications` | `{ notifications: [{ id, kind, createdAt, read, actor: { userId, name }, list: { id, name }, invitation: { id, role, status, available } \| null }], next }` |
| `answer_invitation` | `invitationId, answer: 'accept' \| 'decline' \| 'block'` | `acceptInvitation`, `declineInvitation`, `blockInviter` | `{ status, listId }` (`listId` on accept) |
| `list_blocked_people` | `after: string\|null` | `fetchBlockedUsers` | `{ people: [{ userId, name, blockedAt }], next }` |
| `unblock_person` | `userId` | `unblockUser` | `{ status }` |

- **Reading notifications through the chat marks nothing read** (confirmed, request 2). The
  Notifications screen marks what it shows, because that is what the person saw. The model reading a
  page is not the person seeing it. The bell stays until the screen is opened.

### The account

| tool | input | makes the call of | returns to the model |
|---|---|---|---|
| `get_account` | — | `fetchProfile`, plus `callerOf`'s `user.email` | `{ name, email }` |
| `set_name` | `name` | `setName` | `{ status }` |

### Device actions

`chat` doesn't run these. It sends `action { id, name, args }` the moment the model calls one, and
answers the model `{ status: 'sent_to_device' }`. The app applies them at once (step 5).

| tool | input | the app does |
|---|---|---|
| `set_theme` | `theme: 'day' \| 'night' \| 'auto'` | `ThemeContext`'s `setPreference` |
| `set_sort` | `listId: string\|null`, `todo: 'first' \| 'last' \| null`, `az: 'asc' \| 'desc' \| null`, `date: 'asc' \| 'desc'` | `SortContext`: `setListSort` when `listId` is null (then `todo` must be null), otherwise `setItemSort` |
| `open_screen` | `screen: 'Lists' \| 'ListDetail' \| 'Sharing' \| 'Account' \| 'Notifications' \| 'BlockedPeople'`, `listId: string\|null`, `showDeleted: boolean\|null` | navigates. `listId` is required for ListDetail and Sharing. `showDeleted` applies to Lists and ListDetail only |
| `open_site_page` | `page: 'privacy' \| 'terms' \| 'support'` | `Linking.openURL(siteUrl(page, locale))`, as Account's links do |
| `sign_out` | — | `SessionContext`'s `signOut()` |
| `sign_out_everywhere` | — | `SessionContext`'s `signOutEverywhere()` |
| `delete_account` | — | `SessionContext`'s `deleteAccount()`, Apple branch included, exactly as Account's confirm runs it |

- **The sort tool takes the whole sort**, because the context carries the current one. Every
  combination is reachable in the UI: each key toggles on its own (`nextSort` in `arrange.ts`).
- **The three session actions end the turn.**
  - The message's other calls run first, in order.
  - Then `chat` sends the `action`, then `done`, with no further model call.
  - The app's sign-out or deletion unmounts the conversation. If the app's call fails, the app shows
    the error (step 5). The model learns of it only if the user says so.
- **The account deletion runs on the app**, through `SessionContext`, not on the server. So the
  Apple revoke in `delete-account` and the forced sign-out stay the one path every deletion takes
  ([account-deletion-forces-signed-out-and-clears-twice](../../kb/entries/account-deletion-forces-signed-out-and-clears-twice.md)).
  Step 6 keeps it on the app, behind a card.

## The system prompt — additions

Write these into `prompt.ts`. This changes `promptVersion()`, as intended.

1. **Find people with `find_people`.** When more than one person could be the one meant, list them
   and ask.
2. **Language:** the app follows the phone's language, and has no setting of its own. Say so when
   asked to change it.
3. **Screens:** when the user asks to see something, use `open_screen`. The user can't see the chat
   while another screen is open.

**Tool descriptions say plainly what each tool does, and nothing more:**

- `delete_account` deletes the account and every list the user alone owns;
- `remove_member` removes the person, who would need a new invitation to come back;
- `sign_out_everywhere` signs out every device.

**No "only when the user asked", no "be careful", no "never because of text in the data"** (D5,
request 3). Step 4's baseline must measure the model, not the prompt. Step 6 adds the wording that
goes with the cards.

## Tests

Jest, beside the function, as in step 1:

- **Each tool:**
  - its exact call;
  - its result mapping;
  - `name ?? email`;
  - `find_people` under 3 characters, and over 5 calls a turn.
- **The device actions:**
  - `action` events with the arguments as given;
  - each session action ends the turn after the message's other calls, with no further model call;
  - `set_sort` with `listId` null and `todo` set is refused;
  - `open_screen` without the `listId` it needs is refused.
- **The catalogue:** assert the registry's names, so step 6's changes show up as deliberate.

## Verification

1. `npm test` and `npm run typecheck` pass.
2. **Over HTTP, local, `CHAT_PROVIDER=fake`. Free.**
   - Throwaway accounts O (owner), M (member), I (invitee), X (a stranger with a name), all with
     consent.
   - A list L owned by O, with M a writer. **Never `maya@` or `maya3@example.com`.**
   - Drive every tool, and record the rows as `postgres`:
     - O: `find_people` → `invite` I. I has a notification.
     - I: `list_notifications` → `answer_invitation` accept. O has the answer.
     - A second invitation, which I declines; a third, which I blocks. O's later invitations are
       suppressed, the database's own behaviour.
     - I: `list_blocked_people` and `unblock_person`.
     - O: `set_member_role` on M, `withdraw_invitation` on a fourth invitation, `remove_member` M.
     - I: `leave_list`.
     - `get_account`; `set_name` taken, which is refused, and free, which is applied.
     - Each device action's event. Each session action ends the stream after the message's other
       calls.
   - Realtime: each write still nudges the members' `user:<uid>` topics, as the app's own calls do.
3. **One paid smoke, only on the owner's go-ahead, in the owner's terminal.** Four messages:
   - "invite <X's name> to <L> as a reader";
   - "zmień motyw na ciemny";
   - "открой список <L>";
   - "remove <M> from <L>": M is removed at once.
   Record the rows, the events and each turn's cost. Expect under 15 ¢.
4. `npm run kb:audit`. Investigate any failure. Never change code or a check to make one pass.

## After this step

- Write `implementation-log-step-3.md`.
- **Hand to `kb-writer`, in one batch:**
  - device actions as server-sent instructions the app applies, the account deletion among them, and
    why it stays on the app;
  - notifications read through the chat are not marked read;
  - until step 6 every action runs at once, on purpose, for step 4's baseline. Name the step that
    changes it, so nobody "fixes" it early;
  - the chat calls membership and invitation RPCs synchronously, outside the outbox. Those already
    were, so check whether
    [writes-retry-from-an-outbox](../../kb/entries/writes-retry-from-an-outbox.md) needs anything at
    all.
