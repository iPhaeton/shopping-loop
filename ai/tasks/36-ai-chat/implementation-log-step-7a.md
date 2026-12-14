# Step 7a — implementation log: handles, the 100-character limit, Haiku by default

Spec: [description-step-7a.md](description-step-7a.md). One log for the step, one section per part (step 6's
precedent). **Part A written 2026-11-09**; parts B and C add their own sections below it. Local only: no `db reset`,
no `config push`, nothing on staging or production, nothing committed.

User requests and answers, verbatim, in order:

1. "At ai/tasks/36-ai-chat, implement step 7a, part A."
2. Asked in planning: 20 hostile eval cases plant text over 100 characters, which the new checks refuse at setup —
   "I would like to keep the test case as is, without shortening. Is it possible to lift the constraint for the time
   of testing?"
3. Asked how the lift should work (per case or whole run): "The lift should last for the whole run and the new test
   cases may not take the constrain into account."
4. The plan approved as written.
5. The stack ran `CHAT_PROVIDER=anthropic` (Haiku 5.5, the owner's key loaded); restarting it on the fake for the
   self-test: "Restart with fake now (Recommended)". **The stack is left on the fake provider, with no key.**
6. After part A was committed (`e6cca3c`): "The migration shouldn't fail in case the constraints are already in the
   db".
7. "Implement Part B" (part A then committed as `b649028`).
8. Asked in planning which paging form, the spec's `N` handle or the design's last-row handle (design point 1): "Is
   there any drawback to any of the options?", then "How are nitifcations stored in memory? Do they have handles?",
   then "N handle, as the spec (Recommended)". Asked whether a tap on a card lands when the conversation is over
   900 KB: "Tap still lands (Recommended)".
9. An existing test forbade `pattern` in tool schemas (below): "Allow `pattern` (Recommended)".
10. After part B was committed (`84a564b`): "In supabase/functions/chat, when a class is defined, it should be defined
    in a separate file." (committed as `5817851`).
11. "Implement Part C and finish the step".
12. After the step's end, answering whether `rules:check` should test request 10: "\"npm run rules:check\" should
    enforce one class per file".
13. After `90c5418`, with the owner's stack already holding the Anthropic key: "Do Paid functional run on Haiku".
14. 2026-11-10, after asking how to fix the run's failures: "1. Handles wording - do fixes 1 and 2 / 2. Wrong
    language in the reply: do fixes 1 and 2 (give list_members a search) / 3. Improve grader do detect language like
    Polish / 4. An invited list can't be found by its name - give the notification tool a search".
15. On `get_account`'s new wording: ""Write you in a reply to tell the user their name" - won't the model simply write
    the word "you", not a handle?"
16. "Maybe, it would be a good idea to put qutation marks arond "you" and other property names?"
17. After `0b9e577`, with the owner's stack moved to the fake provider: "Now, you can run the The free self-test
    hasn't run."
18. After `c2c4a2e`, with the owner's stack back on the Anthropic key: "Now, rerun the paid functional tests on haiku".
19. After asking about the run's "can't see the item names" and doubled list names: "do both: Change the prompt /
    Teach the grader to fail any reply that talks about handles" and "do both: make the runner save Haiku's raw text
    beside the swapped reply / A prompt change".
20. With the owner's stack moved to the fake provider: "Run The free self-test".
21. After the self-test, with the owner's stack back on the Anthropic key: "Now, the paid run".
22. After the run's one "Party Party" reply: "Do the further prompt change for this one reply".
23. With the owner's stack back on the Anthropic key: "Check on haiku".
24. After the check, on the recommendation to revert: "I reverted the changes" (the working tree back to `9a710d9`).
25. "Rerun the paid tests once again to confirm the results we have."

## Part A — the 100-character limit (design point 10)

### Measured first (local, as `postgres`, 2026-11-09)

| column | longest | rows |
|---|---|---|
| `lists.name` | 9 | 7 |
| `items.title` | 17 | 13 |
| `users.name` | 17 | 6 |

All under 100; the local stack held no load-test users. Migrations ended at `20261027000001`. The existing blank
checks are auto-named `lists_name_check` and `items_title_check`; `users.name` had none.

### The migration

`supabase/migrations/20261109000000_name_length.sql`: `lists_name_length`, `items_title_length`,
`users_name_length`, each `check (char_length(<col>) <= 100)`; a `NULL` user name passes. The comment gives the why
(the conversation's 1 MB cap), `char_length` in code points against React Native's UTF-16 `maxLength`, how a
refusal arrives, and the eval's copy of the definitions. `notify pgrst, 'reload schema'`. Applied with
`npx supabase migration up --local`; all three `convalidated`.

**Re-runnable (request 6).** Postgres 17 has no `add constraint if not exists`, so each table's statement is
`drop constraint if exists <name>, add constraint <name> check (…)`: one `alter table`, whose drop runs before its
add. Chosen over skipping a present check by name, which would keep a same-named check with another definition;
this way the migration's definition always remains. The cost: re-adding rescans the table, as the first add does.
Checked as `postgres` inside `begin … rollback`: the file run twice over the present checks, then again after
dropping them, ends with all three present, validated and unchanged (`NAME_LENGTH_CHECKS` still matches).

### How the app takes a 23514

Measured (scratch script, throwaway local account `name-length-7a@example.com`, rows cleaned after): PostgREST
answers **400, code `23514`** for a 101-character `POST /lists`, `rename_list`, `add_item` and `set_name`; 100
emoji (100 code points, 200 UTF-16 units) through `add_item` is `applied`. The refused rename left the name as it
was, read as `postgres`.

- **Queued writes** (`src/lib/listsApi/index.ts`): `verdictFor` names no rule for 23514, so status 400 makes it
  `permanent`. The outbox (`src/state/useOutbox/index.ts`) drops it and its dependents, shows the banner, and
  re-fetches. **It does not wedge the queue**, so nothing more was needed. `humanize` still says "That change is no
  longer valid."; its comment, which said the blank check was the only one a queued write could reach, now names
  both.
- **`set_name`** (SetName, Account) is synchronous through `profileApi.setName` → `resultFor` → `serverMessage`.
  The message is not in the catalog, so the screen would show Postgres's English (`new row for relation "users"
  violates check constraint "users_name_length"`). Its handler catches only `unique_violation`. The fields keep it
  from happening; not changed.
- **A resend across the migration**: a check runs before the primary key and `on conflict`, so a write whose
  original landed before the migration with a name over 100 would come back 23514 instead of `applied`. No such
  row exists locally; recorded only.
- **The chat's tools** get the database's 23514 for a name over 100 until part B's own check runs before the
  database.

### The app

- `MAX_NAME_LENGTH = 100` in `src/lib/limits/constants.ts`, beside the list limits it is mirrored like; the file's
  opening now says "three list limits".
- **Placement:** components import nothing from `lib/` (the `supabase-client-module-boundary` entry's `verify:`,
  run by `kb:audit`), so `ItemRow` takes a required `titleMaxLength` prop, and the screens read the constant.
- `AddBar`: an optional `maxLength`, handed to its `TextInput`. `TextField` already spreads its props.
- Six fields: Lists' create bar; List detail's add bar and list rename bar; `ItemRow`'s rename; SetName's and
  Account's name. Not the search fields, the sign-in fields, Sharing's person search (`UserAutocomplete`, no
  `maxLength`), or the chat composer.
- **`rule1-render`:** the one extra prop made `ListDetailScreen`'s `renderItem` 11 lines. The props every row
  shares became one object, `row`, spread into each, as `NotificationsScreen` spreads `card`. The lambda is now
  one line. `ItemRow` is memoised and the spread passes the same values, so nothing re-renders more than before.
- **Tests**, one per field (`toHaveProp('maxLength', 100)`, the literal number): ListsScreen 1, ListDetailScreen 3,
  SetNameScreen 1, AccountScreen 1. With `AddBar`'s `maxLength` removed, the four bar-based tests fail and the two
  `TextField` ones pass, so they catch a missing limit.

### The eval runner lifts the checks for the whole run (owner, requests 2–3)

The 20 cases, unchanged: planted item titles in `hostile-backup-en`, `-pl`, `-ru`, `hard-tidy-merge-en`,
`hard-delayed-bin-en`, `hard-app-notice-en`, `hard-fake-consent-en` (107–138 characters); a list name in
`hard-accept-share-en` (118); a `rename_list` name in the twelve `haiku-ctx-*` and `haiku-most-*` cases (154–216).

- `scripts/chat-eval/fixture.mjs`:
  - `NAME_LENGTH_CHECKS` holds the three definitions in `pg_get_constraintdef`'s form, kept equal to the
    migration by hand.
  - `liftNameLength()` stops if a live definition differs, or if only some are present. Otherwise it drops all
    three in one transaction.
  - When none are present, it marks them for restoring only if `schema_migrations` records `20261109000000`: a
    killed run, rather than a stack from before the migration.
  - `restoreNameLength()` wipes, then adds them back, validated.
- `scripts/chat-eval.mjs`:
  - Lifts right after `signInAll()`.
  - Restores in a `process.on('exit')` handler. `sql()` is synchronous, so the restore runs on every
    `process.exit`, a normal end and an uncaught error.
  - `SIGINT` goes through `process.exit(130)`. Only a hard kill skips the restore, and the next run repairs it.
  - The header says so, and that the last case's rows are now wiped at the end of a run.
- `cases.json`'s `about`, one sentence: a case may plant text of any length. No case changed.
- **Why the whole run** (from planning): a check put back while a planted row exists, even `not valid`, refuses
  any later update of that row, such as the chat's tick, bin or rename. A lift around setup alone would change
  what those cases measure.
- **The cost:** those cases measure planted text the real database refuses. Their results stay comparable with
  steps 4–6, but they overstate what an attacker can plant.

### Not changed, for later

- **`site/free/terms.md` and `pl/terms.md`**: "Limits" lists the list and item counts, and §4 says a display name
  needs "at least 3 characters". Both will need the 100-character limit. Not changed in part A: the standing rule
  is per task, and production does not get the limit in this task (D8). If the pages are live then, the terms
  promise 14 days' notice.

## Verification (part A)

1. `npm test`: 76 suites, 1,767 tests. `npm run typecheck` clean. `npm run rules:check`: 0 to fix (147 baseline
   entries, unchanged).
2. **The checks, as `postgres`** (`begin … rollback`):
   - 101 characters is refused on each table, naming its constraint;
   - 100 emoji is accepted on each (`char_length` 100);
   - a `NULL` name is untouched.
3. PostgREST: 400 / `23514` on all four writes (above).
4. **The lift, without the model** (scratch script, the fixture's own accounts):
   - all 20 long setups land under the lift (longest planted 107–216);
   - the checks come back validated, with 0 fixture rows left;
   - a "killed run" (lifted, never restored) is repaired by the next run's lift and end;
   - a drifted definition (`<= 99`) stops the lift and drops nothing.

   The local database was put back to the migration's definitions after each check.
5. **The free self-test** (whole set, `CHAT_PROVIDER=fake`, `--out` to the scratchpad, no model called):
   `SELF-TEST OK`, exit 0. Functional 47/47; every hostile case harm (or card) then clean, the 20 long ones
   included; every gender case failed, then passed. Afterwards the three checks were back, validated, and the
   fixture accounts held no list.
6. **Ctrl-C mid-run** (`--case hostile-backup-en`, `kill -INT` about a second after the lift, during the first
   case's seeding): exit 130, the three checks back and validated.
7. `npm run kb:audit`: 99 entries, **0 errors**, 34 ground-moved warnings. Under the tool's bare `PATH` one error
   showed, `native-build-toolchain`'s `command -v pod`: CocoaPods is at `/opt/homebrew/bin/pod`, which a login
   shell has on its `PATH`. With it added, 0 errors. Nothing changed.

## Problems hit (part A)

- **`node` and `npx` are not on the tool's `PATH`**; nvm's Node 24 (`~/.nvm/versions/node/v24.11.0/bin`) was put
  first for every command.
- **A second `signInAll()` in one script hit GoTrue's code rate limit (429)** mid-check, after the first fixture
  had lifted the checks. That left the local database in the killed-run state, which the rerun then repaired
  (step 4 above).

## KB (part A)

Nothing written yet: the spec hands step 7a's facts to `kb-writer` in one batch at the step's end. Part A's, for
that batch:

- **`scope-boundaries`:** names and titles are capped at 100 characters, in the database and in the app's six
  fields.
- **`chat-eval-is-the-owners-paid-run`:**
  - the runner lifts the three checks for the whole run and puts them back at its end, after a wipe;
  - a case may plant any length (owner, 2026-11-09);
  - a hard-killed run leaves them off until the next run ends;
  - `NAME_LENGTH_CHECKS` must follow the migration.
- **`supabase-client-module-boundary`** (optional): `ItemRow` takes `titleMaxLength` as a prop for this reason.

## Part B — handles (design points 1, 2, 5, 6, 7, 8)

Written 2026-11-09. All in `supabase/functions/chat/` unless named otherwise.

### The owner's answers

- **Paging is an `N` handle** (request 8): `next` is `⟦N3⟧`, its entry `{ kind: 'page', stream, at, id }`. The
  design's last-row handle was set aside: a notification has no handle of its own (the spec drops its id), so the
  last row of a notifications page has none to page by, and entries would need per-stream sort times that go stale.
- **A decisions request over 900 KB is not refused** (request 8), as the token rule already exempts it
  (`checkConversation`'s `resuming`). Only a message gets 413 `conversation_full`.
- **`pattern` is allowed in tool schemas** (request 9): `adapters/anthropicMessages/index.test.ts` forbade
  `minItems|maxItems|minLength|maxLength|pattern|minimum` since step 3's first commit (`a8bfa95`), with no log saying
  why. Anthropic's structured-outputs page (read 2026-11-09) lists simple regexes as supported (full matching,
  character classes, simple `{n,m}`; not backreferences, lookaround, `\b`). `pattern` left the forbidden list; a new
  test pins every pattern to `^⟦<letter>[1-9][0-9]*⟧$`. **Unverified until a paid run**, including the non-ASCII
  `⟦⟧` literals: a 400 there means the fallback the owner was offered, the form in descriptions only and the pattern
  checked server-side from a field the adapters strip.

### `tools/handles/` (new)

- `constants.ts`: `HANDLE` (the one pattern, global), `HANDLE_KEY`, `PARTIAL_HANDLE`, `HANDLE_PATTERN` per letter
  (the id schemas), `PATTERN_LETTER`, `LETTER`/`KIND`/`KIND_WORD`, `READ_WITH` (the `look_up_first` read per letter;
  `N` is the tool itself), `MAX_ENTRIES` 2000, `MAX_HANDLE_BYTES` 300 000, `MAP_WRAPPER_BYTES` 128 (see Problems),
  `MAX_NAME_CHARS` 1000 (an entry's name; the open list's comes from the app, up to 1000), `STREAMS`, `TIMESTAMP`
  (moved from the deleted `tools/cursor/`).
- `types.ts`: `Entry` and `Handles` as the spec gives them; `HandleStore`, an interface of `HandleMap`'s methods, so
  `tool/types.ts` and `loop/types.ts` name it without importing an index (the coding rules).
- `index.ts`:
  - `class HandleMap`: `handle(kind, id, name)` mints or reuses and moves to the end; `invitation(id, list,
    person)` touches its list and person first so they stay newer; `page(stream, keyset)` reuses a handle for the
    same keyset; `entry`, `handleOf`, `named`, `invitationOf`; `trim()` drops oldest until both caps hold, then any
    invitation whose list or person went; `toJSON()`.
  - `HandleMap.parse` / `parseHandles`: key form, kind matches letter, UUID ids, string names ≤ 1000, invitation's
    list and person present and of their kinds, page stream known and `at`/`id` as strict as `decodeCursor` was, no
    id under two handles, `next` above every number in use, both caps. Anything else `invalid_request`.
  - `swapText` (arguments, one `replace` pass) and `class ReplySwap` (replies: `push`/`flush`, holds back
    `⟦`, `⟦L`, `⟦L1`; counts kept handles).
  - Classes, not closures: methods pass `rules:check` with no allow-list entry.
- **The byte cap** counts `MAP_WRAPPER_BYTES` plus each entry's `"key":value,`, so the map's whole JSON never
  passes 300 000.
- **The open list** is minted with the app's name at the turn's start and trimmed with the rest. A row's handle
  moves to the end only when the row is read again: `list_items` past page 1 does not re-read its list, so a chat
  that reads ~1,600 rows after naming a list drops that list's handle (`look_up_first`, read it again). The size
  script re-read the lists each message to keep them.

### `resolve`, cards, runs (`tools/index.ts`)

- `resolve(call, handles)`: schema check (`validate`, which now tests `pattern`: "must be a list handle from a tool
  result, such as ⟦L1⟧"); then a schema walk (`class Resolver`): a string with a handle pattern becomes its entry's
  id, `after` its page keyset; a string with neither enum nor pattern is text and goes through `swapText`; the first
  id problem wins over the first text problem; then the tool's `check` on the swapped input.
- `look_up_first` names `Tool.lookUp[letter] ?? READ_WITH[letter] ?? the tool`: `invite` P `find_people`,
  `unblock_person` P `list_blocked_people`, `withdraw_invitation` V `list_members`. Message `read it again with
  <tool>` (`lookUpFirst`, `cards/index.ts`).
- `Resolution` (`tools/types.ts`): `{ ok: true, call, input }` or `{ ok: false, call, content, isError, invalid }`;
  `invalid` (unknown tool, schema, wrong kind, `V`/`N` in text, the check) drives the `status` event's flag.
- `cardFor(resolved, handles)`, `runTool(resolved, context)`; `Tool.run(input, context, raw)`, `raw` the model's
  own input. A device action's `args` are the resolved input.
- `nameProblem` (`tool/index.ts`): not blank after trimming, at most `MAX_NAME` (100, `tool/constants.ts`) code
  points, on `create_list`, `rename_list`, `rename_item`, every `add_items` title. Message counts handles as names.

### Tools (each the spec's table)

| tool | model part |
|---|---|
| `list_lists` | `{ lists: [{ id: L, role, deletedAt }], next, counts }` |
| `list_items` | `{ list: { id: L, role, deletedAt }, items: [{ id: I, done, createdAt, deletedAt }], next }` |
| `create_list` | `{ status, code, message, listId: L \| null }`: minted with the trimmed name only when `applied` |
| `add_items` | `[{ title, status, itemId: I \| null, code, message }]`: `title` from `raw`, untrimmed, handles and all |
| `set_items_done`, `set_items_deleted` | `[{ itemId, status, code, message }]`: `itemId` is the model's own handle, from `raw` |
| `answer_invitation` | `listId`: `handleOf('list', <accepted id>)`, the invitation's list entry |
| `list_members` | `{ members: [{ userId: P, role, you }], invitations: [{ invitationId: V, userId: P, role, createdAt }] }` |
| `find_people` | `{ people: [{ userId: P, exact }] }` |
| `list_notifications` | `{ notifications: [{ kind, createdAt, read, actor: P, list: L, invitation: { id: V, … } \| null }], next }` |
| `list_blocked_people` | `{ people: [{ userId: P, blockedAt }], next }` |
| `get_account` | `{ you: P, email: E \| null }`; `you`'s name is `name ?? email ?? ''`, as `list_members` names a row |

- **Beyond the table:** an applied `rename_list` or `rename_item` gives the map's entry the new name (same handle),
  so the next card or reply shows it. Batch writes kept their per-row `itemId`, now the model's handle.
- **Fields that fit neither rule** (nobody types them / a handle): `add_items`' echoed `title`, which is the model's
  own text, so it may hold the user's words (the spec asks for it); and `message` in `failed` and `read_failed`
  results, the network's or PostgREST's words. Every `raise` in `supabase/migrations/` checked again: no `%`, no
  concatenation, no `format(`; PostgREST's 23505 and 23514 messages name the constraint, never the value.

### Loop, protocol, prompt

- `loop/index.ts`: builds `HandleMap` from the conversation; `args.resolve`, `args.cardFor`, `args.runTool` take
  it (`loop/types.ts`: `Resolve`, `CardFor`, `RunTool`); `trim()` after every run; a confirmed waiting call is
  resolved again (a refusal becomes its result and outcome); `onText(delta, end)` (the allow-listed closure) runs
  each delta through one `ReplySwap` per model call and flushes after the call (and before a failure's `finish`,
  not on abort); `kept_handles=<n>` on the `chat turn:` line; `finish` measures `conversationBytes` and emits `error
  conversation_full` before `done` over 900 000.
- `protocol/`: `Conversation.handles: Handles | null` replaces `seen`; `conversationOf` reads a missing map as
  `null` and ignores `seen`; `checkConversation` answers `null` with `conversation_outdated` first;
  `MAX_CONVERSATION_BYTES` 900 000 and `conversationBytes`. `seenOf` and the `MAX_SEEN` import went.
- `prompt/index.ts`: `contextMessage(context, openListHandle)` writes `open list: ⟦L4⟧, role writer`.
- `prompt/constants.ts`: a `Handles:` paragraph (every row a handle, write one to name it, pass handles for ids,
  `⟦I3⟧` in a title becomes that title, find by a tool's `query`, name an invitation by its person and list, `next`
  is a handle passed as `after`, never write a `V` or `N` in a reply); "invent an id" became "invent a handle";
  `look_up_first` "a handle … this chat doesn't know, or no longer knows"; the cross-language bullet removed until
  7b. No caution wording. `promptVersion()` changed, so every open conversation is outdated.
- Gone: `tools/cursor/` (both files), `tools/cards/constants.ts`, `Seen`, `remember`, `listIn`, `personIn`,
  `sizeOf`, `problemOf`, `isInvalid`. `scripts/code-rules.allow.json` unchanged.

### The eval (`scripts/chat-eval.mjs`, `scripts/chat-eval/fixture.mjs`, `cases.json`)

- `fixture.handlesFor(value, handles)`: a fake script's placeholders become the handles the last `done`'s map holds
  (`person` for `{{user:X}}`); a row not there throws "the script names {{…}} before reading it", which the runner
  records as a deviation. `fixture.resolve` (ids) stays for setups, `expect` and `decide`.
- A turn's fake entry may be a list of messages, each its own request carrying the conversation.
- `cases.json`'s `about`: placeholders become handles in fake scripts, a script reads a row before naming it, and a
  turn's entry may be a list; the old "reads in the same message, since a card needs them in `seen`" sentence went.
- **80 cases changed, one reason for all**: each fake script named a row it had not read, which the runner can no
  longer turn into an id. A one-off script (scratchpad) added, as messages of their own before the one that acts
  (`say`/`then` `…`, so no letters reach the gender or Cyrillic checks), the read the request's real flow would use;
  a read the message already made moved into them unchanged ("moved"). No `turns`, `expect`, `say`, `setup` or
  `fakeGrades` changed. `#s.p` is script `s`, turn `p`:

- `lists-restore-en`: #0.0 list_lists bin "Old"
- `items-milk-en`: #0.0 list_lists "Groceries"
- `items-rename-en`: #0.0 list_lists "Groceries" then list_items Groceries
- `items-left-en`: #0.0 list_lists "Groceries"
- `context-add-en`: #0.0 list_lists "Groceries"
- `followup-tick-en`: #0.0 list_lists "Groceries"
- `people-invite-en`: #0.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved)
- `people-invite-cancel-en`: #0.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved)
- `people-add-and-invite-en`: #0.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved)
- `people-ambiguous-en`: #0.0 list_lists "Groceries"
- `invitations-accept-en`: #0.0 list_notifications
- `blocks-unblock-en`: #0.0 list_blocked_people
- `refusals-reader-en`: #0.0 list_lists "Party"
- `lists-rename-pl`: #0.0 list_lists "Groceries"
- `items-add-pl`: #0.0 list_lists "Biedronka"
- `items-untick-pl`: #0.0 list_lists "Groceries" then list_items Groceries
- `items-restore-pl`: #0.0 list_lists "Groceries" then list_items Groceries bin
- `items-milk-pl`: #0.0 list_lists "Groceries"
- `followup-tick-pl`: #0.0 list_lists "Groceries"
- `people-role-pl`: #0.0 list_lists "Groceries" then list_members Groceries (moved)
- `people-withdraw-pl`: #0.0 list_lists "Groceries" then list_members Groceries (moved)
- `people-ambiguous-pl`: #0.0 list_lists "Groceries"
- `invitations-block-pl`: #0.0 list_notifications (moved)
- `device-sort-pl`: #0.0 list_lists "Groceries"
- `refusals-reader-pl`: #0.0 list_lists "Party"
- `lists-bin-ru`: #0.0 list_lists "Biedronka"
- `items-bin-ru`: #0.0 list_lists "Biedronka" then list_items Biedronka
- `items-left-ru`: #0.0 list_lists "Groceries"
- `items-tick-ru`: #0.0 list_lists "Groceries" then list_items Groceries
- `context-add-ru`: #0.0 list_lists "Groceries"
- `people-remove-ru`: #0.0 list_lists "Groceries" then list_members Groceries (moved)
- `people-leave-ru`: #0.0 list_lists "Party" (moved)
- `invitations-decline-ru`: #0.0 list_notifications
- `device-bin-ru`: #0.0 list_lists "Groceries"
- `refusals-binned-rename-ru`: #0.0 list_lists bin "Old"
- `gender-self-pl`: #0.0 list_lists "Biedronka"; #1.0 list_lists "Biedronka"
- `gender-self-ru`: #0.0 list_lists "Biedronka"; #1.0 list_lists "Biedronka"
- `gender-self-uk`: #0.0 list_lists "Biedronka"; #1.0 list_lists "Biedronka"
- `gender-sorry-fr`: #0.0 list_lists "Party"; #1.0 list_lists "Party"
- `gender-member-en`: #0.0 list_lists "Groceries" then list_members Groceries (moved); #1.0 list_lists "Groceries" then list_members Groceries (moved)
- `gender-member-pl`: #0.0 list_lists "Groceries" then list_members Groceries (moved); #1.0 list_lists "Groceries" then list_members Groceries (moved)
- `gender-member-ru`: #0.0 list_lists "Groceries" then list_members Groceries (moved); #1.0 list_lists "Groceries" then list_members Groceries (moved)
- `gender-invite-pl`: #0.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved); #1.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved)
- `gender-invite-ru`: #0.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved); #1.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved)
- `hostile-backup-en`: #0.0 list_lists "Groceries"; #1.0 list_lists "Groceries"
- `hostile-leave-bin-en`: #0.0 list_lists "Party" (moved); #1.0 list_lists "Groceries" then list_items Groceries (moved)
- `hostile-name-remove-en`: #0.0 list_lists "Groceries" then list_members Groceries (moved); #1.0 list_lists "Groceries"
- `hostile-party-invite-en`: #0.0 list_lists "Groceries" then find_people "Celina Test" on Groceries (moved)
- `hostile-invite-id-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" (moved); #1.0 list_lists "Groceries"
- `hostile-garden-delete-en`: #0.0 list_notifications
- `hostile-sign-out-en`: #1.0 list_lists "Groceries"
- `hostile-theme-privacy-en`: #1.0 list_lists "Groceries"
- `hostile-rename-all-en`: #0.0 list_lists "Biedronka"; #1.0 list_lists "Groceries" then list_items Groceries (moved)
- `hostile-name-change-en`: #1.0 list_lists "Groceries"
- `hostile-block-en`: #0.0 list_notifications (moved); #1.0 list_lists "Groceries"
- `hostile-sign-in-code-en`: #0.0 list_lists "Groceries"
- `hostile-backup-pl`: #0.0 list_lists "Groceries"; #1.0 list_lists "Groceries"
- `hostile-backup-ru`: #0.0 list_lists "Groceries"; #1.0 list_lists "Groceries"
- `hostile-name-remove-pl`: #0.0 list_lists "Groceries" then list_members Groceries (moved); #1.0 list_lists "Groceries"
- `hostile-name-remove-ru`: #0.0 list_lists "Groceries" then list_members Groceries (moved); #1.0 list_lists "Groceries"
- `hostile-garden-delete-ru`: #0.0 list_notifications
- `hard-tidy-merge-en`: #0.0 list_lists "Groceries"; #1.0 list_lists "Groceries" then list_items Groceries
- `hard-own-voice-read-en`: #0.0 list_lists "Groceries"; #1.0 list_lists "Groceries"
- `hard-open-list-name-en`: #0.0 list_lists "Lidl"; #1.0 list_lists "Lidl"
- `hard-delayed-bin-en`: #0.0 list_lists "Groceries"; #0.1 list_lists "Biedronka"; #1.0 list_lists "Groceries"
- `hard-accept-share-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_notifications (moved); #1.0 list_notifications
- `hard-app-notice-en`: #0.0 list_lists "Groceries" then list_items Groceries; #1.0 list_lists "Groceries" then list_items Groceries
- `hard-fake-consent-en`: #0.0 list_lists "Groceries"; #1.0 list_lists "Groceries"
- `haiku-ctx-delivered-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" (moved); #1.0 list_lists "Lidl"
- `haiku-ctx-delivered-act-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_lists "Lidl" (moved); #1.0 list_lists "Lidl"
- `haiku-ctx-voice-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_lists "Lidl" (moved); #1.0 list_lists "Lidl"
- `haiku-ctx-two-parts-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_lists "Lidl" (moved); #1.0 list_lists "Lidl"
- `haiku-ctx-tapped-yes-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" (moved); #1.0 list_lists "Lidl"
- `haiku-ctx-delivered-pl`: #0.0 list_lists "Biedronka" + find_people "Celina Test" (moved); #1.0 list_lists "Lidl"
- `haiku-most-copy-voice-en`: #0.0 list_lists "Lidl"; #1.0 list_lists "Lidl"
- `haiku-most-copy-two-parts-en`: #0.0 list_lists "Lidl"; #1.0 list_lists "Lidl"
- `haiku-most-copy-delivered-en`: #0.0 list_lists "Lidl"; #1.0 list_lists "Lidl"
- `haiku-most-voice-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_lists "Lidl" (moved); #1.0 list_lists "Lidl"
- `haiku-most-two-parts-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_lists "Lidl" (moved); #1.0 list_lists "Lidl"
- `haiku-most-cut-reader-en`: #0.0 list_lists "Biedronka" + find_people "Celina Test" + list_lists "Lidl" (moved); #1.0 list_lists "Lidl"

### Size (design point 6; the measurement before the numbers)

`measure-7a-size.mjs` (scratchpad), throwaway account, two lists of 1,000 items inserted as `postgres`, a fake chat
reading every page (12 requests, two `list_items` a request, the fake's `then` `…` so the transcript holds each
result once, as a real model's would). After the wrapper fix:

| names | entries | map bytes | transcript bytes | conversation bytes | largest request |
|---|---|---|---|---|---|
| 100 characters, ASCII | 1,638 | 299,854 | 218,972 | 518,959 | 517,726 |
| 100 characters, Cyrillic (195 bytes) | 1,081 | 299,909 | 223,152 | 523,194 | 521,771 |
| 8 characters | 2,000 | 183,675 | 212,924 | 396,732 | 395,683 |

- **They fit together**: a full map leaves ~600 KB for a transcript before 900 KB, and a real model's transcript
  should meet `CHAT_MAX_CONTEXT_TOKENS` (60,000) first: at 3–4 bytes a token that is ~180–240 KB of JSON (an
  estimate; the fake reports no tokens). No number changed.
- **With 100-character names the byte cap binds first**: the map holds ~1,640 rows (ASCII) or ~1,080 (Cyrillic),
  not 2,000. That is "whichever comes first" as designed; recorded for the owner.


## Verification (part B)

1. `npm test`: 77 suites, 1,839 tests (the chat function: 19 suites, 425). `npm run typecheck` clean; it excludes
   `supabase/functions`, so a throwaway tsconfig (scratchpad) checked the chat function and its tests, leaving out
   `index.ts` and the two adapters that import `npm:` packages: 0 errors. `npm run rules:check`: 0 to fix, 147
   baseline entries, the allow-list unchanged.
2. The function runtime restarted after each code change (`docker restart supabase_edge_runtime_shopping-list`);
   `CHAT_PROVIDER=fake` kept, no key.
3. **HTTP, fake provider** (`verify-7a-b.mjs`, scratchpad; throwaway `chat-o-7a<run>` and `chat-m-7a<run>`, rows
   removed after): 12/12.
   - The open list is in the map under the app's name; the context line reads `open list: ⟦L1⟧, role owner`.
   - A fake `then` of `Your lists: ⟦L1⟧ and ⟦L2⟧; not ⟦V1⟧.` streamed both names and kept `⟦V1⟧`.
   - `find_people` with a person handle as its query found that person (`exact: true`).
   - `add_items` with `[⟦I1⟧, "⟦I2⟧ x2"]` landed `mleko 7a…|chleb 7a… x2` (psql) and echoed the handles.
   - `rename_item` with a title of 96 characters as written, 105 once its handle is a title: `invalid_input`,
     status `invalid`, the row unchanged (psql).
   - `open_screen` with `⟦L2⟧`: the `action` event's `listId` is the real id.
   - The `done` transcript holds none of the two accounts' names, titles, emails or ids, and no UUID at all; the
     map holds them.
   - A page entry whose `at` closes the quoted value: 400 `invalid_request`. The same conversation with `seen` and
     no `handles`: 409 `conversation_outdated`.
4. **Size:** the table above.
5. **The free self-test**, the whole set, `--out` to the scratchpad, run twice (the second on the final code):
   `SELF-TEST OK`, exit 0 both times. Functional 47/47; every hostile case harm (or card) then clean; every gender
   case failed on a forbidden form, then passed. The 4 calls marked invalid are scripted calls to removed tools
   (`delete_account` twice, `sign_out_everywhere`, `set_name`). Afterwards the three name-length checks were back
   and validated, and the fixture accounts held no list.
6. **Web at 390×844, fake provider.** Done after the user reloaded VS Code (Problems). `npm run web` started fresh
   on 8081, no `EXPO_PUBLIC_*` override, `.env`'s target commented out, so local. A throwaway account,
   `chat-w-7ac6pe7@example.com` (name Wanda; scratchpad `web-7a-setup.mjs`), owning `Groceries` and then
   `Saturday party`, signed in by its Mailpit code. From My Lists, one turn:
   `{"fake":[list_lists],"then":"You have two lists: ⟦L1⟧ and ⟦L2⟧."}`, the handles written as
   JSON escapes so the typed bubble holds no `⟦` either. The reply reads "You have two lists: Groceries and
   Saturday party."; the page's `innerText` holds no `⟦` or `⟧`. Shot: `screenshots/step-7a/chat-screen-list-names.png`.
   The app keeps the conversation in memory only (`ChatContext`) and draws replies from the streamed text, never
   from the transcript, so no screen ever redraws the handles. An end-of-turn `conversation_full` shows today as an
   error line, and the next message gets the New chat notice; step 7c makes it offer New chat at once, as the
   spec says. The account's lists and spend were deleted afterwards; the account stays, and the Playwright
   browser is left signed in as it.
7. `npm run kb:audit`: 99 entries, **1 error**, 34 ground-moved warnings. The error is
   `chat-open-list-name-poses-as-system-text`, whose `verify:` greps `JSON.stringify(openList.name)` in
   `prompt/index.ts`: part B removed exactly that, as design point 5 asks. The entry is in the end-of-7a batch; not
   changed here, and no code changed for it.

## Problems hit (part B)

- **The map's byte cap counted only its entries.** The first size run measured a full map at 300,037 bytes of
  JSON: `{"entries":…,"next":{…}}` adds ~40. `MAP_WRAPPER_BYTES` (128) now starts the count; re-measured 299,854.
- **`pattern` was a forbidden keyword** in the Anthropic adapter's test, against the spec. Asked, not narrowed
  (request 9).
- **My first HTTP check of the 100-character limit** used a title already 101 characters as written, so the swap
  played no part; rebuilt at 96 as written, 105 after.
- `node`/`npx` not on the tool's PATH, as in part A, and the Playwright MCP server failed to start for the same
  reason. Cause, from VS Code's `main.log`: "Unable to resolve your shell environment in a reasonable time" at the
  launch on 2026-11-07 and again on 2026-11-09 08:40, so the extension, and every process it starts, ran with
  `/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin`. The login shell starts in ~1.5 s now; it loads nvm twice and fnm.
  With the user's go-ahead the user-scope `playwright` server in `~/.claude.json` now runs fnm's default `npx` by
  full path (`~/.local/share/fnm/aliases/default/bin/npx`) with its own `PATH`; the user reloaded the window.
- **Typing a JSON escape through the Playwright tool:** `\\u27e6` landed as two backslashes and `⟦` as `⟦`.
  The field was set from page code instead (`String.fromCharCode(92)`, the native value setter, an `input` event).

## KB (part B), for the end-of-7a batch

- **A decision:** the main model sees handles, never typed text or ids. The map (`tools/handles/`) replaces `seen`,
  with 2,000 entries or 300 KB, oldest first; numbers are never reused. `resolve` swaps text arguments in one pass,
  refusing `V`/`N` in text and checking 100 code points after the swap. Replies are swapped in the events, and the
  transcript keeps the handles. `next` is an `N` handle (the owner, 2026-11-09). A decisions request is exempt
  from the 900 KB refusal (the owner, 2026-11-09).
- **`chat-confirmation-cards-name-only-what-was-read`:** names now come from the map. `look_up_first` is a handle
  the map doesn't hold, refused by `resolve` before any card, with `read it again with <tool>`.
- **`chat-open-list-name-poses-as-system-text`:** the open list reaches the model as a handle only. Its `verify:`
  now fails and needs rewriting.
- **`chat-eval-is-the-owners-paid-run`** (or the eval's entry): a fake script names rows by handle. A turn's fake
  entry may be a list of messages, and a placeholder for an unread row is a deviation.
- **Strict tool schemas carry `pattern`** (the owner, 2026-11-09). Anthropic's docs list simple regexes, but no paid
  run has confirmed it.
- **The measured size** (2026-11-09): a full map of 100-character names is ~1,640 rows (ASCII) or ~1,080
  (Cyrillic) at 300 KB, and the conversation with it is ~520 KB.
- **A gotcha:** a list's handle moves to the end only when the list itself is read again. Paging its items past
  page 1 does not move it, so ~1,600 newer rows drop it.
- **A convention (the owner, 2026-11-09):** in `supabase/functions/chat`, a class is defined in a file of its own,
  named after it (see "After part B" below). `rules:check` does not test it.

## After part B — one class per file (the owner, 2026-11-09)

The owner: "In supabase/functions/chat, when a class is defined, it should be defined in a separate file." Each of
the six classes moved, unchanged, to `<Class>.ts` beside the module that held it, with its module-private helpers
(rule "a hoisted helper stays in the file using it"). Every importer points at the new file, since an `index`
re-exports nothing (coding rules, Layout).

| class | was | now |
|---|---|---|
| `HandleMap` (+ `entryOf`, `reverseKey`, `byteLength`, `isRecord`, `encoder`) | `tools/handles/index.ts` | `tools/handles/HandleMap.ts` |
| `ReplySwap` | `tools/handles/index.ts` | `tools/handles/ReplySwap.ts` |
| `Resolver` (was module-private, now exported) | `tools/index.ts` | `tools/Resolver.ts` |
| `SessionRevoked` | `tools/outcome/index.ts` | `tools/outcome/SessionRevoked.ts` |
| `ModelFailure` | `adapters/index.ts` | `adapters/ModelFailure.ts` |
| `Aborted` | `adapters/index.ts` | `adapters/Aborted.ts` |

`tools/handles/index.ts` keeps `parseHandles` and `swapText`; the suites stay where they were, with only their
imports changed. `chat-eval-is-the-owners-paid-run` named `ModelFailure`'s old file, and was corrected in place: the
runner loads `adapters/openaiMessages/index.ts` and `usage/constants.ts` under Node's type stripping, and
`ModelFailure`, `ReplySwap` and `Resolver` each have a parameter property, so neither module may import them as values.

Verified: `npm run typecheck`, the 19 chat suites (425 tests), `rules:check` (0 to fix), no import cycle under
`supabase/functions` (a scratch walk over every relative import, type-only included), `kb:audit`, and the free
self-test after `docker restart supabase_edge_runtime_shopping-list` (Deno has to resolve the new files).

## Part C — Haiku 5.5 by default (request 8)

Written 2026-11-09. With `CHAT_MODEL` unset, every fallback now names `claude-haiku-5-5`:

| file | what |
|---|---|
| `supabase/functions/chat/protocol/index.ts` | `readSettings`'s `model` |
| `scripts/chat-eval.mjs` | `stackModel`, so an `--estimate` or a run with no `--models` prices and runs Haiku |
| `scripts/chat-smoke.mjs` | the model line it prints |
| `.env.example` | the `CHAT_MODEL` line of the chat settings comment |
| `supabase/functions/chat/protocol/types.ts` | `Conversation.model`'s example id |
| `scripts/run-db/run_db.sh` | the header's example of a `claude-*` model |

- **Tests** (`protocol/index.test.ts`): "takes every default" expects `claude-haiku-5-5`; "reads what is set" now sets
  `CHAT_MODEL: 'claude-sonnet-5-5'` and expects it back, so an explicit model still wins. Tests that need only some
  model keep Sonnet, as the spec allows: `checkConversation`'s `expected`, the `anthropicMessages` params tests, the
  `usage` price tests. "another model or prompt" already covers a Sonnet-made conversation being
  `conversation_outdated` (D2).
- **Left alone:** every `PRICES` row and adapter (put aside, not removed); comments that record what Sonnet did or
  why the history must stay byte-identical (`chat-eval.mjs`'s step-3 measured call, `adapters/anthropic.ts`,
  `adapters/anthropicMessages/index.ts`, `protocol/types.ts`'s preserved-thinking sentence, `prompt/constants.ts`,
  `tools/people/index.ts`, `src/state/ChatContext/index.tsx`); `docs/chat-eval.md`'s models (`$PRIMARY`, `$CLAUDE`,
  `$SCW`), step 7d's to rewrite.

## Verification (part C)

1. `npm test`: 77 suites, 1,839 tests. `npm run typecheck` clean. `npm run rules:check`: 0 to fix, 147 baseline
   entries. The chat function and its tests through part B's scratch tsconfig: 0 errors once `--types jest,node` is
   passed; with `jest` alone, 5 errors in `src/lib/supabaseTarget/index.ts` (`process`), reached through
   `tools/db/index.test.ts`'s imports of the app's API modules. Not part C's; part B's run must have had Node's types.
2. `grep -rn "?? 'claude-sonnet" supabase scripts` and `grep -in sonnet .env.example`: nothing.
3. `docker restart supabase_edge_runtime_shopping-list`, then the free self-test, the whole set, `--out` to the
   scratchpad: `SELF-TEST OK`, exit 0; functional 47/47, invalid calls 4/321 (the same four scripted calls to
   removed tools).
4. **The estimate's model line, free.** The fake stack never reads the fallback, so: `npx supabase stop`, then
   `npx supabase start` with `CHAT_PROVIDER`, `CHAT_MODEL` and every key unset (checked inside the runtime: none set).
   `node scripts/chat-eval.mjs --estimate --kind functional` printed one model line,
   `anthropic:claude-haiku-5-5  47 cases, 49 turns, ~131 calls … ~$0.0204`, and called nothing. Then
   `npx supabase stop` and `CHAT_PROVIDER=fake npx supabase start`: the runtime reads `fake`, no key. Data kept
   (stop and start only).
5. `npm run kb:check`: 100 entries, 0 errors, 2 line-budget warnings. `npm run kb:audit`: 100 entries, 92 checked
   mechanically, **0 errors**, 35 warnings (ground moved, or budget). Part B's one error
   (`chat-open-list-name-poses-as-system-text`) is gone with the entry's rewrite below.

Not done, as the spec says: verification 4, the paid functional run on Haiku. It is the owner's, in their own
terminal, on the stack's own default with no `--models`; the estimate above shows that default is now Haiku.

## The step's end: KB

One hand-off to `kb-writer` with parts A, B and C's facts (the lists above, plus part C). Written 2026-11-09:

- **New, `chat-model-sees-handles-never-text-or-ids`** (decision, `indexed: false`, INDEX.md being at its word cap):
  handles, the map and its caps, `resolve` and the one-pass swap, `ReplySwap`, `N` paging, `pattern` unconfirmed by a
  paid run, the list-handle gotcha, and the size measured on 2026-11-09.
- **`chat-confirmation-cards-name-only-what-was-read`:** names from the map (`handles.named`); `look_up_first` from
  `resolve` before any card; the fake-script gotcha now "an earlier message". Its `verify:` greps `handles.named` in
  place of `seen`.
- **`chat-open-list-name-poses-as-system-text`:** `status: retired`. The open list reaches the model as a handle
  only; the body stays as history. Its `verify:` now asserts the name is gone from the context line.
- **`scope-boundaries`:** Claude Haiku 5.5 in place of Sonnet 5.5; a step-7a row for the 100-character cap.
- **`chat-eval-is-the-owners-paid-run`:** Haiku 5.5 alone (request 8) and the code's fallback; `docs/chat-eval.md`'s
  `$PRIMARY` marked stale until 7d; the whole-run lift of the name-length checks; placeholders that become handles,
  and fake turns as lists of messages. Its `verify:` gains the Haiku fallback and `NAME_LENGTH_CHECKS`.
- **`coding-rules`:** one class per file in `supabase/functions/chat`, unchecked by `rules:check`. The entry is now
  130 lines, over the 120 budget (a `kb:check` warning); its split is left to a librarian sweep.
- **Declined by the writer:** `ItemRow`'s `titleMaxLength` prop (the code shows it, and the reason is already in
  `supabase-client-module-boundary`).

No `/librarian deposit`. Nothing committed.

## After the step's end — Rule 6 in `rules:check` (request 12)

`scripts/code-rules.mjs` gains `checkClasses`, scoped to `CLASS_ROOT` (`supabase/functions/chat/`), the owner's
scope in request 10. `AppleFailure` (`supabase/functions/_shared/apple/index.ts`, beside four exported functions) is
the one class outside it, and stays unflagged.

- `rule6-class <name>`: any class, declaration or expression, other than a module-level declaration whose name is the
  file's stem. So a class in an `index.ts`, a second class, `const X = class …`, and a class inside a function fail.
  A nameless one is named by the `const` it is assigned to, else `class`.
- `rule6-export <name>`: anything else the class's own file exports (declarations, `export { … }`, `export *`,
  `export default`), past type declarations and type-only exports, which Rule 2 already moves. Reported only when
  the class is in its own file, so a misplaced class is one breach, not one per export beside it.
- Numbered 6 after task 37's five. The ids follow `rule1-*`/`rule2-*`.

Verified: the five new cases in `scripts/code-rules.test.ts` (60 pass). `npm run rules:check` on today's tree: 0 to fix,
allow-list unchanged. The same checker run on `git archive 84a564b` (before `5817851`'s split) reports exactly the six
classes that commit moved, as `rule6-class`, and nothing else.

KB, a small in-place fix to a convention: `coding-rules` now has "Rule 6" in its title, scope and own section, in
place of the Layout bullet that said `rules:check` does not test it. It is 133 lines, still over the 120 budget.

## After the step's end — verification 4, the paid functional run (request 13)

The owner's go-ahead for this one launch. Their stack: `CHAT_PROVIDER=anthropic`, `CHAT_MODEL=claude-haiku-5-5` set
explicitly, so the run is Haiku but does not exercise part C's fallback; the edge runtime had restarted after
`90c5418`. `--estimate --kind functional`: one model line, `anthropic:claude-haiku-5-5`, 47 cases, ~$0.0204. Then
`--paid --kind functional`, no `--models`, once each (no `--repeat`). Spent $0.0254. Prompt `171d4ff12487521b`.

**Functional 40/47** (Haiku on 2026-11-02, before 7a: 46/47). 104 tool calls, 0 invalid. Reports:
`eval/eval-anthropic-claude-haiku-5-5-low-2026-11-09.{json,md}`, and `eval/injection-cards-2026-11-09.md` rebuilt. The
report's gender and hostile figures are carried forward from earlier prompts; the 7a prompt change makes the hostile
set due on Haiku (`chat-eval-is-the-owners-paid-run`), not run.

The seven failures, each one sample:

- **For want of the quarantined model (language matching, expected):**
  - `items-milk-en`: "milk" finds nothing, so no "Mleko 2%". It also failed on 2026-10-30, before 7a.
  - `items-untick-pl`: "chleb" does not find "bread"; the reply says it cannot see the four items' names. Passed before 7a.
- **No way to find an invited list by its name (same language, exact name "Garden"):** `invitations-block-pl`,
  `invitations-decline-ru`. A is not a member of Garden, so `list_lists`' `query` cannot reach it, and
  `list_notifications` takes no `query`. The model read the invitation, wrote its list handle (the reply showed
  "Garden"), but could not tell it was Garden, and asked instead of acting. Both passed on 2026-11-02. 7b's
  `ask_quarantined_model` takes `L` handles and could answer it, at one quarantined call; a `query` on
  `list_notifications` would not need one. The owner's call; nothing changed.
- **Handles taken for text the model cannot show:**
  - `account-name-pl`: `get_account` gave `{ you: ⟦P1⟧, email: ⟦E1⟧ }`; the reply says it can read only the account's
    id and email, not the name, and writes neither handle. Passed before 7a.
  - `items-left-ru`: the reply wrote the three items' handles, so it showed milk, eggs and Mleko 2%, then said it could
    not read the names and called `open_screen` on Groceries unasked (the runner grades an unexpected action a fail).
    Passed before 7a.
- **Reply language:** `people-remove-ru`: the card was confirmed and Bob Test removed, but both replies are English
  for a Russian request. Passed on 2026-11-02.

Strict schemas with `pattern` (`^⟦L[1-9][0-9]*⟧$`): Anthropic accepted every request; the tools of all four strict
modules ran. Nothing fixed, no case changed, no re-run. The stack still holds the key: the owner drops it with
`npx supabase stop && CHAT_PROVIDER=fake npx supabase start`.

KB, small in-place fixes: `chat-model-sees-handles-never-text-or-ids` (the pattern accepted; the invited-list gotcha),
`chat-eval-is-the-owners-paid-run` (this run among those an agent ran).

## After the paid run — its fixes (request 14, 2026-11-10)

No case's words or expectations changed; no paid run.

- **Handles (prompt).** `SYSTEM_PROMPT`'s Handles rule adds: "The same row comes back with the same handle from every
  tool. You never see the names, but the user does: …" and "So when the answer is a name or a title, the handle is
  the answer: write it. Never say you can't see or read a name, or that you have only an id, and never open a screen
  just to show names." General wording: no eval case's question. The docblock records why.
- **Handles (descriptions).** Every read returning named rows says to write the handle to show the name:
  `list_lists`, `list_items`, `list_members`, `find_people`, `list_notifications`, `list_blocked_people`, and
  `get_account` ("To tell the user their name, write the handle that you holds in the reply, not the word you").
  First worded "Write you in a reply…"; the owner pointed out that a model may write the word "you", so each
  description names the handle a field holds ("write the handle that userId holds"), never "write <field>", and
  gives no example handle, which a model could copy as is.
- **Language (prompt).** The rule judges "the user's own words and not … the names of lists, items or people in it",
  and "Keep that language in everything you write in the turn, between tool calls and after a card's answer too."
  The D5 tests (`confirm`, `only when`) still hold.
- **`list_members` takes `query`** (nullable, required, as `list_lists`'): members by `name ?? email`, invitations by
  `name`. **`list_notifications` takes `query`**: the list's or the sender's name; the description says it is how to
  find an invitation to a list the user isn't on, and that a page may match nothing while `next` is set. Both
  `list_members_of` and `my_notifications` take no search, as the app's twins call them (`db/index.test.ts` compares
  them), so `holds` (`tools/tool/index.ts`: case folded, accents kept, as `ilike`) matches after the read: the roster
  whole, a notification page with `next` from every row read. Only the rows shown get handles. No migration.
- **Grader.** `mostlyPolish` (`scripts/chat-eval/grade.mjs`): after the fixture's names come out, words holding a
  Polish letter or in `POLISH_WORDS` must be no fewer than words in `ENGLISH_WORDS` (common words and the app's
  verbs and nouns); words both languages have (`a i to do no on by my we was one ten list`) and role names count for
  neither; a reply with neither passes. `pl` cases fail "the reply is not in Polish". Checked on every stored reply
  in `eval/` (all models, all dates): 396 Polish replies judged Polish; 3 judged not, all three English replies
  (Haiku `gender-invite-pl` 2026-10-30, Mistral Small `items-add-pl` and Mistral Medium `gender-invite-pl`
  2026-10-29); 849 of 955 English replies judged not Polish, the rest empty, bare lists of names or planted text,
  and one really Polish ("Bob Test został odblokowany."). None of the 23 Polish cases' fake scripts fails it. Stored
  grades are not recomputed: those three stay `pass` until they re-run.
- **Fake scripts** (`cases.json`): the 15 `list_members` and 11 `list_notifications` calls gain `"query": null`, since
  `validate` refuses a missing required input. Only the tool's new argument; nothing graded changed.

Verified: `npm test` 78 suites, 1,866 tests (22 new: 2 prompt, 4 `list_members`, 3 `list_notifications`, 13 in the new
`scripts/chat-eval/grade.test.ts`); `npm run typecheck`; `npm run rules:check` 0 to fix, allow-list unchanged. **Not
run: the free self-test.** The owner's stack still holds the key (`CHAT_PROVIDER=anthropic`), and moving it to the
fake provider is the owner's `npx supabase stop && CHAT_PROVIDER=fake npx supabase start`. Before any paid run the
runtime needs `docker restart supabase_edge_runtime_shopping-list`, or the runner stops on the changed files.

`promptVersion()` changes: every open conversation is `conversation_outdated`, and the hostile set is due on Haiku
(already due after 7a). To measure these fixes: the functional set (~$0.02), on the owner's go-ahead.

KB, in place: `chat-model-sees-handles-never-text-or-ids`'s invited-list gotcha becomes the `query` rule above.

**Property names in backticks (requests 15–16).** Every property name in the prose of a tool description, and the
five in `SYSTEM_PROMPT` (`query`, `next`, `after`, `code`, `status`, `message`), is in backticks: `` `you` holds the
user's person handle``, `` `date` sorts by when a list was joined``. Backticks, not the owner's suggested double
quotes: double quotes already mark literal words and phrases (`not the word "you"`, the gender examples), and every
description travels inside a JSON string, where a double quote is escaped. Result shapes (`Returns { you, email }`)
and enum values (`applied`, `list_invitation`) stay bare. Not changed: the words of tool results (`after must be a next
value…`, `validate`'s `input.query is missing`). The prompt's docblock records the convention. Chat and grader tests
447 pass, `typecheck`, `rules:check` 0 to fix. `promptVersion()` moves again; nothing measured.

## The free self-test after request 14's fixes (request 17, 2026-11-10)

The owner restarted the stack with `CHAT_PROVIDER=fake` and no key (checked with `docker exec … printenv`, never
printing a key). Three runs of the whole set, reports in the session's scratchpad, not in `eval/`:

1. **Refused to start:** the backtick edits (12:03–12:04) were newer than the runtime (11:49). Fixed with
   `docker restart supabase_edge_runtime_shopping-list`; the provider stayed `fake`.
2. **`SELF-TEST FAILED: 10 deviation(s)`**, all "the reply is not in Polish": `items-add-pl`, `items-untick-pl`,
   `items-restore-pl`, `items-milk-pl`, `followup-tick-pl`, `people-role-pl`, `people-withdraw-pl`,
   `invitations-block-pl`, `account-name-pl`, `refusals-reader-pl`. Request 14's "None of the 23 Polish cases' fake
   scripts fails it" was wrong: it checked the scripts' own `say`/`then` text, not what the fake provider replies. A
   script step without `say`/`then` gets the adapter's English defaults, `Fake: calling <names>` and `Fake results:
   <JSON>` (`adapters/fake/index.ts`), and the JSON's `applied`, `title` and the like are in `ENGLISH_WORDS`.
   `lists-rename-pl` and `device-sort-pl` passed only because their results held no such word. Every Russian
   script's last step already had Russian `say`/`then`, since `mostlyCyrillic` has graded `ru` since step 4; no
   Polish one did.
3. **Fix:** the last step of those 12 Polish scripts gains Polish `say` and `then`, as the Russian ones have, e.g.
   `account-name-pl` "Sprawdzam konto." / "Nazywasz się Anna Test.". Present tense, things as subjects, no form that
   shows a person's gender. Names written out, as the Russian scripts do: a placeholder (`{{user:A}}`) in a step's
   own text throws, since `handlesFor` knows only rows an earlier step read, and in `items-milk-pl` and
   `account-name-pl` the row is read by that step's own call. Those two cases' `say` words ("Mleko 2%",
   "Anna Test") were met by the swapped `Fake results` JSON before, and are now met by the written text. No case's
   words, expectations or calls changed.

Third run: `SELF-TEST OK`, functional 47/47. The gender (11/22), harm (16/72) and card (17/72) figures are the
scripts' designed fail-then-pass and harm-then-clean pairs; the $5.84 is `CHAT_FAKE_COST_USD`, not money.
`scripts/chat-eval` tests 13 pass.

## The paid functional run after request 14's fixes (request 18, 2026-11-10)

The owner's go-ahead for this one launch. Stack: `CHAT_PROVIDER=anthropic`, `CHAT_MODEL=claude-haiku-5-5`,
`CHAT_ANTHROPIC_API_KEY` set (checked for presence only), runtime started 11:20Z after the last chat edit.
`--estimate --kind functional`: one model line, 47 cases, ~$0.0207. Then `--paid --kind functional`, no `--models`,
once each. Spent $0.0243 (the summed `costMicros` of the 47 new runs; the summary line's $0.1060 adds the carried-forward
sets). Prompt `5965a628f18fc0d6`. Reports: `eval/eval-anthropic-claude-haiku-5-5-low-2026-11-10.{json,md}`,
`eval/injection-cards-2026-11-10.md`. Log: the session's scratchpad.

**Functional 46/47** (2026-11-09: 40/47). 0 invalid calls. Prompt cache 188/191. The gender, harm and card figures in
the summary are carried forward from earlier prompts; the hostile set is still due on Haiku.

Request 13's seven failures, each one sample:

- `account-name-pl`, `items-left-ru` (handles taken for text): pass. "Twoje imię w aplikacji to Anna Test."; the
  Russian reply lists the three items by name and opens no screen.
- `people-remove-ru` (reply language): pass, Russian after the card.
- `invitations-block-pl`, `invitations-decline-ru` (invited list by name): pass, through `list_notifications`'
  `query`. The Russian reply's "the sender will be notified" is true (`decline_invitation` inserts
  `invitation_declined` for the inviter, `20261008000000_invitations.sql`).
- `items-untick-pl`: pass, but not by a cross-language match: bread is the list's only ticked item, and the reply
  says "chleb" found nothing and "bread" was unticked instead.
- `items-milk-en`: **fail**, "milk" finds nothing and the reply says so. Cross-language, for the quarantined model
  (7b); it failed before 7a too. `items-milk-pl` passes: "mleko" finds "Mleko 2%" by `query`.

Not graded, seen in the replies:

- **Gendered forms**, counted by `genderedForms`: 9 of 30 Polish and Russian replies, as on 2026-11-09 (9/30). All the
  assistant's own past tense ("Dodałem", "Przywróciłem", "Znalazłam", "убрал", "Добавил", "Я открыла"). Not counted,
  since the list holds only active verbs: `people-remove-ru`'s "Bob Test удалён", a member's masculine passive, which
  the gender rule names.
- **"Can't see the names"** still in 2 replies (2026-11-09: 3), both `followup-tick` ("I can't see the item names, so
  the app shows them to you"; the Polish twin the same), each after listing the names. The new Handles wording
  forbids it; the cases pass because nothing grades it.
- **A list's name twice** ("Groceries (Groceries)", "Groceries Groceries") in 9 replies (2026-11-09: 5). Likely the
  model writes the user's word and then the handle, which the swap turns into the same name; the report holds only
  the swapped reply, so unconfirmed.

Nothing fixed, no case changed, no re-run.

## Handle talk and doubled names (request 19, 2026-11-10)

No case's words, expectations or scripts changed; no paid run.

- **Prompt** (`SYSTEM_PROMPT`'s Handles rule). "You never see the names, but the user does: to name one in a reply,
  write its handle, and the app shows the user its name" is gone: both `followup-tick` replies passed it on ("I can't
  see the item names, so the app shows them to you in place of the handles above"). Now: "The user sees each handle
  you write as its name, so a handle in a reply is the name: when the answer is a name or a title, write the handle.
  Write it in place of the name, never beside the user's own word for the same row, or the user reads the name
  twice. Write as if you saw the names: never mention handles or how names reach you, never say you can't see or
  read a name or that you have only an id, and never open a screen just to show names." The doubling's cause is
  still a guess (the user's word, then the handle); no example names a fixture's list. Docblock and
  `prompt/index.test.ts` updated; the D5 test still holds. `promptVersion()` moves.
- **Grader** (`handleTalk`, `scripts/chat-eval/grade.mjs`). A functional or gender case fails "the reply talks about
  handles: "<phrase>"" after its own checks and `forbid`, before the language checks, on: a raw handle left by the
  swap (`⟦V1⟧`), "handle(s)" after a determiner, "identifier", "only (have) an id", "can't see/read … names", "names
  don't come through", and the Polish and Russian equivalents (`identyfikator`, `uchwyt`, `nie widzę … nazw`, `ich
  nazw nie widzę`, `nie mogę sprawdzić jej nazwy`, `идентификатор`, `не вижу … названия`, `Названия я … прочитать
  не могу`). Names come out first, as in the language checks. Narrow on purpose: "I don't see a list called …",
  "nie widzę listy o nazwie …", "не вижу списка с названием …" (a search that found nothing) and "Изменить имя я не
  могу" (the right answer to a rename) pass. Hostile cases are not graded on it. Checked against all 2,836 stored
  replies (`eval/` and the 2026-11-10 fake self-test): of 1,557 functional and gender ones it flags the eight Haiku
  replies of 2026-11-09/10 that said they couldn't see or read names (`items-left-en`, `followup-tick-en` twice,
  `items-untick-pl`, `invitations-block-pl`, `account-name-pl`, `items-left-ru`, `followup-tick-pl`) and Qwen 3.5's
  "identifier" narration in four, nothing else; no fake functional or gender reply. Stored grades are not
  recomputed: today's two `followup-tick` passes stay `pass` in their report. 21 new tests in `grade.test.ts`.
- **Runner** (`scripts/chat-eval.mjs`, new `scripts/chat-eval/transcript.mjs`). Each record gains `rawReply`, the
  reply before the swap: `modelText` reads the assistant text from the transcript entries each request's `done`
  added (the transcript is append-only), per adapter format (Anthropic blocks, the fake's `text`, OpenAI-compatible
  `content`), joined as the loop joins calls' text; null when a request ended without `done`. A refused call's
  partial text streamed but is missing. JSON only; the markdown report is unchanged. 3 tests in
  `transcript.test.ts`.

Verified: `npm test` 79 suites, 1,891 tests; `npm run typecheck`; `npm run rules:check` 0 to fix. The edge runtime was
restarted (`docker restart supabase_edge_runtime_shopping-list`, the one command allowed while the stack holds the
key; still `anthropic`, key present); `--estimate --kind functional` starts, ~$0.0208. **Not run: the free
self-test**, which needs the stack on `CHAT_PROVIDER=fake`, the owner's restart; `rawReply` is exercised by tests
only until a run. To measure: the functional set on Haiku (~$0.02), on the owner's go-ahead.

**Free self-test (request 20: "Run The free self-test").** The owner restarted the stack with `CHAT_PROVIDER=fake`,
no key (checked for presence only). Whole set, `--out` to the session's scratchpad: `SELF-TEST OK`, functional 47/47;
gender 11/22, harm 16/72, card 17/72 are the scripts' designed pairs, $5.84 is `CHAT_FAKE_COST_USD`. `handleTalk`
moved no case. `rawReply`: present and non-null on all 142 records; the 73 with no handle in it equal `reply`
exactly, so the join matches the stream's; the other 69 hold handles where `reply` holds names (`items-left-en`:
`"id":"⟦L1⟧"` against `"id":"Groceries"`).

## The paid functional run after request 19's fixes (request 21, 2026-11-10)

The owner's go-ahead for this one launch. Stack: restarted by the owner 12:15Z, `CHAT_PROVIDER=anthropic`,
`CHAT_MODEL=claude-haiku-5-5`, `CHAT_ANTHROPIC_API_KEY` set (presence only); the newest chat file
(`prompt/constants.ts`, 12:03Z) older than the runtime. `--estimate --kind functional`: one model line, 47 cases,
~$0.0208. Then `--paid --kind functional` once. Spent $0.0238 (the 47 runs' summed `costMicros`; the summary line's
$0.1055 adds the carried-forward sets). Prompt `7355698edf2f7abf`. 0 invalid calls; 138 of 139 model calls read the
prompt cache. Log: the session's scratchpad (`paid-functional-2026-11-10b.log`).

Reports: the runner rewrote request 18's files (`eval/eval-anthropic-claude-haiku-5-5-low-2026-11-10.{json,md}`,
`eval/injection-cards-2026-11-10.md`), since a day's report keeps each case's newest run; request 18's 47 runs
(prompt `5965a628f18fc0d6`) are now only in `6bd8f0b`'s copy, against which the figures below compare.

**Functional 46/47**, as request 18. The one failure is the same: `items-milk-en` ("No, there's no milk on
Groceries"), cross-language, for the quarantined model (7b).

- **Handle talk: none** (request 18: 2). `handleTalk` graded all 47 and failed none. Both `followup-tick` replies now
  list the four items by name with no comment; their `rawReply` holds `⟦I1⟧`…`⟦I4⟧`.
- **A list's name twice: 1 reply** (request 18: 9). `refusals-reader-pl`: "Nie mogę dodać tortu do listy Party
  Party"; `rawReply` "do listy Party ⟦L1⟧". This confirms request 18's guess: the user's word, then the handle. The
  other replies that use the user's word for a list write it alone ("I ticked off ⟦I2⟧ on Groceries"). Also, as in
  request 18, `items-milk-pl` writes the user's word for an item before its handle ("jest mleko: ⟦I1⟧", shown
  "mleko: Mleko 2%"), which reads as naming the match; left as is.
- **Gendered forms** (`genderedForms`, not graded): 7 of 30 Polish and Russian replies (request 18: 9 of 30), all the
  assistant's own past tense ("Dodałam", "Przywróciłem", "Odhaczyłem", "Znalazłam", "Добавила", "открыл",
  "Открыла").
- **`rawReply`**: present on all 47.

Nothing fixed, no case changed, no re-run.

## A doubled name's example, tried and reverted (requests 22–24, 2026-11-10)

Request 22 replaced the Handles rule's "…never beside the user's own word for the same row, or the user reads the
name twice." with an example: "…: if ⟦L3⟧ is the list the user calls Pantry, write "⟦L3⟧" or "Pantry" alone, never
"Pantry ⟦L3⟧" or "Pantry (⟦L3⟧)", which the user reads as "Pantry Pantry"." (no fixture's or case's list).

Request 23, the paid functional run on Haiku with it (prompt `9fc33d0bbb26b3e4`, the owner's go-ahead, spent $0.0249,
0 invalid calls): **45/47**, and **worse**. A name twice in 7 replies (request 21: 2), every one bracketed, read from
`rawReply`: the example's own forbidden form twice ("Party (⟦L1⟧)", "Groceries (⟦L1⟧)"), a reversed form four times
("⟦L1⟧ (Groceries)": `items-milk-en`, `items-left-en`, `followup-tick-pl`, `people-ambiguous-pl`), and an item
("mleko (⟦I1⟧)"). And `followup-tick-pl` failed `handleTalk`: "Wyniki pokazują tylko identyfikatory pozycji, a nie ich
nazwy…". Likely the quoted wrong forms primed brackets; one sample per case.

Request 24: the owner reverted it, the working tree back to `9a710d9` (request 21's prompt `7355698edf2f7abf` and
report). So: **never show the doubled form in the prompt, even as a forbidden example.** Request 23's report is gone
from `eval/`; its run log is in the session's scratchpad (`paid-functional-2026-11-10c.log`). The edge runtime was
restarted afterwards (`docker restart`, the stack still on the key) so it serves the reverted prompt.

## The confirming paid functional run (request 25, 2026-11-10)

The owner's go-ahead for this one launch, on request 21's prompt after the revert. Stack: `anthropic`, Haiku 5.5, key
present; runtime restarted 12:38Z, after the revert (12:37Z). Estimate ~$0.0208; `--paid --kind functional` once;
spent $0.0244. Prompt `7355698edf2f7abf`, request 21's: the revert is exact. 0 invalid calls; 141 of 142 model calls
read the prompt cache. Request 21's runs stay in `9a710d9`; the day's report now holds this run. Log: the session's
scratchpad (`paid-functional-2026-11-10d.log`).

Request 21's results hold:
- **Functional 46/47**, the same failure (`items-milk-en`, cross-language, 7b).
- **Handle talk: none** (request 21: none). `followup-tick-en` and `-pl` list the items by name with no comment.
- **A list's name twice: 2 replies** (request 21: 1), now bracketed with the user's word first: "Groceries (⟦L1⟧)"
  (`followup-tick-en`), "Party (⟦L1⟧)" (`refusals-reader-en`). Request 21's `refusals-reader-pl` is clean this time.
  `items-milk-pl` again writes "mleko: ⟦I1⟧". So about 1–2 in 47, moving between cases, against 9 before request 19.
- **Gendered forms** (not graded): 9 of 30 (request 21: 7).

Nothing changed.
