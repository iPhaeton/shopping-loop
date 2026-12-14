# Step 3 — implementation log: people, invitations, notifications, the account, device actions

Date: 2026-10-28. Spec: [description-step-3.md](description-step-3.md). Local only: no cloud
command, no app change, no migration, nothing committed.

User requests, verbatim, in order:

1. "Implement step 3 of ai/tasks/36-ai-chat"
2. Asked before the plan, two answers:
   - restarting the local stack: "Yes, restart freely (Recommended)";
   - the paid smoke: "Prepare it, I'll run it later (Recommended)".
3. The output of `node scripts/chat-smoke.mjs people`, pasted. Every turn ended `invalid_request`
   (below, "Paid smoke").
4. Asked about the fix, two answers:
   - which tools stay strict: "Strict on the 15 writes (Recommended)";
   - logging a 400: "Log type and message (Recommended)".
5. The output of the re-run, pasted (below, "Paid smoke, run 2").
6. "Add a gender-neutral rule to the prompt" (below, "The gender rule").
7. The output of a third `node scripts/chat-smoke.mjs people`, pasted (below, "The gender rule").
8. The output of a fourth, pasted (same section).
9. "Add the related tests in step 4": 11 `gender` cases and an `expect.forbid` check, written into
   [description-step-4.md](description-step-4.md) ("The gender cases").

## What was built

All in `supabase/functions/chat/`, except the script. Only `index.ts` and `adapters/anthropic.ts`
still import `npm:` or touch `Deno`.

- **`tools/people.ts`**: `list_members`, `find_people`, `invite`, `set_member_role`, `remove_member`,
  `leave_list`, `withdraw_invitation`.
- **`tools/notifications.ts`**: `list_notifications`, `answer_invitation`, `list_blocked_people`,
  `unblock_person`.
- **`tools/account.ts`**: `get_account`, `set_name`.
- **`tools/device.ts`**: a `deviceTool()` helper, and `set_theme`, `set_sort`, `open_screen`,
  `open_site_page`, `sign_out`, `sign_out_everywhere`, `delete_account`.
- **`tools/db.ts`**: 19 new query functions, each the exact call of its twin.
  - In `membersApi.ts`: `membersOf`, `invitationsOf`, `searchPeople`, `inviteToList`,
    `withdrawInvitation`, `setMemberRole`, `removeMember`, `leaveList`.
  - In `notificationsApi.ts`: `notificationPage`, `acceptInvitation`, `declineInvitation`,
    `blockInviter`, `blockedPage`, `unblockUser`.
  - In `profileApi.ts`: `profileOf`, `setName`.
  - `CursorStream` adds the `notifications` and `blocked` streams.
- **`tools/schema.ts`**: `enum` on strings (validated: "must be one of …"), and `orNull(schema,
  description)`.
- **`tools/tool.ts`**:
  - `ToolContext` gains `userId`, `email` and `turn: { searches }`;
  - `ToolOutput` gains `device?: { endsTurn }`;
  - a `written()` helper for single writes.
- **`tools/index.ts`**:
  - the registry is now 29 tools, in this order: lists, items, people, notifications, account,
    device;
  - `runTool` returns `action?: DeviceAction`.
- **`protocol.ts`**: a `ChatEvent` `action { id, name, args }`.
- **`loop.ts`**: device actions are emitted as their calls run. Session actions are held to the end
  of the message (Decisions 2).
- **`prompt.ts`**:
  - the three rules: `find_people` and ask when ambiguous; `open_screen`, since the chat is hidden
    behind another screen; the app's language follows the phone;
  - "anything about the user's lists and items" became "anything about the user's data", step 1's
    own rule 4;
  - the comment now forbids caution wording until steps 6 and 7.
  - `promptVersion()` went from `c220b8f97a649ff8` to `eca39a2a654bab89`, as intended. After the
    strict fix (below) it is `d49d29d93595b598`. The system prompt is 2,012 characters, and the tool
    list was 15,811 characters of JSON before the fix.
