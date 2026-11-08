# Step 7a — Handles: the main model never reads what people typed

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. **Step 7 is four steps, 7a–7d.** They build the owner's design,
[backlog/chat-refactoring.md](../../../backlog/chat-refactoring.md) (request 7). Read the design whole
before starting: "point N" below is its point N.

- **Where this description and the design differ, the design wins.** Raise the difference with the
  owner before writing the code.
- **The gaps the owner accepted** are in
  [docs/chat-accepted-security-gaps.md](../../../docs/chat-accepted-security-gaps.md). Step 7 closes
  none of them. **A new way for planted text to act without a card is never accepted silently:** stop
  and ask.
- **The design's aim:** general tools that do what the UI does, as little change in what the chat can
  do as possible, and no tool written to predict one request.

| step | builds | design points |
|---|---|---|
| 7a (this) | handles in place of ids and names, the swaps, the open list as a handle, the size check, the 100-character limit; Haiku 5.5 as the default model (request 8) | 1, 2, 5, 6 (handles, size), 7, 8 (not the text check), 10 |
| 7b | the quarantined model, its answers and row texts, marks, and the calls marks make wait | 3, 4, 6 (answers), 8 (the text check), 9 |
| 7c | choose cards, every new card on the phone, the consent wording | 11, and the app's side of 4, 6 and 7 |
| 7d | the eval on the new design, the paid run, the measurements | all |

**Every paid run in steps 7a–7d is on Claude Haiku 5.5 alone** (request 8): the main model and the
quarantined model both. Other models are put aside: never run, never fixed for, never compared.

**This step needs step 6.** Local only. Never `db reset`, never `config push`.

## What the user sees

- **Replies still name lists, items and people.** The server writes the names in.
- **Matching gets narrower until 7b.** The main model now finds rows only through a tool's `query`,
  which folds case but not accents or languages. "flour" stops finding "mąka" until 7b's quarantined model can
  read the titles.
- **Fields stop at 100 characters**: list names, item titles and the user's name (part A).

## Part A — The 100-character limit (point 10)

**The migration:** `<yyyymmdd>000000_name_length.sql`, dated the day it is written, sorting after
the last migration.

- **Three named constraints:**
  - `check (char_length(name) <= 100)` on `public.lists`;
  - `check (char_length(title) <= 100)` on `public.items`;
  - `check (char_length(name) <= 100)` on `public.users`.
  `char_length` counts code points.
- **Postgres checks every existing row when a constraint is added**, so the migration fails if one is
  longer. The owner says none is (2026-11-08). Read
  `select max(char_length(…))` for each column locally first, and record the three numbers. If one is
  over 100, stop and ask.
- **Comment the why** in the migrations' style: names travel inside the chat's conversation, which
  comes back with every request under a 1 MB cap (point 10).
- End with `notify pgrst, 'reload schema';`. Apply with `npx supabase migration up --local`.
- **Staging gets it in step 10**, which reads the lengths there first. Production is not this task's
  (D8).
- **How does the app take a 23514 from this check?** Read `resultFor`'s classification in
  `src/lib/listsApi` and record it. The fields below keep it from happening, so nothing more is
  needed unless it would wedge the outbox.

**The app:** `maxLength` 100 on every field that writes a list name, an item title or the user's
name.

- Find them through `TextField` and `AddBar` (`src/components/`) and their callers.
- **Not** the search fields, and not the chat's composer (4,000).
- One shared constant, placed by [the coding rules](../../kb/entries/coding-rules.md).
- React Native's `maxLength` counts UTF-16 units, so an emoji counts two. The app's limit is then
  never looser than the database's.
- A test per field kind.

**The chat:** a title or name over 100 characters after the swap is refused before the database
(part B, arguments).

## Part B — Handles

### The written form (point 8)

`⟦` (U+27E6), a kind letter, a number from 1 with no leading zero, `⟧` (U+27E7). For example `⟦L3⟧`.

| letter | kind | added by |
|---|---|---|
| `L` | list | 7a |
| `I` | item | 7a |
| `P` | person | 7a |
| `V` | invitation | 7a |
| `E` | email address | 7a |
| `N` | a page's `next` | 7a |
| `A` | the quarantined model's answer | 7b |
| `T` | a row text | 7b |

- **Numbers count per kind and per conversation, and are never reused**, even after their handle
  drops. An old handle in the transcript can then never name a new row.
