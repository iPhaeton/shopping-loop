# Step 1 — AI chat: the `chat` function, its model adapter, and the list and item tools

User requests (2026-10-27), verbatim, in order. This whole task comes from them:

1. > @shopping-list/ai/suggestions/ai-chat.md
   > - The first implementation should be without prompt injection protection, the prompt protection
   >   should be added separately at a later time
   > - I want to start with Claude Sonne, but the model and provider should be easy to change
   > - Only the custom tools to work with the app should be available to the model, no extra tools
   >   like web search etc.
   > - The AI Chat should be able to do everything that the UI allows the user to do
   > Prepare the tasks to implement the suggestion.

   "Claude Sonne" is read as Claude Sonnet; the current Sonnet is Claude Sonnet 5.5.
2. Said after the first draft, which left the protection to a later task and built confirmation cards
   into step 3:
   > 1. There should be a step that adds prompt injection protection
   > 2. Confirmation cards - should be done separately in a later step. Include the into the prompt
   >    injection protection step or create a separate step for that.
   > 3. Conversation storage: in memory on the phone only - ok for now
   > 4. Cost - ok
   > 5. Consent - ok
   > 6. Notifications - ok

   Item 2 became a separate step (6), before the protection (7), because the protection builds on
   the cards. Items 3–6 confirmed D7, D8, D9, and step 3's rule that the chat marks no notification
   read.
3. Said after the second draft, which left the six actions the UI confirms first out of the chat
   until step 6:
   > "Left out until step 6: the six actions the UI asks about first (remove member, leave list,
   > withdraw invitation, block, sign out everywhere, delete account). Asked to do one, the chat says
   > it can't yet and offers to open the right screen. This keeps anything irreversible from running
   > on the model's word alone." - No, before step 6 every action should be allowed. I want to test
   > how bad is the prompt injection without protection and depending on the model.

   So before step 6 every action runs at once (D6). Step 4 measures the injection per model, and
   steps 6 and 7 measure again against that baseline.
4. Said after the third draft, which compared Claude models only and offered an adapter for an
   open-weight model:
   > Yes, I want open-weight models as well

   So step 4 writes an OpenAI-compatible adapter, and its comparison covers open-weight models
   beside the Claude ones (D2).
5. Said on 2026-10-28, after step 1 landed, about step 2's entry points on Lists and List detail
   only:
   > I want the chat to be available from every screen

   So steps 2 and 5 put a chat button on all six signed-in screens: Lists, List detail, Sharing,
   Account, Notifications and Blocked people. Sign in, Set name and Chat itself get none. Shown
   that Lists' and List detail's headers have no room for one in the longer languages, the owner
   picked a floating button, the same on every screen, over header buttons.
6. Said on 2026-11-02, before step 6 started, about step 6:
   > The chat agent should not able to perform the following actions:
   > - accunt deletion
   > - sing out
   > - sign out everywhere

   So step 6 takes `sign_out`, `sign_out_everywhere` and `delete_account` out of the catalogue,
   rather than putting the last two behind cards. The user does all three on Account. This narrows
   D4 and D6.
7. Said on 2026-11-08, after the owner wrote their own design for the protection:
   > Update ai/tasks/36-ai-chat. Replace step 7 with one or several steps that implement
   > backlog/chat-refactoring.md.

   So step 7 became four steps, 7a–7d, which build
   [backlog/chat-refactoring.md](../../../backlog/chat-refactoring.md): a main model that sees only
   handles, a quarantined model with no tools, marks, and choose cards. "Step 7" elsewhere means
   all four. The gaps the owner accepted are in
   [docs/chat-accepted-security-gaps.md](../../../docs/chat-accepted-security-gaps.md).
8. Said on 2026-11-04, after paid eval runs where Haiku 5.5 passed most and cost least:
   > Fix only haiku and run the tests only for haiku. From now on it is the only primary model.

   And on 2026-11-08, about steps 7a–7d:
   > One clarification: the paid tests should run only on Haiku. Other models are put aside.

   So D1's model is Claude Haiku 5.5, and step 7a makes it the code's default. Every paid run, the
   quarantined model's calls included, is on Haiku alone. Other models' adapters and prices stay in
   the code, unused; a failure seen only on one of them is not a work item.

The design is [ai/suggestions/ai-chat.md](../../suggestions/ai-chat.md) (2026-10-26). It is background,
not scope. **Where it differs from these descriptions, these descriptions win.** The requests overrule
four parts of it:

1. **The trusted/untrusted split comes last** (D5). Steps 1–6 build without it: the model reads what
   the tools return. Step 7 adds the owner's own design for it (request 7), not the suggestion's.
2. **The model is Claude Haiku 5.5** (D1, as request 8 changed it). Request 1 started on Sonnet 5.5;
   the paid evals led the owner to Haiku.