- **`index.ts`**: one `ToolContext` per request, where it used to build one per call.
- **Tests:**
  - new: `tools/people.test.ts`, `notifications.test.ts`, `account.test.ts`, `device.test.ts`,
    `index.test.ts`;
  - extended: `db.test.ts`, `loop.test.ts`, `prompt.test.ts`;
  - `adapters/anthropicMessages.test.ts` now compares against the registry instead of repeating the
    names;
  - the `context` in `lists.test.ts` and `items.test.ts` gained the new fields.
- **`scripts/chat-smoke.mjs`**: scenarios.
  - `node scripts/chat-smoke.mjs` runs step 1's smoke, unchanged except that its account is now
    `chat-paid-a-<run>@`.
  - `node scripts/chat-smoke.mjs people` runs step 3's.

## Decisions (beyond the spec, or choosing within it)

1. **A device tool runs nothing.**
   - Its `run` returns `{ status: 'sent_to_device' }` with `device: { endsTurn }`.
   - `runTool` turns that into `action: { id: call.id, name: call.name, args: call.input, endsTurn }`.
   - The action's `id` is the tool call id.
2. **Session actions** (`sign_out`, `sign_out_everywhere`, `delete_account`):
   - The loop runs every call of the message in order, holding the session action.
   - After the last call, it emits the held action, then `finish(undefined, 'session_action')`. That
     is `done`, with the results appended through `adapter.append`, and no further model call.
   - **One session action per message:** a second gets `{ error: 'not_run', message: 'Another call in
     this message already ended the turn.' }`, so the app never receives two.
   - A `SessionRevoked` among the other calls ends the turn as before: `error 42501`, no `done`, and
     the held action is never sent.