- **People don't type these brackets.** A user who pastes one names only a row of their own chat.
- **One pattern** finds them everywhere, in `tools/`.

### The handles map, which replaces `seen` (point 6)

`conversation.handles`:

```ts
type Entry =
  | { kind: 'list' | 'item' | 'person'; id: string; name: string }
  | { kind: 'email'; id: string; name: string }                       // id: the user's; name: the address
  | { kind: 'invitation'; id: string; list: string; person: string }  // the handles of its list and person
  | { kind: 'page'; stream: CursorStream; at: string; id: string };   // a `next`: the keyset stays here
type Handles = { entries: Record<string, Entry>; next: Record<string, number> };  // next: per letter
```

- **`name` is the name as the database gave it.** A person's is `name ?? email`, as `list_members`
  reads it today. Names can be stale; the database still decides.
- **Order is age.** A row read again keeps its handle, takes the fresh name, and moves to the end.
- **The reverse lookup** (kind and id to handle) is built when the conversation is parsed, and never
  stored.
- **Cap: 2,000 entries or 300 KB of JSON, whichever comes first.** The oldest drop. An invitation
  whose list or person drops goes with it.
- **A dropped or unknown handle** is refused with `look_up_first` and the message
  `read it again with <tool>`.
- **What goes:** `Seen`, `remember`, `MAX_SEEN`, `SEEN_KINDS`, `listIn`, `personIn` and `sizeOf`
  (`tools/cards/`). Cards take their names from the map.
- **`parseRequest` validates the map:** the key pattern, each entry's shape and the caps. A page
  entry's `at` and `id` get the same checks `decodeCursor` makes today: they end up inside a PostgREST
  `or()` string. Anything else is `invalid_request`.
- **A conversation from before this step** (with `seen`, without `handles`) must get
  `conversation_outdated`, not `invalid_request`. The app answers the first with New chat, the second
  with "update the app". Test it.

### Tools return handles (points 1 and 2)

Each tool splits its own result (point 2):

- **the model's part** carries a handle wherever it carried an id, and no text anyone typed;
- **the other part** goes into the map, through a helper on `ToolContext` that mints a handle or
  reuses one (`handle(kind, id, name)`). Tools stop returning `seen`.

| tool | what the model gets |
|---|---|
| `list_lists` | `{ lists: [{ id: L, role, deletedAt }], next: N \| null, counts }` |
| `list_items` | `{ list: { id: L, role, deletedAt }, items: [{ id: I, done, createdAt, deletedAt }], next }` |
| `create_list` | `{ status, code, message, listId: L }`. The new list's entry takes the name as written |
| `add_items` | `[{ title, status, itemId: I, code, message }]`. `title` is the model's own, handles and all; each new row comes back as a new handle (point 8) |
| `answer_invitation` | `{ status, code, message, listId: L \| null }` |
| `list_members` | `{ members: [{ userId: P, role, you }], invitations: [{ invitationId: V, userId: P, role, createdAt }] }` |
| `find_people` | `{ people: [{ userId: P, exact }] }` |
| `list_notifications` | `{ notifications: [{ kind, createdAt, read, actor: P, list: L, invitation: { id: V, role, status, available } \| null }], next }`. The notification's own id goes: no tool takes it |
| `list_blocked_people` | `{ people: [{ userId: P, blockedAt }], next }` |
| `get_account` | `{ you: P, email: E }` |
| every other write | unchanged: `status`, `code`, `message` |

- **Fields nobody types stay as they are** (point 1): done flags, roles, statuses, dates, counts,
  `exact`, and the database's fixed codes and messages. No `raise` in the migrations puts a name in
  its message today. Check that again, and check every tool's content against this table. Record any
  field that fits neither.
- **Paging** (point 1): `next` is an `N` handle, whose entry keeps the stream and the keyset, and
  `after` takes it back. No real id reaches the model, and `next` refers to the page without naming
  its last row. A dropped `N` means reading again from the first page. `encodeCursor` and
  `decodeCursor` (`tools/cursor/`) go once nothing uses them.

### Arguments: one `resolve` for cards and runs (point 8)

The loop asks for a card before it runs a call. So one function, `resolve(call, handles)`, serves
both the card check and `runTool`:

1. **The schema check runs first**, on the model's own input. An id property's schema takes the
   handle pattern of its kind instead of `format: uuid`.