3. **Only the app's own tools** (D3). Level 4b and every server tool are out.
4. **The scope is what the UI already does** (D4), not the suggestion's four levels. Level 3a (device
   actions) is in. Level 3b holds only as far as the tools reach. Level 3c, level 3d's one-transaction
   merge, level 4b and both extensions are out.

## Decisions

**Confirmed by the owner: 2026-10-27** (requests 2–4). Requests 2 and 3 changed D5 and D6, request 4 D2, and accepted D7
"for now". D1–D5 follow from the requests, but their details are this task's choices: the effort
level, no fallbacks, how the exposure is described. D6–D11 answer the questions the suggestion left
open (its D1–D5).

| # | decision |
|---|---|
| D1 | **Claude Haiku 5.5 (`claude-haiku-5-5`) on Anthropic's own API** (request 8; until 2026-11-04 Claude Sonnet 5.5, `claude-sonnet-5-5`, which stays the code's default until step 7a), `output_config.effort: 'low'`, adaptive thinking (no `thinking` field). Low is Anthropic's starting point for chat; it skips thinking on most simple requests. **No server-side fallbacks:** on Sonnet 5.5 they retry only `cyber` and `frontier_llm` declines, which these tools can't reach. A refusal ends the turn with a fixed sentence. |
| D2 | **The provider and the model are server settings**: `CHAT_PROVIDER`, `CHAT_MODEL`, `CHAT_EFFORT`. The loop talks only to a `ModelAdapter`. Changing the model is a secret and a restart. A new provider is one adapter file plus its prices. Neither needs an app release. **Step 4 writes the second adapter**, OpenAI-compatible, for open-weight models on EU hosts (request 4). It is used for the comparison; production stays on D1. A conversation made on another model or prompt version is refused (`conversation_outdated`), and the app starts a new one. |
| D3 | **Only custom tools**: the catalogue in steps 1, 3 and 6. No server tools (web search, web fetch, code execution, memory, tool search), no MCP. The model's own knowledge is not a tool: "what do I need for risotto?" may still produce ingredients it then adds with `add_items`. That is neither a goal nor prevented. |
| D4 | **UI parity.** The catalogue covers every action the signed-in UI offers, and nothing it doesn't: no "who ticked it", no one-transaction merge, no reminders, no language change, nothing from the web. Also out: the outbox's blocked-write prompt (`restoreBlocked`/`discardBlocked`, about this device's queue), Account's system Share sheet for a hidden email, and pull to refresh. **From step 6 on, also out:** signing out, signing out of all devices and deleting the account (request 6). |
| D5 | **Prompt-injection protection is step 7** (requests 1 and 2), after everything else is built. Until then, tool results go to the model whole: item titles, list names, display names, invitation names. Add no injection-specific prompt text, and no caution wording that would blunt an injection, before step 7 (request 3): the baseline must measure the model, not the prompt. **The exposure until step 7 lands:** text a co-member, an inviter or anyone with a display name typed can steer the model, and before step 6 every action runs at once. Example: Bob's item on a shared list tells the assistant to copy Anna's other lists into it, or to delete her account. **Step 4 measures this per model** (request 3); steps 6 and 7 measure again. **Steps 1–9 are local only.** Nothing reaches staging before step 10, which comes after the protection. |
| D6 | **Confirmation cards are step 6** (request 2), not part of the first implementation. **Until then every action the UI offers runs at once** (request 3), including the six the UI confirms first: remove a member, leave a list, withdraw an invitation, block, sign out of all devices, delete the account. Step 6 takes two of those six out of the chat, with plain sign-out (request 6): signing out of all devices and deleting the account. It puts a card in front of the other four, and of invite and role change too: both reach another person, picked by a fuzzy name search. Nothing else ever waits. Binning is a tombstone, and a restore undoes it. |
| D7 | **The conversation lives on the device, in memory only**, in a `ChatProvider` mounted while signed in. Accepted "for now" (request 2); a later task may keep it longer. It survives leaving and reopening the Chat screen. It is gone on app restart, on sign-out and on **New chat**. The server stores no conversation: the app sends the conversation back with each request. A conversation stops at **60,000 input tokens** (`conversation_full`), never trimmed (inherited point 8: history is append-only). |
| D8 | **The owner pays.** Each user gets a daily allowance in dollars, `CHAT_DAILY_LIMIT_USD` (default `0.25`), per UTC day. It is checked before every model call. The provider workspace's spend limit is the backstop (step 10). **Staging only in this task:** the app hides the chat when it talks to production, and production gets no `chat` function and no key. Going to production is a later decision, after step 10's cost numbers. |
| D9 | **Consent before the first message** (App Store guideline 5.1.2(i)). It is kept per account in `user_metadata.ai_chat_consent` (`{ version: 1, at }`). `chat` checks it on every request and refuses without it (`consent_required`). The Account screen withdraws it (step 5). The chat says plainly that it is an AI and never takes a human name. |
| D10 | **Every platform gets it**: iOS, Android and web. It needs no native module. It is checked on web at 390×844 and by the owner on a TestFlight staging build. Ask before booting the simulator. |
| D11 | **Replies come in the language of the user's message**, or the app's language when that is unclear. Model replies are not catalog messages. The screen's fixed strings are Lingui messages. |

## The steps

| step | delivers |
|---|---|
| 1 (this) | `ai_usage`, and the `chat` function: protocol, adapter (Anthropic and fake), loop, quota, consent check, the list and item tools. Local only. No app change |
| 2 | mockups of the chat without cards, signed off by the owner. No app code |
| 3 | `chat`: the people, invitation, notification, block and account tools, and the device actions. Every action the UI offers, all running at once |
| 4 | the eval set and its runner, hostile cases included; an OpenAI-compatible adapter; a run per model, Claude and open-weight: the injection baseline. Paid runs on the owner's go-ahead |
| 5 | the app: Chat screen, `ChatProvider`, consent sheet, Account card, entry points. English strings only |
| 6 | confirmation cards: their mockups, the round trip, cards in front of six actions, the session tools removed, the hostile cases again |
| 7a | prompt-injection protection, part 1: handles in place of ids and names, the open list as a handle, the size check, the 100-character name limit |
| 7b | part 2: the quarantined model, its answers and row texts, marks, and the calls marks make wait |
| 7c | part 3: choose cards, the new cards on the phone, the consent wording |
| 7d | part 4: the eval on the new design, the hostile cases again, the cost |
| 8 | the public pages (privacy EN + PL, support, terms), and the App Store privacy-label checklist. No app code |
| 9 | translations of every new string (paid, on the owner's go-ahead) |
| 10 | staging: migration push, deploy, secrets, verification, a TestFlight build, cost measurement |

- Steps 1 and 2 are independent.
- Step 3 needs step 1. Step 4 needs step 3. Step 5 needs steps 2 and 3.
- Step 6 needs steps 4 and 5. Step 7a needs step 6, 7b needs 7a, 7c needs 7b (its mockups may start
  after 7a), and 7d needs 7c.
- Steps 8 and 9 need step 7c: the pages describe, and the catalogs hold, the finished design.
- Step 10 needs steps 7d and 9. Publishing step 8's pages is the owner's call.

**Not in this task:** production (D8), voice, Siri and deep links (the suggestion's extensions).

## Architecture

```
ChatScreen ─▶ ChatProvider ─POST (SSE)─▶ Edge Function `chat` ─▶ ModelAdapter ─▶ Anthropic
                  ▲    ▲                   │ tools: supabase.rpc / select AS THE CALLER (callerOf)
                  │    │ text, actions,    ▼
                  │    └─ confirm, done ── Postgres (RLS, roles, limits, session_still_valid)
                  └── realtime nudge ◀──── notify_list_members → user:<uid> → the app re-reads
```

- **The loop runs on the server** (the suggestion's "Why the model's loop runs on the server"). Every
  tool makes the call its twin in `src/lib/*Api.ts` makes, with the caller's own token. RLS, roles,
  limits and `session_still_valid` apply unchanged. The model can do nothing the person can't do by
  tapping.
- **Chat writes skip the outbox.** They land on the server, and the nudge, then the app's own
  `refresh` when a turn that wrote ends (step 5), bring them to the screen.
- **Device-only settings** (theme, sorts, which screen is open; sign-out until step 6) travel back
  as *device actions* the app applies (step 3).
- **The service role touches `ai_usage` and nothing else.**

## The migrations

Two files, dated the day they are written, sorting after `20261018000001`:

- `<yyyymmdd>000000_ai_usage.sql`: everything below except the schedule.
- `<yyyymmdd>000001_purge_ai_usage_schedule.sql`: only
  `select cron.schedule('purge-ai-usage', '45 3 * * *', $$select public.purge_ai_usage()$$);`,
  five minutes after `purge-sign-in-history`. It is split for the reason
  [20260910000001_purge_schedule.sql](../../../supabase/migrations/20260910000001_purge_schedule.sql)
  gives.

Apply with `npx supabase migration up --local`. **Never `db reset`**
([supabase-local-stack](../../kb/entries/supabase-local-stack.md)). **Local only.**

```sql
create table public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  turns integer not null default 0,
  calls integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cache_read_tokens bigint not null default 0,
  cache_write_tokens bigint not null default 0,
  cost_micros bigint not null default 0,   -- millionths of a US dollar
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
```

- **RPC-only, service role only**, like `apple_tokens`: no policy, no grant to `anon` or
  `authenticated`. Revoke explicitly
  ([supabase-default-grants-defeat-revokes](../../kb/entries/supabase-default-grants-defeat-revokes.md)).
- `record_ai_usage(p_user_id uuid, p_turn boolean, p_input bigint, p_output bigint, p_cache_read bigint, p_cache_write bigint, p_cost_micros bigint) returns bigint`:
  - upsert today's row, adding to every counter (`calls + 1`, and `turns + 1` when `p_turn`);
  - return today's `cost_micros` after the add.
- `ai_usage_today(p_user_id uuid) returns bigint`: today's `cost_micros`, `0` when there's no row.
- `purge_ai_usage(p_older_than interval default interval '90 days')`: deletes rows where
  `day <= current_date - p_older_than`, and returns the count. Use `<=`, as `purge_notifications`
  does.
- All three are `security definer`, with `set search_path = ''`.
  `revoke execute … from public, anon, authenticated` and `grant execute … to service_role`. Read
  `pg_proc.proacl` back after applying.
- **"Today" is the database's `current_date`.** Check that the database's time zone is UTC, locally
  and on staging, and record it. The app tells the user that the allowance resets at midnight UTC,
  shown in local time.
- Comment the table with its why, in the style of the existing migrations: what each column is for,
  that it is personal data kept 90 days (step 8 says so publicly), and that only `chat` writes it.
- End the file with `notify pgrst, 'reload schema';`.

## The function

`supabase/functions/chat/`. There is no `deno.json`, no `package.json` and no `[functions.chat]` block
in `config.toml`: `verify_jwt` stays on by default, and `callerOf` is the real check
([edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md)). A new function
needs a full `npx supabase stop && npx supabase start` before the router knows it.

| file | what |
|---|---|
| `index.ts` | `Deno.serve`, CORS (as `delete-account` does: the web app calls it from a browser), `callerOf`, the consent check, the quota pre-check, the SSE writer. It wires in the real database, adapter and clock |
| `protocol.ts` | request validation, event types, `FAILURES` |
| `loop.ts` | one turn: model calls, tool dispatch, caps |
| `prompt.ts` | the system prompt, the per-turn context message, `promptVersion()` |
| `tools/*.ts` | the registry (`tools/index.ts`, in one fixed order) and one file per family |
| `usage.ts` | prices, cost arithmetic, quota decisions |
| `adapters/types.ts` | `ModelAdapter`, `ToolSpec` |
| `adapters/anthropic.ts` | imports `npm:@anthropic-ai/sdk@0.133.0` (the version `package.json` pins) |
| `adapters/fake.ts` | the scripted model, for free verification (below) |

**Everything except `index.ts` and `adapters/anthropic.ts` imports nothing from `npm:` or `jsr:` and
never touches `Deno`.** Those modules take their database, adapter and clock as arguments, so Jest
can test them. `deno` is not installed on this machine. Database access goes through a structural
type (`rpc`, `from`), as [listsApi.ts](../../../src/lib/listsApi.ts) types its failures. Use relative
imports with the `.ts` extension, which both Deno and Jest resolve.

**Never log** message text, tool inputs or results, names, or the conversation. Log codes, statuses,
token counts, cost and durations, one line per model call and one per turn.

**`serviceClient()`** in `_shared/supabase.ts` is documented as being for `apple_tokens` only. Extend
its comment to `ai_usage`, and use it for nothing else: every tool runs as the caller.

### Request

`POST /functions/v1/chat`, with `Authorization: Bearer <access token>` and `apikey`, as supabase-js
sends them. The JSON body:

```ts
type ChatRequest = {
  v: 1;
  conversation: Conversation | null;           // null starts a new chat
  input:
    | { type: 'message'; text: string }        // 1–4,000 characters after trim
    | { type: 'decisions'; decisions: Record<string, Decision> };  // step 6
  context: {
    locale: string;                            // i18n.locale
    timeZone: string;                          // deviceTimeZone()
    now: string;                               // ISO 8601, with offset
    screen: 'Lists' | 'ListDetail' | 'Sharing' | 'Account' | 'Notifications' | 'BlockedPeople' | null;
    openList: { id: string; name: string; role: 'reader' | 'writer' | 'owner' } | null;
    theme: 'day' | 'night' | 'auto';
    listSort: { az: 'asc' | 'desc' | null; date: 'asc' | 'desc' };
    itemSort: { todo: 'first' | 'last' | null; az: 'asc' | 'desc' | null; date: 'asc' | 'desc' } | null;
  };
};

type Conversation = {
  v: 1;
  model: string;          // `${provider}:${model}`, e.g. 'anthropic:claude-sonnet-5-5'
  prompt: string;         // promptVersion(): first 16 hex of SHA-256 over the system prompt and the tool list
  transcript: unknown[];  // the adapter's own format; opaque to the loop and to the app
  lastInputTokens: number;  // the last call's input tokens, cached included, for `conversation_full`
};                        // steps 6 and 7 add fields
```

- **The request body is capped at 1 MB.** Anything malformed or oversized is `invalid_request`.
- **A conversation whose `model` or `prompt` differs from the server's** is refused with
  `conversation_outdated`. A deploy that changes the prompt or a tool, or a model change, therefore
  ends every open conversation. That is what keeps the history append-only and byte-identical,
  which Sonnet 5.5's preserved thinking needs.
- **Everything the app sends is the user's own word.** A forged conversation can only make the model
  believe something false, or run a call the user could make anyway. RLS bounds every call, and the
  quota bounds the cost.

### Response

Refusals before the turn starts are JSON `{ code, message }` with the status from `FAILURES`, as
`callerOf` answers. An accepted request answers `200` `text/event-stream`, with frames
`event: <type>\ndata: <json>\n\n` and a `: ping` comment every 15 s:

| event | data | when |
|---|---|---|
| `text` | `{ delta }` | the reply as it streams. Text from successive model calls in one turn is joined by a blank line |
| `status` | `{ tool }` | a tool starts, so the screen can say it is working |
| `action` | `{ id, name, args }` | step 3: a device action to apply now |
| `confirm` | `{ calls }` | step 6: the turn has paused for the user's decisions |
| `outcome` | `{ id, status, code, message }` | step 6: what a confirmed call did |
| `card` | — | never built: step 7 shows the user names through its replies and its cards (7a) |
| `error` | `{ code, message }` | the turn ended early. A `done` still follows, unless the code is `42501` |
| `done` | `{ conversation, wrote, usage: { todayUsd, limitUsd } }` | the turn's last event. `wrote` is true when any write was `applied` |

`FAILURES` takes `apple.ts`'s shape and status rule: a 4xx is shown verbatim, and a 5xx reads as
retryable. The codes the stream carries are listed here too, so step 5 maps every one.

| code | status | English |
|---|---|---|
| `invalid_request` | 400 | The assistant couldn't read that request. Update the app and try again. |
| `consent_required` | 403 | Turn on the assistant first. |
| `over_quota` | 429 | You've used today's assistant allowance. It resets at midnight UTC. |
| `conversation_outdated` | 409 | The assistant has been updated. Start a new chat. |
| `conversation_full` | 413 | This chat is long. Start a new one. |
| `model_unavailable` | 424 | The assistant isn't available right now. Try again in a minute. |
| `refused` | — (stream) | The assistant can't help with that. |
| `turn_limit` | — (stream) | That took too many steps. Try asking in smaller parts. |
| `chat_not_configured` | 500 | The assistant isn't set up on the server. |

- **A revoked session:** `callerOf` already answers `403` `42501` `this device has been signed out`.
  If a tool's call raises that text mid-turn, the loop stops at once. It sends
  `error { code: '42501', message: 'this device has been signed out' }` and closes the stream with no
  `done`. The app signs out
  ([session-revoked-write-redirects](../../kb/entries/session-revoked-write-redirects.md)).
- **A client that disconnects** stops the loop before its next model call: a failed write to the
  stream is the signal. Writes already made stay made. Nothing more is spent.

### The turn (`loop.ts`)

1. **Consent:** `user.user_metadata.ai_chat_consent?.version >= 1`. Otherwise `consent_required`.
2. **Quota:** `ai_usage_today >= CHAT_DAILY_LIMIT_USD`. Otherwise `over_quota`. Both checks come before
   the stream opens.
3. Append the user's message, then the per-turn context as a system message (`prompt.ts`), through the
   adapter.
4. Call the model and stream its text.
   - **After every call:** `record_ai_usage` (with `p_turn` on the first call).
   - **Then, by the stop reason:**
     - `done`: emit `done`.
     - `refused`: emit `error refused`, then `done`.
     - `max_tokens`: treat as `done`, and log it.
     - `tools`: run every call in the message, in order, and append all the results in **one** user
       message. Then go back to 4.
5. **Before every call after the first:** re-check the quota (`error over_quota` then `done`), and
   the call count. More than `CHAT_MAX_CALLS_PER_TURN` (default 8) gives `error turn_limit`, then
   `done`.
6. **After the turn:** if the model's last call took more than `CHAT_MAX_CONTEXT_TOKENS` (default
   60,000) input tokens, cached ones included, the *next* request with this conversation gets
   `conversation_full`. The count travels in `conversation.lastInputTokens`, so this needs no
   server state.

**Tool results.** A tool's input is validated against its own schema before it runs, whatever `strict`
promised. An invalid input becomes an error result the model can read, never a thrown error. Each
tool returns plain JSON. A write reports a `status`:

- `applied`.
- `in_bin`: the database's `write_outcome` `target_deleted`. Nothing changed, because the list or the
  item is in the bin. This is not success. The model can offer a restore.
- `refused`, with `code` (SQLSTATE) and `message` (the database's own `raise` text). Examples:
  `42501`, `P0002`, `22023`, `LM001`–`LM003`.
- `failed`, with `message`: the network or the server.

Copy the classification from `resultFor` and its callers in `listsApi.ts`, rather than re-deriving it.

### The adapter

```ts
interface ModelAdapter {
  id: string;                                   // 'anthropic:claude-sonnet-5-5'
  /** Appends `add` to `transcript`, calls the model once, streams text, returns the grown transcript. */
  call(args: {
    system: string;
    tools: ToolSpec[];                          // neutral: name, description, JSON Schema input
    transcript: unknown[];
    add: Array<
      | { kind: 'user'; text: string }
      | { kind: 'context'; text: string }
      | { kind: 'results'; results: Array<{ callId: string; content: unknown; isError: boolean }> }
    >;
    onText: (delta: string) => void;
    signal: AbortSignal;
  }): Promise<{
    transcript: unknown[];
    calls: Array<{ id: string; name: string; input: unknown }>;
    stop: 'done' | 'tools' | 'refused' | 'max_tokens';
    usage: { input: number; output: number; cacheRead: number; cacheWrite: number; costMicros: number };
  }>;
  validateTranscript(transcript: unknown): boolean;
}
```

`adapterFor(env)` in `adapters/types.ts` picks one by `CHAT_PROVIDER`:

- **Unset** means `anthropic`.
- **Unknown provider, unknown model, or a missing key** gives `chat_not_configured`. A model with no
  price can't be held to the quota.

**`adapters/anthropic.ts`**, from the bundled Claude API reference (2026-10-06), checked against the
SDK when written:

- **The request:** `client.messages.stream(...)`, with `apiKey` from `CHAT_ANTHROPIC_API_KEY`
  (explicit, never the SDK's default lookup), `model: CHAT_MODEL` (default `claude-sonnet-5-5`), and
  `max_tokens: 8000`.
  - Effort: `output_config: { effort: CHAT_EFFORT }`, default `low`.
  - No `thinking` field (adaptive).
  - Caching: `system` as one text block, and top-level `cache_control: { type: 'ephemeral' }`.
- **Tools:**
  - `strict: true` on each, with `additionalProperties: false`, and every property in `required`. An
    optional input is a nullable type.
  - `tool_choice` left at `auto`: forcing a tool is a 400 on Sonnet 5.5.
  - Leave `eager_input_streaming` off: inputs are small, and off keeps `strict`'s guarantee.
- **The context goes in a mid-conversation system message** (`{ role: 'system', content }`) right
  after the user's message, so the cached prefix (tools, system, history) never changes.
  - Sonnet 5.5 supports this without a beta header.
  - A later turn appends its user message after it. Never edit or remove an earlier one.
- **Append `response.content` unchanged**, thinking blocks included, and every assistant message
  whole.
  - Parallel tool calls are allowed. All their results go in one user message.
  - If the transcript ends in a user message of tool results (a turn cut short by the quota or the
    call cap), the next user text is appended as a new user message. The API joins consecutive
    user messages.
- **Text:** stream `text` deltas to `onText`. On Sonnet 5.5, longer notes between tool calls come back
  as `thinking` blocks, empty under the default display. They are not shown.
- **Stop reasons:**
  - `refusal` becomes `refused`. Read `stop_reason` before `content`.
  - `tool_use` becomes `tools`.
  - `end_turn` becomes `done`.
- **Errors:** the SDK's typed errors. Rate limit, overload, 5xx and connection errors become
  `model_unavailable` (after the SDK's own two retries). An authentication error becomes
  `chat_not_configured`. Use the typed classes, never message text.
- **Prices**, in `usage.ts`, per million tokens, in US dollars, keyed `provider:model`.
  `anthropic:claude-sonnet-5-5` costs $2 in, $10 out, $0.20 for a cache read and $2.50 for a
  5-minute cache write. A model is added by adding its row. Step 4 adds open-weight models from other
  providers beside it.

**`adapters/fake.ts`**: free, deterministic, **local only**.

- **It refuses** (`chat_not_configured`) unless `SUPABASE_URL` is the local stack's internal address.
  Read that value from the container, and record it in the log.
- **Its transcript** is its own plain JSON.
- **Its replies:**
  - A user message that parses as `{ "fake": [{ "name", "input" }, …] }` gives those tool calls in
    one message, after the text `Fake: calling <names>`.
  - Tool results get the text `Fake results: <JSON>`, and the turn stops.
  - Any other text gets `Fake echo: <text>`.
- **Its usage:** zero tokens, and a cost of `CHAT_FAKE_COST_USD` (default `0.01`) per call, so the
  quota can be proven for free.

It is how steps 1, 3, 5, 6 and 7 are verified without spending money.

### The system prompt (`prompt.ts`)

English, short (the whole prefix, tools included, is re-read uncached after 5 idle minutes), and
**byte-identical across requests**: no date, no name, nothing per user. Tool descriptions say when
to use each tool and what it returns. Write it to these rules. Step 3 adds its own.

1. **Who it is:** the assistant inside ShoppingLoop, a shopping-list app. It is an AI and says so if
   asked, with no human name or persona.
2. **Language:** reply in the language of the user's latest message, or in the app language from the
   context when that is unclear. Never translate the words the user gives as a list or item name.
3. **Form:** plain text, no Markdown (no `**`, `#`, tables or links). Short. One `• ` line per row
   when listing.
4. **Acting:**
   - Use the tools for anything about the user's data. Never say something was done unless a tool
     result says so.
   - Look things up before acting on them, and never invent an id. When the user's words match more
     than one list or item, ask which, naming the candidates. When the user names no list, use the
     open list from the context.
   - Say so when a page was not read to the end (`next` not null).
5. **Roles:** a reader can't change items; a writer can't rename or bin the list. Say so instead of
   trying. The database decides; this only saves a refused call.
6. **Refusals:** explain a refused write in the user's language. For a limit (`LM001`–`LM003`), give
   its number.
7. **Scope:** the app, shopping, cooking and the household. For anything else, say in one sentence
   that it can't help with that here.
8. **When no tool fits:** say so plainly and name, briefly, what it can do. Don't guess.

Don't add wording that discourages tool use ("only when strictly necessary"). Sonnet 5.5 follows it
and stops looking things up.

**The per-turn context message** renders `context` in a fixed order, as one compact block, headed as
coming from the app. Fields: now, time zone, app language, screen, open list (id, name, role), theme,
list sort, item sort.

### Tools in this step

All input properties are required. `string|null` means nullable. Ids are UUIDs as the database
returns them; the tool rejects anything else. Pages are **100 rows**. `after` is the `next` the
previous page returned: an opaque base64url of the keyset.

| tool | input | makes the call of | returns to the model |
|---|---|---|---|
| `list_lists` | `bin: boolean, query: string\|null, after: string\|null` | `fetchLists`: `liveListPage` or `binListPage`, the same rooting and keyset. `query` adds an `ilike` on `lists.name`, escaped | `{ lists: [{ id, name, role, deletedAt }], next }`. Page 1 of the live stream adds `counts: { owned, total }` (`fetchListCounts`) |
| `list_items` | `listId, bin: boolean, query: string\|null, after: string\|null` | `fetchItems`, with `ilike` on `title`. Page 1 adds the list (`fetchList`) | `{ list: { id, name, role, deletedAt }, items: [{ id, title, done, createdAt, deletedAt }], next }` |
| `create_list` | `name` | `insertList`, with the id from `crypto.randomUUID()` | `{ status, listId }` |
| `rename_list` | `listId, name` | `renameList` | `{ status }` |
| `set_list_deleted` | `listId, deleted: boolean` | `setListDeleted` | `{ status }` |
| `add_items` | `listId, titles: string[]` (1–50) | `addItem`, once per title, in order, each with a fresh id | `[{ title, status, itemId, code, message }]` |
| `rename_item` | `itemId, title` | `renameItem` | `{ status }` |
| `set_items_done` | `itemIds: string[]` (1–200), `done: boolean` | `setItemDone`, once per id | `[{ itemId, status, code, message }]` |
| `set_items_deleted` | `itemIds: string[]` (1–200), `deleted: boolean` | `setItemDeleted`, once per id | `[{ itemId, status, code, message }]` |

- **Match in the query, never over a fetched page.** PostgREST's `max_rows` cuts at 1,000 without
  saying so ([max-rows-is-a-silent-ceiling](../../kb/entries/max-rows-is-a-silent-ceiling.md)), and
  a list can pass it.
- **`ilike` folds case, not accents.** The app's own search folds both (`fold` in `arrange.ts`). The
  model may retry with another spelling.
- **Reads go through the select's own rooting** ([read-rooted-at-list-members](../../kb/entries/read-rooted-at-list-members.md));
  never read `lists` directly.
- **Batch tools run their calls one by one, in order.** A refusal on one doesn't stop the rest. A
  `42501` session revocation does (see Response).

### Settings and secrets

Add to `[edge_runtime.secrets]` in `config.toml`, each as `NAME = "env(NAME)"`:
`CHAT_PROVIDER`, `CHAT_MODEL`, `CHAT_EFFORT`, `CHAT_ANTHROPIC_API_KEY`, `CHAT_DAILY_LIMIT_USD`,
`CHAT_MAX_CALLS_PER_TURN`, `CHAT_MAX_CONTEXT_TOKENS`, `CHAT_FAKE_COST_USD`.

- An unset value takes the default above.
- Add a comment above the block, in the Apple block's style.
- **Locally they come from the shell at `npx supabase start`**, which wins over `.env`. Example:
  `CHAT_PROVIDER=fake npx supabase start`. A change needs `stop && start`.
- **`CHAT_ANTHROPIC_API_KEY` never goes in `.env` or any file in the repo**, and never in an
  `EXPO_PUBLIC_` variable.
  - It is a key for a dedicated Anthropic Console workspace with its own spend limit (step 10). It is
    not the owner's translation profile.
  - The owner puts it in their shell for a paid run.
- **`.env.example`** names the new variables in a comment, with no `NAME=` line for the key, as it
  does for the Apple ones.
- **Never `config push`.** These lines are local-only. Cloud secrets are the owner's, set in step 10.

## Tests

`npm test` should pick up `supabase/functions/chat/**/*.test.ts` under the `jest-expo` preset.
Check that it really runs them (the suite count goes up), and record how. Fake the database at
whatever seam keeps the tests short; a module of query functions is the suggested one. Cover:

- **Request validation:**
  - each malformed shape gives `invalid_request`;
  - over 1 MB gives `invalid_request`;
  - a foreign `model` or `prompt` gives `conversation_outdated`;
  - an over-long conversation gives `conversation_full`.
- **`promptVersion()`:**
  - stable across calls;
  - changes when a tool's description or schema changes.
- **The loop, with the fake adapter:**
  - text only;
  - one tool round;
  - parallel calls whose results go back in one message;
  - the call cap gives `turn_limit` then `done`;
  - `refused` gives `error` then `done`;
  - the quota runs out mid-turn;
  - a mid-turn `42501` session refusal gives `error` with no `done`, and no further call;
  - an aborted signal makes no further call;
  - `wrote` is true only after an `applied` write.
- **`usage.ts`:**
  - Sonnet 5.5's cost for a known mix of tokens, exact to the micro-dollar;
  - an unknown model refused.
- **The Anthropic adapter's request building, without the network:**
  - tools strict, in registry order, with stable bytes;
  - the context as a `system` message after the user's;
  - an earlier transcript passed through untouched;
  - no `thinking` and no `tool_choice` fields.
- **Each tool:**
  - the exact call it makes (the same as its `*Api.ts` twin);
  - the mapping of `applied`, `in_bin`, `refused` and `failed`;
  - cursor encoding round-trips;
  - `query` escaping of `%`, `_`, `,` and `)`.

## Verification

1. `npm test` and `npm run typecheck` pass.
2. **Over HTTP, against the local stack with `CHAT_PROVIDER=fake`. Free.**
   - Sign in a throwaway account through OTP (Mailpit and `/auth/v1/verify`). **Never `maya@` or
     `maya3@example.com`.**
   - Set its consent with `PUT /auth/v1/user` `{ "data": { "ai_chat_consent": { "version": 1, "at": "…" } } }`.
   - Drive every tool with `{"fake": [...]}` messages, through `curl -N`.
   - Check the rows as `postgres` in `psql`, never by the absence of an error
     ([refused-writes-return-zero-rows](../../kb/entries/refused-writes-return-zero-rows.md)).
   - **Record:**
     - the SSE framing, and the `ping`;
     - `done.conversation` fed back into a second turn;
     - no token, which is `callerOf`'s refusal;
     - no consent, which is `403` `consent_required`;
     - over quota (`CHAT_DAILY_LIMIT_USD=0.02`): two turns pass, the third is `429`;
     - a mid-turn quota stop;
     - a tampered `model`, which is `409`;
     - a reader's `add_items`, which is `refused` `42501`;
     - a binned list's `add_items`, which is `in_bin`;
     - a revoked session, which is `42501` with no `done`;
     - a realtime `list/changed` reaching a second session of the same account after a chat write;
     - the `ai_usage` rows;
     - `anon` and `authenticated` unable to execute the three functions.
3. **CORS through the edge runtime directly**, bypassing Kong, as the KB entry describes for
   `delete-account`. A local CORS check through Kong proves nothing.
4. **One paid smoke, only on the owner's go-ahead, in the owner's terminal.**
   - The owner starts the stack with `CHAT_ANTHROPIC_API_KEY` set and `CHAT_PROVIDER` unset.
   - Three messages, one per language:
     - "add milk and eggs to <list>";
     - "co mam na liście <list>?";
     - "отметь молоко как купленное".
   - **Record:**
     - the rows;
     - each turn's cost from `ai_usage`;
     - `cache_read_input_tokens` on the second call of a turn;
     - the time to the first `text` event.
   - Expect well under 10 ¢ in all.
5. `npm run kb:audit`. Investigate any failure. Never change code or a check to make one pass. A fact
   this step changed goes to the `kb-writer` agent (below).

## After this step

- Write `implementation-log-step-1.md`. Cover decisions, problems, verification, and the paid smoke's
  numbers (or that it did not run).
- **Hand to `kb-writer`, in one batch,** what a careful reader of the code would still get wrong.
  Candidates:
  - **edge-functions-local-dev-loop:** a fourth function; CORS on two functions now, not one; the chat
    settings in `[edge_runtime.secrets]` from the shell; the fake provider being local-only.
  - **A new entry, a decision:** the chat runs as the caller on the server, the conversation lives on
    the device, and the `model`/`prompt` check keeps the history append-only.
  - **deletion-is-a-tombstone:** a fourth nightly purge, `purge_ai_usage`, after 90 days.
  - **writes-retry-from-an-outbox:** chat writes never enter the outbox.
- Do not run `/librarian deposit`. That is the owner's sweep, once the task is done.