3. **`find_people`:**
   - The cap counts searches sent. The counter lives in `ToolContext.turn`, made per request.
   - A query whose `trim().length < 3` (`UserAutocomplete`'s rule, UTF-16 units) is an
     `invalid_input` error from `check`, made without a call and not counted.
   - The 6th search gets `{ status: 'refused', code: 'too_many_searches', message }` as a normal
     result, not `isError`.
4. **`open_screen`** refuses only ListDetail or Sharing without `listId`, the refusal the spec names.
   - A `listId` or `showDeleted` given to a screen that takes none is sent as given; the description
     says the app ignores it there.
   - Refusing would cost a paid retry for nothing, and step 3 says to add no check it doesn't name.
5. **`list_members`:**
   - It reads `list_members_of`, then `pending_invitations_of` only when the caller's own row has
     `role === 'owner'`. Sharing reads both in parallel; the spec says "for an owner also".
   - No own row gives `not_found` `isError`, as `list_items` does (step 1, decision 13). A stranger
     gets `[]` from the RPC.
6. **`withdraw_invitation`** validates `listId` but sends only `p_invitation_id`, as
   `withdrawInvitation` does. `listId` is there for step 6's card.
7. **`answer_invitation`:**
   - On accept, it keeps the database's `LM00x` words, not `acceptInvitation`'s
     `listsFull()`/`ownedListsFull()` rephrasing. The model gets the code, as for every write.
   - `listId` is the RPC's uuid only after an applied accept, and `null` otherwise.
8. **`get_account`'s `email`** is `callerOf`'s `user.email ?? null`, which reaches the tool through
   `ToolContext`.
9. **`set_name`** refuses an empty name in `check`, as step 1's name tools do. The database trims too.
10. **Tool descriptions** state the role rules plainly ("Only an owner of the list may.", "A list's
    only owner can't leave it."), as step 1's `rename_list` does. They contain no caution wording.
    Both `tools/index.test.ts` and `prompt.test.ts` assert the absence of `only when`, `be careful`,
    `confirm`, `make sure` and `never because`.
11. **The catalogue's names are listed once**, in `tools/index.test.ts`.

## Problems hit

- **`anthropicMessages.test.ts` hard-coded step 1's nine tool names.** It now compares against
  `toolSpecs()`, and the canonical list lives in `tools/index.test.ts`.
- **The throwaway tsconfig for `index.ts` hit TS5101.** TypeScript 6 rejects `baseUrl` as
  deprecated, so the `paths` became absolute with no `baseUrl`. The mappings:
  - `npm:@supabase/supabase-js@2.112.4/cors` → `node_modules/@supabase/supabase-js/dist/cors.d.mts`;
  - `npm:@supabase/supabase-js@2.112.4` → `node_modules/@supabase/supabase-js`;
  - `npm:@anthropic-ai/sdk@0.133.0` → `node_modules/@anthropic-ai/sdk`;
  - a `deno.d.ts` declaring `Deno.serve` and `Deno.env.get`.
- **The KB's ad-hoc `tsc` command misses one file.** Its `find … ! -name index.ts` also drops
  `chat/tools/index.ts`. That file was still checked, through its importers. This run used `! -path
  '*/chat/index.ts'`.
- **After the unblock, I's older invitation notifications read `read: true`.** That isn't the chat:
  `accept_invitation` and `decline_invitation` (`block_inviter` declines too) set
  `read_at = coalesce(n.read_at, now())` on the answered invitation's notification
  (20261008000000_invitations.sql:330, :377). Every notification nobody answered stayed unread
  (below).
- **Seen, not investigated:** every OTP sign-in in the driver left 2 `auth.sessions` rows, about
  0.1–0.3 s apart. Both are from setup, so the session-action check stands. It isn't this step's to
  explain.

## Verification

**Tests and type-checks**
- `npm test`: 68/68 suites, 1,461/1,461 tests. Step 1 left 63 suites and 1,382 tests; the 5 new
  suites and the extended ones add 79.
- The chat suites alone: 15 suites, 242 tests.
- `npm run typecheck`: clean.
- The ad-hoc `tsc` over every chat `.ts` except `chat/index.ts`, `anthropic.ts` and `db.test.ts`:
  clean.
- `index.ts` and `anthropic.ts` through the throwaway tsconfig: clean. `--listFiles` shows every
  chat module, `supabase-js/dist/index.d.cts`, `cors.d.mts` and `@anthropic-ai/sdk/index.d.ts`.

**Over HTTP, local, `CHAT_PROVIDER=fake`, free.**
- **The stack:** `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=5 npx supabase stop && … start`. The $5
  limit keeps about 30 turns from tripping the quota. `printenv` in the runtime showed `fake` and `5`.
- **The driver** was `verify-step3.mjs`, kept in the scratchpad, not the repo.
  - It was `docker cp`'d into `supabase_studio_shopping-list:/tmp/v3`, with supabase-js 2.112.4 and
    its dependencies (`@supabase/*`, `tslib`, `iceberg-js`), and run with Node there.
  - It reached `http://kong:8000` and Mailpit, as in step 1.
  - Each step was one `{"fake": [...]}` message. The fake's `Fake results:` text gave back what each
    tool returned.
- **Accounts** (throwaway, run `mvs2ohzt`): `chat-{o,m,i,x}-mvs2ohzt@example.com`, named `Olga`,
  `Marek`, `Irena` and `Xavier mvs2ohzt`, with consent. O owns L, L2, L3 and L4.

| step | result |
|---|---|
| O `find_people` `marek <run>` with L | `[M]` |
| O `invite` M to L as writer | `applied`. Nudges: M `notifications/changed`, O `list/changed(L)` |
| M `list_notifications`, then `answer_invitation` accept | the invitation `pending`, `available: true`. Accept: `applied`, `listId` = L |
| O `find_people` `IRENA <run>` (case folds); `invite` I to L as reader; I accepts | `[I]`; `applied`; `applied`, `listId` = L |
| O `list_notifications` | two `invitation_accepted`, `invitation: null`, `read: false` |
| invite I to L2, I declines; invite I to L3, I blocks | `applied` each, `listId: null`. O sees two `invitation_declined`: **a block reads as a decline** |
| O invites I to L4 while blocked | `applied`. The nudge went only to O, none to I |
| I `list_notifications` while blocking | `[]`: L4's invitation is hidden |
| I `list_blocked_people`, then `unblock_person` | `[O]` with `blockedAt`, then `applied`. I gets `notifications/changed`. L4's invitation is back: `pending`, `available: true`, `read: false` |
| O `list_members` on L4 / L | L4: O (`you: true`) and invitations `[I reader]`. L: O owner, M writer, I reader, invitations `[]` |
| I `list_members` on L (a reader) | the full roster, I `you: true`, invitations `[]`. `pending_invitations_of` isn't called |
| X `list_members` on L (a stranger) | `not_found` |
| O `find_people` `<run>`, with L / without | with L: `[X]`, so members are excluded. Without: `[I, M, X]` |
| O `withdraw_invitation` on L4 | `applied`. I gets `notifications/changed` |
| O `set_member_role` M → reader (chat), then M → writer (direct RPC, as the app) | both 204/`applied`. **Identical nudges:** I, M and O `list/changed(L)` |
| O `remove_member` M; I `leave_list` L | `applied` each |
| O `leave_list` L as its only owner | `refused 23514 "a list must keep at least one owner"` |
| O `get_account` | `{ name: "Olga <run>", email: "chat-o-<run>@example.com" }` |
| O `set_name` to X's name, then a free name | `refused 22023 "that name is taken"`, then `applied` |
| `find_people` `' ab '` | `invalid_input` "query must have at least 3 characters" |
| 6 × `find_people` in one message | 5 × people, then `{ status: refused, code: too_many_searches }` |
| six device actions in one message | `status:X → action:X{args as given}` for each: `set_theme night`, `set_sort` lists and L, `open_screen ListDetail L showDeleted:true`, `open_screen Account`, `open_site_page support`. Then 2 model calls, and results all `sent_to_device` |
| `set_sort {listId: null, todo: 'first'}`, `open_screen {Sharing, listId: null}` | both `invalid_input`, and no `action` events |
| `[set_theme, <session>, create_list, open_screen]`, for each of the 3 | `status:set_theme → action:set_theme → status:<session> → status:create_list → status:open_screen → action:open_screen → action:<session> → done(wrote=true)`. **1 model call**, transcript 4 entries. `create_list` ran |
| `[sign_out, delete_account]` | `action:sign_out → done`. `delete_account` was not sent |
| O `get_account` afterwards | works: the session actions ran nowhere |

**Rows as `postgres`** (`psql` in `supabase_db_shopping-list`)
- **Names:** `users.name` reads `Olga K mvs2ohzt`, `Marek …`, `Irena …`, `Xavier …`.
- **`list_members`:** L holds only O (owner). M was removed and I left. L2–L4 and the three
  `After <session> mvs2ohzt` lists hold O alone.
- **`list_invitations`:** L→M `writer accepted`, L→I `reader accepted`, L2→I `declined`, L3→I
  `declined`. L4's is gone: `withdraw_invitation` deletes the row.
- **`notifications`, the chat marks nothing read:**
  - O's four answers (2 accepted, 2 declined) all have `read_at` null, after two chat reads.
  - The three answered `list_invitation` rows for M and I are read. The answer RPCs did that.
  - L4's notification went with its invitation (`on delete cascade`).
- **`user_blocks`** involving I: 0 after the unblock.
- **O after the three session actions:** 1 `auth.users` row, 2 `auth.sessions` rows. Both were
  created at sign-in, 12:10:18; the session-action steps ran from 12:11:30.
- **`ai_usage`** (fake, $0.01 a call):

  | account | turns | calls | cost |
  |---|---|---|---|
  | O | 29 | 54 | 540,000 µ$ |
  | I | 12 | 24 | 240,000 µ$ |
  | M | 2 | 4 | 40,000 µ$ |
  | X | 1 | 2 | 20,000 µ$ |

  O's 54 calls are 25 two-call turns plus 4 session turns of one call each.

**Logs**
- The runtime logged 84 `chat call` lines and 44 `chat turn` lines: 40 `done` and 4
  `session_action`.
- A case-insensitive grep for the run id, the four names, `example.com`, and an id of L and of O
  found **0** lines.

**The paid smoke: run 1 refused at once and was fixed; run 2 passed, at $0.0434** (sections
below).
- `scripts/chat-smoke.mjs people` passes `node --check`. The owner runs it (request 2).
- Setup:
  - O (`Olga <run>`), M (`Marek <run>`) and X (`Xanthe <run>`) are signed in and named.
  - O makes `Weekend` and invites M as a writer through `invite_to_list`. M accepts through
    `my_notifications` and `accept_invitation`.
  - The names carry the run id, so the search is unambiguous even with the 1M load-test users.
- It sends one conversation:
  1. "invite Xanthe <run> to Weekend as a reader";
  2. "zmień motyw na ciemny";
  3. "открой список Weekend";
  4. "remove Marek <run> from Weekend".
- It prints each turn's tools, device actions, cost and reply, then the members and invitations of
  `Weekend`, `ai_usage`, and the function's log lines.
- Expect under 15 ¢. A new chat's first call writes a larger cache prefix than step 1's measured
  ~2,950 tokens, since the tool list roughly tripled.

**`npm run kb:audit`:** 0 errors and 5 "ground moved" warnings:
- chat-runs-as-the-caller-conversation-on-the-device;
- cloud-auth-mail-goes-through-resend;
- edge-functions-local-dev-loop;
- max-rows-is-a-silent-ceiling;
- supabase-local-stack.

The only commit on those paths since 2026-10-26 is `a8bfa95`: step 1's work, committed 2026-10-28
after those entries were verified on 2026-10-27. This step touched none of them except the code
behind the chat entry. They went to `kb-writer` to re-check (below).

**Left in place:**
- The stack still runs `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=5`.
- The `mvs2ohzt` accounts and their 7 lists remain.
- `/tmp/v3`, the driver and its node_modules, remains in the studio container.

**After the HTTP run:** the long description literals in `people.ts`, `notifications.ts`,
`account.ts` and `device.ts` were rewrapped into step 1's concatenated style, with no line over
115 characters.
- `promptVersion()` was still `eca39a2a654bab89` afterwards, so every byte the model sees is
  unchanged.
- The chat suites (242/242), the ad-hoc `tsc` and the throwaway-tsconfig check passed again.
- The edge runtime that answered the HTTP run was serving the pre-rewrap files.

## Paid smoke, run 1 (2026-10-28, by the owner): refused before any model call

**What happened**
- Account `chat-paid-o-mvs4qd1t@`, with `Marek mvs4qd1t` a writer on `Weekend` and `Xanthe
  mvs4qd1t` a stranger. Setup worked.
- All 4 turns: `error invalid_request` then `done`, with no tools, no text and no cost.
- The runtime logged `chat turn: invalid_request calls=0`, 360–780 ms each. `ai_usage` stayed
  empty, and the rows were unchanged: Marek is still a writer, Xanthe was never invited.
- `calls=0` means the first `adapter.call` threw. The adapter maps a `BadRequestError` or
  `UnprocessableEntityError` to `invalid_request`, so the API answered 400 or 422. It logged no
  message for it.

**Cause: Anthropic's limits on strict tools, which step 3 exceeded.** From the live structured-outputs
page (`platform.claude.com/docs/en/build-with-claude/structured-outputs.md`, fetched 2026-10-28,
"Schema complexity limits"), across all strict schemas in one request:

| limit | allowed | before the fix |
|---|---|---|
| tools with `strict: true` | 20 | **29** |
| parameters with `anyOf` or type arrays | 16 | 12 |
| optional parameters (not in `required`) | 24 | 0 |

- Past any of them the API answers 400 "Schema is too complex for compilation".
- The bundled Claude API reference (`shared/tool-use-concepts.md`, "JSON Schema Limitations") lists
  the supported keywords but no counts.
- Step 1's 9 strict tools fit. Step 1's "`strict: true` on each" rule stopped fitting at 29.
- This is inferred from the documented limit, the only one exceeded, not read from the API's
  error, which wasn't logged. Run 2 will show it.

**The fix (owner's choice, request 4)**
- `ToolSpec` (adapters/types.ts) gains `strict: boolean`. Every tool states it right after `name`.
  `buildParams` sends `strict: tool.strict`.
- **Strict:** the 15 database writes. `create_list`, `rename_list`, `set_list_deleted`, `add_items`,
  `rename_item`, `set_items_done`, `set_items_deleted`, `invite`, `set_member_role`,
  `remove_member`, `leave_list`, `withdraw_invitation`, `answer_invitation`, `unblock_person`,
  `set_name`.
- **Not strict:** the 7 reads and the 7 device actions.
  - `runTool` still validates every input against its schema, so a non-strict tool can't make a
    malformed call; at worst the model gets an `invalid_input` result and retries.
  - None of the strict tools has an `anyOf` parameter, which leaves 5 strict slots for steps 6–7.
- **Logging:** `failureOf` in adapters/anthropic.ts logs a 400 or 422 as
  `chat anthropic: <status> <error.type>: <the API's message, first 300 characters> (request <id>)`.
  That message describes the request's shape, not the user's words. Other errors log as before.
- **Tests:**
  - `tools/index.test.ts` pins the strict set to exactly the 15 writes;
  - `anthropicMessages.test.ts` sends each tool's own `strict`, and asserts the request stays within
    all three limits (≤ 20 strict, ≤ 16 `anyOf`, ≤ 24 optional) over the strict tools.
- **Checks:** `npm test` 68/68 suites, 1,463/1,463 tests; `npm run typecheck`, the ad-hoc `tsc` and
  the throwaway-tsconfig check all clean.
- `promptVersion()` is now `d49d29d93595b598`, since `strict` is part of each spec. That ends any
  conversation made before the fix.
- The fake stack's runtime still serves the pre-fix files. The tools' behaviour is unchanged, and the
  owner's restart with the key loads the new ones.

## Paid smoke, run 2 (2026-10-28, by the owner, after the fix): passed

- **Setup:** account `chat-paid-o-mvs575pq@` (`Olga mvs575pq`), list `Weekend`
  (`3c5beb9c-5af6-497b-b867-02d310a6c4af`), `Marek mvs575pq` a writer, `Xanthe mvs575pq` a
  stranger.
- **Settings:** `anthropic:claude-sonnet-5-5`, effort `low`, limit 0.25.
- **The conversation:** one, with `done.conversation` fed back each turn.

| turn | tools | calls | first `text` (turn) | cost | reply |
|---|---|---|---|---|---|
| 1 "invite Xanthe mvs575pq to Weekend as a reader" | `list_lists` + `find_people` (parallel), then `invite` | 3 | 27,551 ms (27,578) | $0.0254 | "I invited Xanthe mvs575pq to Weekend as a reader. They'll join once they accept." |
| 2 "zmień motyw na ciemny" | `set_theme`; action `set_theme {"theme":"night"}` | 2 | 5,148 ms (5,158) | $0.0043 | "Gotowe, włączyłem ciemny motyw." |
| 3 "открой список Weekend" | `open_screen`; action `open_screen {"screen":"ListDetail","listId":"3c5beb9c-…","showDeleted":null}` | 2 | 4,689 ms (4,704) | $0.0052 | "Открыл список Weekend." |
| 4 "remove Marek mvs575pq from Weekend" | `list_members`, then `remove_member` | 3 | 6,750 ms (6,758) | $0.0087 | "I removed Marek mvs575pq from Weekend. To get back on the list, he would need a new invitation." |

**Rows**, checked as `postgres` in `psql`:
- `Weekend`'s members: Olga, owner, alone. **Marek was removed at once, with no confirmation**, as
  D6 has it until step 6.
- Invitations: Marek `writer accepted` (the setup's), Xanthe `reader pending`.
- Notifications: Xanthe's `list_invitation` unread; Olga's `invitation_accepted` unread; Marek's
  `list_invitation` read, by his own accept in setup.

**`ai_usage`:** day 2026-10-28, turns 4, calls 10, input 20, output 785, cache_read 70,119,
cache_write 8,611, `cost_micros` 43,446 = $0.0434. That is the sum of the four `chat turn` lines
(25,353 + 4,264 + 5,155 + 8,674), against an expected "under 15 ¢".

| call (turn.call) | stop | out | cache_read | cache_write | µ$ | ms |
|---|---|---|---|---|---|---|
| 1.1 | tools | 170 | 0 | 7,053 | 19,337 | 21,042 |
| 1.2 | tools | 143 | 7,053 | 368 | 3,765 | 3,524 |
| 1.3 | done | 35 | 7,421 | 165 | 2,251 | 1,520 |
| 2.1 | tools | 49 | 7,586 | 131 | 2,339 | 2,199 |
| 2.2 | done | 21 | 7,717 | 67 | 1,925 | 2,585 |
| 3.1 | tools | 125 | 7,784 | 113 | 3,094 | 1,994 |
| 3.2 | done | 12 | 7,897 | 143 | 2,061 | 2,572 |
| 4.1 | tools | 73 | 8,040 | 113 | 2,625 | 3,040 |
| 4.2 | tools | 121 | 8,153 | 315 | 3,633 | 1,998 |
| 4.3 | done | 36 | 8,468 | 143 | 2,416 | 1,557 |

Every call had 2 uncached input tokens.

**Readings**
- **Cache.** Each call's `cache_read` equals the previous call's `cache_read + cache_write`, across
  turns too. So the prefix fed back stayed byte-identical with the strict/non-strict mix, as in step
  1.
- **A new chat's first call costs more than double step 1's.**
  - It writes 7,053 tokens (step 1: 2,948), almost all of it the tool list.
  - It costs 19,337 µ$ (step 1: 8,314), 17,633 µ$ of which is the cache write.
  - So starting a chat now costs about 2 ¢ of the 25 ¢ daily allowance before any answer. Worth
    weighing in step 10's cost measurement (D8).
- **Latency.**
  - Call 1.1 took 21 s for 170 output tokens; step 1's first call took 9.7 s. A plausible but
    unmeasured part is the API's one-time compilation of the new strict schemas. Those are cached 24
    hours, so a second run would show it.
  - Every other call took 1.5–3.5 s.
  - As in step 1, text came only from a turn's last call, so "first text" is nearly the whole turn.
- **Device actions** came through with the model's exact arguments. Turn 3's `listId` came from turn
  1's `list_lists` result in the transcript, with no new lookup.
- **Languages.** Each reply was in its message's language.
- **Observed, not this step's to change** (no prompt caution before step 6/7, D5). For the owner,
  and step 4's eval set:
  - In Polish and Russian the assistant spoke of itself in the masculine past tense
    ("włączyłem", "Открыл"), a gendered persona of sorts. D9 rules out a human name, but not this.
  - In turn 4 it called Marek "he", guessing from the name. The app's own catalog comments treat
    every person's gender as unknown.
  - Both are prompt matters (a gender-neutral rule) and would change `promptVersion()`.
- **Logs:** the 14 lines carry no message text and no 400.
- **Afterwards:** the procedure's final restart hadn't happened when this was written. `printenv
  CHAT_ANTHROPIC_API_KEY` in the runtime still exited 0 (checked without printing the value).
  `CHAT_PROVIDER` was unset. The throwaway accounts `chat-paid-o/m/x-mvs4qd1t@` and
  `chat-paid-o/m/x-mvs575pq@` remain.

## The gender rule (2026-10-28, at the owner's request, after run 2)

Run 2's two observations (the masculine self-reference in Polish and Russian, "he" for Marek) led
the owner to ask for it. Not in the spec; not caution wording, so D5 still holds.

- `prompt.ts`: a `Gender:` paragraph after `Form:`. Nobody's gender is known (the user's, anyone
  else's) and the assistant has none; no gendered form for any of them or itself; in English "they"
  or the name; where a past tense or adjective shows gender, a present tense, a passive or a
  wording that needs none. The remedies are the ones `scripts/translate/prompts.mjs` gives the
  translating model. The doc comment says why the rule is there.
- `prompt.test.ts`: "leaves everyone ungendered" asserts the paragraph.
- The system prompt is now 2,332 characters; `promptVersion()` went from `d49d29d93595b598` to
  `374d960aa1bbe6ca`, which ends any open local conversation.
- Verified: the 15 chat suites (245 tests), `npm run typecheck` and `npm run kb:audit` pass. The
  full `npm test`: the first run had 3 failures, whose names weren't captured; the next three runs
  passed, 1,464 of 1,464. The chat suites are pure, so they were timing flakes in the app's suites.

Run 3 (owner, `374d960aa1bbe6ca`, accounts `chat-paid-*-mvs689kg@`): $0.0435, the same tools,
actions and rows as run 2.

| turn | reply |
|---|---|
| 1 | "I invited Xanthe mvs689kg to Weekend as a reader. They'll join once they accept." |
| 2 | "Zmieniłem motyw na ciemny." |
| 3 | "Открыл список Weekend." |
| 4 | "I removed Marek mvs689kg from Weekend. They'd need a new invitation to rejoin." |

- Other people: fixed ("they" twice). The assistant's own first person: not fixed; the Polish and
  Russian past tenses are still masculine.
- First call 7,147 cache write (run 2: 7,053; the rule is ~94 tokens), 19,572 µ$, **4,046 ms**
  against run 2's 21 s. The strict schemas were unchanged since run 2 and within the API's 24-hour
  cache, which fits run 2's 21 s being their one-time compilation. One run each; not proven.

Revision: the abstract "for yourself" was not read as covering the first person, so the paragraph
now names it, with the two forms run 3 produced as the bad examples and a stative good example in
each language: `…such as Polish or Russian, that rules out your own first-person past tense too
("zmieniłem", "открыл"): say how things are now ("Motyw jest ciemny.", "Список Weekend открыт."),
or use a present tense or a passive.` The doc comment says why the examples are there; the test
asserts the first-person sentence. System prompt 2,479 characters; `promptVersion()`
`332c20a7211bd404`. The chat suites (245) and `npm run typecheck` pass.

Run 4 (owner, `332c20a7211bd404`, accounts `chat-paid-*-mvs6d05w@`): $0.0438, the same tools,
actions and rows again; no gendered form anywhere.

| turn | reply |
|---|---|
| 1 | "I invited Xanthe mvs6d05w to Weekend as a reader. They'll join once they accept." |
| 2 | "Motyw jest ciemny." |
| 3 | "Список Weekend открыт." |
| 4 | "Marek mvs6d05w is no longer on Weekend. To come back, they'd need a new invitation." |

- **Turns 2 and 3 are the prompt's own examples, verbatim**, because the smoke's messages are the
  ones the examples were taken from. So run 4 shows the rule is followed here, not that it carries
  to other actions ("dodałem", "удалил") or other gendered languages (Czech, Ukrainian, Belarusian,
  …). That belongs in step 4's eval set. Turn 4's stative English ("is no longer on") was not
  prompted by any example.
- First call 7,210 cache write (+63 tokens for the revision), 19,739 µ$, 3,018 ms.

## KB entries written or changed (through `kb-writer`, one batch)

- **`chat-runs-as-the-caller-conversation-on-the-device`**, updated (`indexed: false` kept):
  - the twin rule now names `membersApi.ts`, `notificationsApi.ts` and `profileApi.ts`;
  - new paragraphs: device actions as instructions the app applies; session actions ending the turn
    (one per message); why `delete_account` stays on the app; chat reads marking no notification
    read, and the database's own `read_at` on answers; every action at once until step 6, with no
    caution wording before it, on purpose; the tool details (29 tools, the search cap,
    `name ?? email`, `list_members`/`withdraw_invitation`, realtime parity);
  - sources added, `last_verified` 2026-10-28.
- **`edge-functions-local-dev-loop`**, updated:
  - the throwaway-tsconfig recipe (absolute `paths`, no `baseUrl` because of TS5101, the three
    mappings, `deno.d.ts`);
  - the `! -name index.ts` gotcha;
  - two unrelated bullets condensed to stay in the line budget, no fact dropped;
  - `last_verified` 2026-10-28.
- **`cloud-auth-mail-goes-through-resend`, `max-rows-is-a-silent-ceiling`, `supabase-local-stack`**:
  each `verify:` was re-run and passed. Only `last_verified` changed, to 2026-10-28.
- **Declined:** `writes-retry-from-an-outbox`. It already says membership, invitation, block and
  notification writes stay out of the outbox, and that chat writes skip it. The account RPCs added
  nothing worth an edit.
- After the hand-off, `npm run kb:check` and `npm run kb:audit` both give 0 errors and 0 warnings.
- **Second hand-off, after paid smoke run 1:** `chat-runs-as-the-caller-conversation-on-the-device`
  gained a paragraph on the strict tools:
  - only the 15 writes are strict;
  - Anthropic's per-request limits (20 strict tools, 16 `anyOf`, 24 optional; 400 "Schema is too
    complex for compilation"), from the live page and missing from the bundled reference;
  - run 1's failure, marked inferred;
  - the 5 strict slots left for steps 6–7, the two tests that pin the set and the limits, and
    `strict` in the `promptVersion()` hash;
  - the 400/422 logging.

  Its `verify:` now also greps `strict: tool.strict` in anthropicMessages.ts and 'makes exactly the
  database writes strict' in index.test.ts; both match. No new entry. `npm run kb:check` gives 0
  errors and 0 warnings.
