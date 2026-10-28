# Step 1 — implementation log: `ai_usage`, the `chat` function, list and item tools

Date: 2026-10-27. Spec: [description-step-1.md](description-step-1.md). Local only: no cloud
command, no app change, nothing committed.

User requests after the spec, verbatim, in order:

1. "Implement step 1 of ai/tasks/36-ai-chat"
2. "Do you need anything from me before you start?" Answers: local stack restart "Yes, restart freely
   (Recommended)"; paid smoke "Later, I'll tell you (Recommended)".
3. Migration route, asked after the sandbox blocked `migration up` (below): "I'll run it myself
   (Recommended)".
4. "Migrationas applied. Staging timezone is UTC"

## What was built

- `supabase/migrations/20261027000000_ai_usage.sql`: the table, `record_ai_usage`, `ai_usage_today`,
  `purge_ai_usage`, as the spec gives them. `…000001_purge_ai_usage_schedule.sql`: `purge-ai-usage` at
  `45 3 * * *`.
- `supabase/functions/chat/`. Only `index.ts` and `adapters/anthropic.ts` import `npm:` or touch `Deno`:
  - `protocol.ts`: types, `FAILURES`, `readSettings`, `parseRequest`, `checkConversation`.
  - `sse.ts`: framing, ping, abort.
  - `prompt.ts`: `SYSTEM_PROMPT`, `contextMessage`, `promptVersion`.
  - `usage.ts`: prices, cost, quota.
  - `loop.ts`: `admit`, `runTurn`.
  - `adapters/`: `types.ts`, `anthropicMessages.ts`, `anthropic.ts`, `fake.ts`.
  - `tools/`: `index.ts` (registry, `runTool`), `schema.ts`, `tool.ts`, `db.ts`, `outcome.ts`,
    `cursor.ts`, `lists.ts`, `items.ts`.
- 10 test suites beside them.
- `config.toml`: eight `CHAT_*` lines in `[edge_runtime.secrets]`, with a comment.
- `.env.example`: a comment block with no `KEY=` lines.
- `_shared/supabase.ts`: `serviceClient()`'s comment now names `ai_usage`.
- `scripts/chat-smoke.mjs` (added 2026-10-28): the paid smoke, run by the owner (below).

## Decisions (beyond the spec, or choosing within it)

1. **The Anthropic adapter is split.**
   - `anthropicMessages.ts` is pure: `buildParams`, `appendAdd`, `stopOf`, `afterAnswer`, `usageOf`,
     `validateTranscript`. Jest tests it.
   - `anthropic.ts` holds the SDK client, `messages.stream`, `on('text')`, `finalMessage()` and the
     typed-error mapping, and is not run by Jest.
   - Error mapping: Auth, PermissionDenied and NotFound → `chat_not_configured`. BadRequest and
     Unprocessable → `invalid_request`. Everything else → `model_unavailable`. `APIUserAbortError` →
     `Aborted`.
   - Client options: `maxRetries: 2`, `timeout: 60_000`.
2. **`ModelAdapter.append(transcript, add)`** was added to the interface. When the quota, the call cap
   or a usage failure cuts a turn short, it still delivers the results of calls that already ran, so
   every `tool_use` keeps its `tool_result`.
3. **Transcript rollback rule** (`loop.ts`):
   - A refused or failed first call: `done.conversation` is the incoming conversation exactly. A new
     chat gets `transcript: []`.
   - A refusal or failure on a later call: the transcript after the last good call, plus pending
     results.
   - A refusal discards its partial output (Claude API reference). Partial `text` deltas have already
     been streamed; step 5 decides what the screen does with them.
   - Why: a mid-conversation `system` message must be followed by an assistant turn or be last.
4. **`max_tokens` with `tool_use` blocks**: `afterAnswer` appends an `is_error` "not run" results
   message.
5. **`adapterFor(settings, factories)`** in `adapters/types.ts`:
   - `index.ts` passes `{ anthropic, fake }` in, so `types.ts` imports no `npm:`.
   - The per-provider checks are a `switch`: an Anthropic key plus a price, or the fake on
     `SUPABASE_URL === 'http://kong:8000'`.
   - A new provider adds a case there, its adapter file, and its price.
6. **The usage-RPC failure policy**: if `record_ai_usage` fails after a call, the turn ends with
   `model_unavailable` + `done`. Pending calls are answered as not run. This fails closed: a broken
   counter can't let spend run past the quota.