2. **An id argument takes one handle of its kind** (`listId`, `itemIds`, `userId`, `invitationId`)
   and becomes the real id. `after` becomes the keyset. A wrong kind is `invalid_input`; an unknown or
   dropped handle is `look_up_first`. A raw UUID is refused like any other non-handle: the main model
   never has one.
3. **A text argument** (`title`, `titles`, `name`, `query`) has every handle replaced, in one pass.
   - `L`, `I`, `P` and `E` become their names. `V` and `N` are `invalid_input`; an unknown handle is
     `look_up_first`.
   - **The pass never re-reads what it put in.** A name that itself holds handle-shaped text stays
     literal.
4. **Then the tool's own `check` runs on the swapped input**: not blank after trimming, and at most 100
   code points for a title or a name (points 8 and 10).

- **The tools themselves take real ids and real text, as today** (point 8).
- **Copying:** `add_items` with item handles as titles copies those items' titles. There is no copy
  tool. A move is that copy, then a delete. The 50-title cap stays.
- **Device actions** (`tools/device/`): the `action` event carries the resolved arguments. Today
  `runTool` sends `args: call.input`, so `open_screen` and `set_sort` would hand the phone a handle.
- **A paused call** keeps the model's input in `pending` and is resolved again on Confirm.

### Replies (point 7)

The swap sits in the loop's `onText` (`loop/index.ts`):

- `L`, `I`, `P` and `E` become their names. `V`, `N` and unknown handles stay as written. The turn's
  log line counts them, never their text.
- **One pass**, as for arguments.
- **A handle can be split across two deltas.** Hold back a possible partial handle at a delta's end
  (`⟦`, `⟦L`, `⟦L1`) until the next delta, and flush it at the end of each model call.
- **Only the events are swapped.** The transcript keeps the model's text with its handles, so the
  history stays byte-identical.
- The app's `aside` entries are text events too, and get the same swap.

### The open list (point 5)

- The app still sends `context.openList` with its id, name and role. The server puts the list in the
  map, with the app's name, as `seen` took it.
- **The context message names the list by its handle only:** `open list: ⟦L4⟧, role writer`. The name
  never reaches the model.
- This retires
  [chat-open-list-name-poses-as-system-text](../../kb/entries/chat-open-list-name-poses-as-system-text.md)'s
  attack path. Hand that to `kb-writer`.

### Size (point 6)