7. **Cost** is `ceil(Σ tokens × µ$/MTok ÷ 1e6)` in integers. It never under-counts. Sonnet 5.5 row:
   2,000,000 / 10,000,000 / 200,000 / 2,500,000.
8. **Strict schemas** use only `type`, `properties`, `required`, `additionalProperties: false`,
   `items`, `anyOf` (for nullable) and `format: uuid`.
   - No `min*`/`max*`: strict tool use doesn't support them.
   - The limits (titles 1–50, ids 1–200, non-empty trimmed text) are in the descriptions and in
     `Tool.check`.
   - UUIDs must be lowercase, as the database returns them.
9. **Write results** are uniformly `{ status, code, message }`, with nulls when not set.
   - Batches add `title`/`itemId`, and `create_list` adds `listId`.
   - `writeStatus` copies `resultFor`/`verdictFor`: `23505` → applied; `P0002` and `LM00x` → refused
     whatever the status; status 0, ≥500 or 401 → failed; other 4xx → refused.
   - `42501` + `this device has been signed out` throws `SessionRevoked`.
10. **Cursor**: base64url of `{s, t, id}`. Decoding requires the matching stream, a timestamp regex
    and a UUID, since the values are interpolated into `or()`.
11. **Request parsing**:
    - Unknown keys are ignored and dropped. Only known fields are rebuilt.
    - The message length (1–4,000) counts code points.
    - A `decisions` input is `invalid_request` until step 6.
    - Order in `index.ts`: `POST` only → `callerOf` → settings/adapter → `Content-Length` > 1 MB →
      body → `checkConversation` → `admit` (consent, then quota) → stream.
12. **Fake `waitMs`** (≤ 20 s) in the script JSON. It exists to see the ping, and to revoke a session
    mid-turn.
13. **`list_items` on a list the caller can't see** returns an `isError` `not_found` result instead of
    an empty page.
14. **Settings**: an empty value is unset. An invalid value (unknown effort, non-number, negative,
    calls < 1) → `chat_not_configured`.
15. **Not added to `npm run typecheck`**: KB `tsconfig-explicit-types-array` requires
    `supabase/functions` to stay excluded.

## Problems hit

- **The sandbox blocks host → `127.0.0.1:54321/54322`.**
  - `curl` exits 28, and `npx supabase migration up --local` fails with `LegacyDbConnectError`
    (connection timed out). `nc -z` still reports the port open.
  - Running outside the sandbox was denied by the auto-mode classifier. The owner ran `migration up`.
  - `npx supabase status/stop/start`, `docker exec … psql` and HTTP from inside
    `supabase_studio_shopping-list` all work. Every HTTP check ran there, against `http://kong:8000`,
    Mailpit `http://supabase_inbucket_shopping-list:8025` and the edge runtime
    `http://supabase_edge_runtime_shopping-list:8081`.
  - supabase-js 2.112.4 (and deps `tslib`, `iceberg-js`, `@supabase/phoenix`) was copied from
    `node_modules` into a scratch dir and `docker cp`'d in for the realtime check.
- **Flaky baseline.** The first `npx jest` before any chat code ran 455 s with 12 failed suites
  (45 tests). The two reruns: 53/53. Load, not code.
- **`tsc` with file arguments** needs `--ignoreConfig` (TS5112). zsh does not word-split `$F`, so the
  files go through `xargs`.
- **`db.test.ts`, first draft**: an item search's `ilike` sits one call later than a list search's.
  `fetchList` throws on the stub's empty array after recording its calls, so `appCalls` swallows it.
  These were test bugs, not code bugs.
- **`checkConversation`'s return type was too wide** for `fail()`. The throwaway Deno tsconfig caught
  it.

## Verification

**Tests and type-checks**
- `npm test`: 63/63 suites, 1,382/1,382 tests (baseline 53/1,219). The 10 new suites hold 163 tests,
  and the default `testMatch` found them with no config change.
- `npm run typecheck`: clean.
- The ad-hoc `tsc` over every chat `.ts` except `index.ts`, `anthropic.ts` and `db.test.ts`
  (`--types node,jest`): clean.
- `index.ts` and `anthropic.ts` were checked with a throwaway tsconfig. It maps `npm:@anthropic-ai/sdk@0.133.0`
  and `npm:@supabase/supabase-js@2.112.4[/cors]` to `node_modules`, and adds a minimal
  `declare namespace Deno`. Clean after the `checkConversation` fix, which shows the request params
  and the error classes match SDK 0.133.0's types.

**Migration** (applied by the owner)
- `proacl` for all three functions: `{postgres=X/postgres,service_role=X/postgres}`.
  `purge_ai_usage`'s `service_role` grant comes from the default privileges.
- Table `relacl`: `{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`. RLS is on, with 0
  policies.
- The cron job `purge-ai-usage` is at `45 3 * * *`. Both versions are in `schema_migrations`.

**Time zone.** Local `show timezone` = UTC (2026-10-27). Staging: UTC, reported by the owner
2026-10-27.

**Container facts**
- `SUPABASE_URL` = `http://kong:8000`.
- An unset `env()` secret is absent from the container (`printenv` exits non-zero).

**Over HTTP**
- Setup: the stack was restarted with `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=0.02`, so the fake
  costs $0.01 a call.
- Accounts: throwaway `chat-a-mvqqu550@example.com` (A) and `chat-b-mvqqu550@example.com` (B), signed
  in by OTP through Mailpit and `/auth/v1/verify`, with consent set by `PUT /auth/v1/user`.
- A's `ai_usage` row was deleted with the service role before each turn, unless the check was about
  the quota.