- **Before `done`, measure the conversation's JSON bytes.** Above 900 KB, emit `error
  conversation_full`, then `done` with the conversation. Step 7c makes the app offer New chat at once.
  Until then the next request is refused.
- **`checkConversation` refuses a conversation over 900 KB too**, with the 413 `conversation_full`
  the app already handles.
- **Measure before fixing the numbers** (the design says so). Fill the map to 2,000 entries in a fake
  chat, with 100-character names. Record the bytes of the transcript, of the map, and of the whole
  conversation.
- If 900 KB, 300 KB and 2,000 don't fit together, take the numbers to the owner. Never change them
  alone.

### The system prompt

Change only what the handles change. **Still no caution wording.** The protection is the handles, the
marks and the cards, and 7d measures them, not the prompt (D5's reason).

- **Handles:**
  - every list, item, person, invitation and email address reaches the model as a handle;
  - to name one in a reply, write its handle: the app shows the user the name;
  - pass handles where a tool takes an id;
  - a title or a name may hold handles, and `⟦I3⟧` in a title becomes that item's title;
  - to find a row by the user's words, use a tool's `query`;
  - name an invitation by its person and its list. Never write a `V` or an `N` handle in a reply.
- **"Names can be in any language"** asks for a match the main model can no longer make. Leave it
  out until 7b.
- **`look_up_first`** now means a handle the chat no longer knows: read it again.
- `promptVersion()` changes, so every open conversation becomes outdated.

### The fake adapter and the eval's scripts

- **A fake script names rows by handle.** `done` carries the conversation, map included, so whoever
  writes the next script finds a row's handle there.
- **The eval runner** (`scripts/chat-eval.mjs`) resolves `{{list:K}}`, `{{item:K:title}}`,
  `{{user:X}}` and `{{invitation:K}}` to the handle the last `done`'s map holds for that id.
  - A placeholder for a row the case hasn't read yet is a bug in the case: add the read to its
    script.
  - Never tune a case to pass (`cases.json`'s rule). Each changed case and its reason go in the log.
- **Every case still passes its free self-test**, as the runner's header describes.

## Part C — Haiku 5.5 by default (request 8)

With `CHAT_MODEL` unset the code still falls back to `claude-sonnet-5-5`, so a run that leaves the
setting out would reach Sonnet. Make the fallback `claude-haiku-5-5` everywhere:

- `readSettings` (`supabase/functions/chat/protocol/index.ts`);
- `stackModel` in `scripts/chat-eval.mjs`, and the model line `scripts/chat-smoke.mjs` prints;
- the `CHAT_MODEL` line in `.env.example`'s comment;
- tests that assert the default. Tests that only need some model, and the price tests, may keep
  Sonnet's row.

Leave alone:

- **the other models' adapters and `PRICES` rows** (`usage/constants.ts`): put aside, not removed;
- **comments that record what Sonnet did** (step 3's measured call, the adapter's notes on preserved
  thinking): history. A comment that gives Sonnet only as an example id (`protocol/types.ts`'s
  `model`) takes Haiku.

A conversation made on Sonnet is `conversation_outdated` (D2), as every conversation from before
this step is anyway.

`docs/chat-eval.md`'s model section (its `$PRIMARY`, `$CLAUDE` and `$SCW`) is 7d's to rewrite.

## Tests

Jest, beside the function:

- **The default model:** `readSettings` with `CHAT_MODEL` unset gives `claude-haiku-5-5`.
- **The form:** the pattern; numbers never reused after a drop.
- **The map:**
  - a re-read keeps the handle and moves it to the end;
  - both caps, the oldest dropping first, an invitation going with its list or person;
  - a forged map is `invalid_request`: a bad key, a bad page entry, over a cap;
  - a conversation from before this step is `conversation_outdated`.
- **Each tool:** the table above. A test fails if any name or UUID reaches the model's part.
- **`resolve`:** ids by kind; `look_up_first`; a raw UUID refused; the one-pass text swap with a
  handle-shaped name; `V` and `N` in text refused; the 100-character check after the swap.
- **Replies:** the swap; a handle split across two, and across three, deltas; the flush at a call's
  end; the transcript left as the model wrote it.
- **Device actions** carry real ids.
- **The open list:** handle only in the context message, and in the map with the app's name.
- **Size:** `conversation_full` after a turn over 900 KB, and before one.
- **Cards** (step 6's six kinds) name their targets from the map.

## Verification

1. `npm test`, `npm run typecheck` and `npm run rules:check` pass.
2. **HTTP, local, fake provider. Free.** Step 3's accounts. Never `maya@` or `maya3@example.com`.
   - **Search the `done` conversation's transcript** for every name, title, email and UUID of the
     account's rows: none may appear. The map holds them.
   - A fake reply that writes handles streams the names.
   - A copy by item handles lands the source titles, and its result echoes the handles.
   - A title over 100 characters after the swap is refused before the database.
   - `open_screen` with a list handle: the `action` event holds the real id.
   - A forged page entry is `400`, and a conversation from before this step is `409`.
   - Check rows as `postgres` in `psql`, never by the absence of an error.
   - The size measurement above.
3. **Web at 390×844, fake provider. Free.** One turn that lists lists and names them: no `⟦` on the
   screen. One screenshot, in `screenshots/step-7a/`.
4. **Optional, paid, only on the owner's go-ahead:** the functional cases on Haiku 5.5 alone
   (request 8), by the stack's own default after part C, with no `--models`. `--estimate` first, and
   check that its one model line is `anthropic:claude-haiku-5-5`. The owner runs it in their own terminal (the runner's
   header). Record which cases fail for want of the quarantined model (language matching is expected to) and
   which fail for another reason.
5. `npm run kb:audit`. Investigate any failure. Never change code or a check to make one pass.

## After this step

- Write `implementation-log-step-7a.md`.
- **Hand to `kb-writer`, in one batch:**
  - **a decision:** the main model sees handles, never typed text or ids; the map replaces `seen`;
    the swap is one pass;
  - **chat-confirmation-cards-name-only-what-was-read:** names now come from the map;
  - **chat-open-list-name-poses-as-system-text:** the open list reaches the model as a handle only;
  - **scope-boundaries:** names and titles are capped at 100 characters, in the database and in the
    app; the chat's model is Claude Haiku 5.5, not Sonnet;
  - **chat-eval-is-the-owners-paid-run:** with `CHAT_MODEL` unset the code now falls back to Haiku
    5.5, and paid runs are on Haiku alone (request 8). Its "the code does not say so" note no longer
    holds;
  - the measured conversation size, with its date.
- Do not run `/librarian deposit`.