| check | result |
|---|---|
| no token (through Kong) | 401 `no_authorization` "This endpoint requires a valid Bearer token" (`callerOf`, GoTrue's words) |
| no consent | 403 `consent_required` |
| framing | 200 `text/event-stream; charset=utf-8`, `event: text` / `data: {"delta":"Fake echo: hello there"}`, then `done` with `prompt` `c220b8f97a649ff8`, `usage {todayUsd 0.01, limitUsd 0.02}`; 146 ms |
| `done.conversation` fed back | 200; transcript 3 → 6 entries, the first 3 byte-identical |
| tampered `model` / `prompt` | 409 `conversation_outdated` (both) |
| `lastInputTokens` 60,001 | 413 `conversation_full` |
| no `context` / a `decisions` input | 400 `invalid_request` (both) |
| `create_list` ×7 in one message | 7 `status` events, all `applied`, `wrote: true` |
| `list_lists` | 7 lists, `next: null`, `counts {owned 7, total 7}` |
| `add_items` `[' Milk ', 'Eggs', 'Bread']` | 3 × applied, `Milk` trimmed |
| `list_items`, and query `MILK` | list with role owner; `[Milk, Eggs, Bread]`; search → `[Milk]` |
| `rename_item`, `set_items_done`, `set_items_deleted`, `rename_list` in one message | all applied; bin `[Bread]`, live `[[Oat milk,false],[Eggs,true]]`; restore applied |
| paging | `add_items` 50+50+1 = 101 applied; page 1 = 100 (last `Item 099`) with a `next`; page 2 with it = `[Item 100]`, `next: null` |
| binned list | `set_list_deleted` true → applied; `add_items` → `in_bin`; bin `list_lists` shows it; restore → applied |
| invalid input | `input.listId must be an id from a tool result`; `titles must hold 1 to 50 titles`; `unknown_tool` |
| reader (B, membership inserted with the service role) | `add_items` → `refused 42501 "not allowed to add to this list"`; `list_items` reads 3 items, role reader |
| quota | 200, 200, 429 `over_quota`; row `turns 2, calls 2, cost_micros 20000` |
| mid-turn quota (row seeded at 10,000) | `text, status:list_lists, error:over_quota, done`; transcript ends in `results`; row `calls 1, cost 20000` |
| ping (`waitMs` 16000) | one `: ping` before the text; 16,139 ms |
| streaming through Kong (chunk-timed) | `: ping` at 15,095 ms, text at 16,119 ms, `done` at 16,147: not buffered |
| realtime | A's second session (supabase-js, private `user:<uid>`, as `listsChannel.ts` subscribes) got `list/changed {listId: L1, source: items, op: INSERT}` after a chat `add_items` |
| revoked mid-turn | `waitMs` 4000; `logout?scope=others` from A's second session → 204; stream `text, status:add_items, error 42501 "this device has been signed out"` with no `done`; the next request is 403 `42501` |
| clients refused on the 3 functions | anon 401 `42501 permission denied for function …`, authenticated 403 the same, `GET ai_usage` authenticated 403 |
| final rows | B: `turns 1, calls 2, cost 20000` |

**Rows checked as `postgres`**
- L1 was renamed `mvqqu550 food` and holds 4 items: Oat milk (not done), Eggs (done), Bread
  (restored), Nudge.
- `mvqqu550 5000` holds 101 items. `mvqqu550 xzzy` is live, with 0 items.
- The titles `From a reader`, `After revoke` and `Into the bin` exist nowhere (0 rows).

**CORS, straight to the runtime**
- `OPTIONS` → 200 with `Access-Control-Allow-Origin: *` and the `corsHeaders` list.
- `POST` with a token: the SSE stream carries `*`, and a 400 JSON carries `*`.
- `POST` with no `Authorization` → the runtime's own 401 `UNAUTHORIZED_NO_AUTH_HEADER`, no CORS
  headers. The function never runs.
- Through Kong: 401 with `*`.

**`ilike`** (measured on the local stack, as the spec asked):

| search | matched |
|---|---|
| `50%` | only `… 50%_off`, not `… 50 plain` or `… 5000` |
| `%_` | only `… 50%_off` |
| `a,b)` | `a,b)`: no quoting needed in a plain filter |
| `"`, `(` | `[]`, no error |
| `XZZY` | `xzzy`: case folds |
| `x*y` | **both `x*y` and `xzzy`**: PostgREST turns `*` into `%`, and it can't be escaped. Accepted: a search with `*` matches more, never less |

`db.test.ts` encodes the escaping. The `*` behaviour is the server's, so it is recorded here and in
the KB.

**Logs.** The edge runtime shows one `chat call n: …` line per call and one `chat turn: <end> …`
line per turn. A case-insensitive grep for `milk`, `eggs`, `bread`, `hello there`, `groceries` and
the run id found 0 lines.

**`npm run kb:audit`**: 0 errors. The 4 ground-moved warnings were for the edited
`config.toml`/`.env.example`/`_shared`. `kb-writer` resolved them, and `kb:check` is clean after.

Left in place: the stack still runs `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=0.02`. Throwaway
accounts `chat-a-mvqqu550@`, `chat-b-mvqqu550@` and one `chat-stream-…@example.com` remain, with
their 7 lists.

## Paid smoke: run 2026-10-28 by the owner

Added a day after the rest of this log.
- **How it ran.** The owner ran `scripts/chat-smoke.mjs` (written for it; its header holds the
  procedure) in their own terminal.
  - Stack: local, `CHAT_ANTHROPIC_API_KEY` from the shell (`read -rs`), every other `CHAT_*` unset.
  - Settings: `anthropic:claude-sonnet-5-5`, effort `low`, limit 0.25.
  - Agents could not run it: the Claude Code auto-mode classifier refused even the guard-only run
    against the fake stack ("Real-World Transactions"). Only `node --check` ran here.
- **Setup.** Account `chat-paid-mvryjp0l@example.com` and list `Weekend`.
  - One conversation, with `done.conversation` fed back each turn.
  - Context: `locale en`, `Europe/Warsaw`, screen `Lists`.

| turn | tools | calls | first `text` | turn cost | reply |
|---|---|---|---|---|---|
| 1 "add milk and eggs to Weekend" | `list_lists`, `add_items` | 3 | 13,672 ms (turn 13,689) | $0.0118 | "I added milk and eggs to Weekend." |
| 2 "co mam na liście Weekend?" | `list_items` | 2 | 2,824 ms (2,837) | $0.0048 | Polish; lists `milk`, `eggs` untranslated; "none checked off yet" |
| 3 "отметь молоко как купленное" | `set_items_done` | 2 | 2,539 ms (2,546) | $0.0037 | Russian; «milk» marked bought |

**Rows.** `milk` done, `eggs` not done; neither deleted.

**`ai_usage`.**
- The row: day 2026-10-28, turns 3, calls 7, input 14, output 563, cache_read 20,743, cache_write
  4,170, `cost_micros` 20,234.
- 20,234 is $0.0202, the sum of the three `chat turn` lines (11,754 + 4,780 + 3,700). The spec's
  expectation was "well under 10 ¢".

| call (turn.call) | stop | in | out | cache_read | cache_write | µ$ | ms |
|---|---|---|---|---|---|---|---|
| 1.1 | tools | 2 | 94 | 0 | 2,948 | 8,314 | 9,674 |
| 1.2 | tools | 2 | 104 | 2,948 | 183 | 2,092 | 1,466 |
| 1.3 | done | 2 | 16 | 3,131 | 223 | 1,348 | 808 |
| 2.1 | tools | 2 | 138 | 3,354 | 112 | 2,335 | 1,392 |
| 2.2 | done | 2 | 83 | 3,466 | 367 | 2,445 | 1,317 |
| 3.1 | tools | 2 | 102 | 3,833 | 178 | 2,236 | 1,379 |
| 3.2 | done | 2 | 26 | 4,011 | 159 | 1,464 | 1,060 |

**Readings**

- **Cache.** Each call's `cache_read` equals the previous call's `cache_read + cache_write`, across
  turns as well as within them.
  - So the transcript fed back is a byte-identical prefix. The API accepted the earlier turns'
    thinking and tool blocks: no 400.
  - Each call has 2 uncached input tokens.
  - A new conversation's first call writes about 2,950 tokens (system, tools, context, message):
    7,370 of its 8,314 µ$. A new chat's first turn is the expensive one.
  - `cache_control` is `ephemeral`, with the default 5-minute TTL. A pause longer than that writes
    the prefix again. Not measured.
- **Cost math**, checked by hand against `PRICES`:
  - 1.1 = 2×2 + 94×10 + 2,948×2.5 = 8,314.
  - 1.2 = ceil(4 + 1,040 + 589.6 + 457.5) = 2,092.
- **Latency.**
  - Text came only from a turn's last call; the model wrote no text before a tool call. "First text"
    is therefore close to the whole turn, and until then the stream carries only `status` events.
    This matters for step 5's waiting state.
  - Call 1.1 took 9,674 ms for 94 output tokens; every other call took 0.8–1.5 s. One sample, so
    cold start, first connection and provider latency were not told apart.
  - Measured by the client, turn 1 ran about 1.5 s longer than the server's `ms=12143`, and turns 2–3
    about 70 ms longer. The difference is the worker's first boot, before `runTurn`.
- **Languages.**
  - Each reply came in its message's language. Item titles were never translated: `milk` appears in
    the Polish and Russian replies.
  - The model matched "молоко" to `milk`.
  - Turns 2 and 3 went straight to `list_items` and `set_items_done`. The ids came from earlier
    results in the transcript.
- **Allowance.** At these sizes a turn costs 0.4–1.2 ¢, so 0.25 USD a day is about 20–60 turns.
- **Logs.** The 10 lines carry no message text.
- **Afterwards.**
  - The owner restarted the stack without the key. `printenv CHAT_ANTHROPIC_API_KEY` in the runtime
    container now exits non-zero (checked without printing it).
  - That restart also ended the `CHAT_PROVIDER=fake CHAT_DAILY_LIMIT_USD=0.02` stack noted above.
  - The throwaway account `chat-paid-mvryjp0l@` remains.
  - No KB entry was written or changed for the smoke.

## KB entries written or changed (through `kb-writer`)

- **New: `chat-runs-as-the-caller-conversation-on-the-device`** (decision).
  - The caller-run loop, kept in step with `listsApi` by `db.test.ts`.
  - The device-held conversation, and the `model`/`prompt` check.
  - The transcript-validity rule, and the `42501` end.
  - The `ilike` semantics, and `ai_usage` as service-only with UTC days.
  - It is `indexed: false`: INDEX.md is at its word cap.
- **`edge-functions-local-dev-loop`**:
  - the fourth function, and CORS on two;
  - the `CHAT_*` settings, with unset meaning absent;
  - `SUPABASE_URL` and the fake;
  - Jest and the type-check gap, with the ad-hoc command;
  - Kong streaming SSE;
  - the sandbox versus the local stack;
  - a new `verify:`.
- **`deletion-is-a-tombstone`**: the fourth purge, `purge_ai_usage` at 90 days.
- **`writes-retry-from-an-outbox`**: chat writes skip the outbox.
- **Re-verified, `last_verified` bumped**: `cloud-auth-mail-goes-through-resend`,
  `max-rows-is-a-silent-ceiling`, `supabase-local-stack`.
