---
id: chat-runs-as-the-caller-conversation-on-the-device
title: The AI chat runs server-side as the caller, the server stores no conversation, and a changed model or prompt refuses every open one — the service role touches only `ai_usage`
type: decision
status: current
tags: [chat, edge-functions, supabase, rls, ai_usage, ilike]
sources: [supabase/functions/chat/adapters/anthropicMessages.ts, supabase/functions/chat/adapters/anthropic.ts, https://platform.claude.com/docs/en/build-with-claude/structured-outputs.md, supabase/functions/chat/tools/device.ts, supabase/functions/chat/tools/index.ts, supabase/functions/chat/tools/people.ts, supabase/functions/chat/tools/notifications.ts, ai/tasks/36-ai-chat/description-step-3.md, ai/tasks/36-ai-chat/description-step-1.md, supabase/functions/chat/index.ts, supabase/functions/chat/protocol.ts, supabase/functions/chat/prompt.ts, supabase/functions/chat/tools/db.test.ts, supabase/migrations/20261027000000_ai_usage.sql, ai/tasks/36-ai-chat/implementation-log-step-1.md]
last_verified: 2026-10-30
verify: test -f supabase/functions/chat/tools/db.test.ts && grep -q 'conversation_outdated' supabase/functions/chat/protocol.ts && grep -q 'promptVersion' supabase/functions/chat/prompt.ts && grep -q '^alter table public.ai_usage enable row level security;' supabase/migrations/20261027000000_ai_usage.sql && grep -q '^revoke all on public.ai_usage from anon, authenticated;' supabase/migrations/20261027000000_ai_usage.sql && test "$(grep -c '^grant execute on function public\.[a-z_]*(.*) to service_role;' supabase/migrations/20261027000000_ai_usage.sql)" = 2 && ! grep -q 'postgres_changes' supabase/functions/chat/index.ts && grep -q 'strict: tool.strict' supabase/functions/chat/adapters/anthropicMessages.ts && grep -q 'makes exactly the database writes strict' supabase/functions/chat/tools/index.test.ts
related: [chat-phone-side-streams-and-keeps-the-conversation-in-memory, chat-eval-is-the-owners-paid-run, edge-functions-local-dev-loop, writes-retry-from-an-outbox, deletion-is-a-tombstone, session-still-valid-guards-writes, supabase-default-grants-defeat-revokes, list-data-scoped-by-rls]
indexed: false
---

Task 36's `chat` Edge Function ([supabase/functions/chat/](../../../supabase/functions/chat/)) runs
the model loop on the server. Local only until step 10; production gets no chat (D8). Until step 7 the
model reads tool results whole with no injection protection (D5); until step 6 every action runs at
once (D6).

**It runs as the caller.** Every tool makes the same call its twin in
[src/lib/listsApi.ts](../../../src/lib/listsApi.ts) makes, through the caller's own client
(`callerOf`), so RLS, roles, the list limits and `session_still_valid()` apply unchanged
([session-still-valid-guards-writes](session-still-valid-guards-writes.md)). The service role touches
only `ai_usage`, through `record_ai_usage`/`ai_usage_today`. `chat/tools/db.test.ts` records both
sides through one postgrest stub and compares: **a change to a listsApi read or write must be
mirrored in `chat/tools/db.ts`, or that suite fails.** The rule covers `membersApi.ts`,
`notificationsApi.ts` and `profileApi.ts` too. Chat writes skip the outbox
([writes-retry-from-an-outbox](writes-retry-from-an-outbox.md)).

**The server stores no conversation.** The app sends it back each request:
`Conversation { v, model, prompt, transcript, lastInputTokens }`. `prompt` is `promptVersion()`, the
first 16 hex of SHA-256 over JSON of the system prompt and the tool specs. A conversation whose
`model` (`provider:model`) or `prompt` differs gets 409 `conversation_outdated`, so **a deploy that
changes the prompt, any tool's description, schema or order, or the model ends every open
conversation instead of editing its history.** Why: the prompt cache is a prefix match, and Sonnet
5.5's preserved thinking rejects replayed thinking blocks whose history changed. `conversation_full`
(413) is `lastInputTokens > CHAT_MAX_CONTEXT_TOKENS`, carried in the conversation, so no server state.

**The transcript is always left in a shape the API accepts.** A mid-conversation `role: system`
message (the per-turn context, right after the user message) must be followed by an assistant turn or
be last, and every `tool_use` needs its `tool_result`. So a refused (`stop_reason` refusal; partial
output discarded) or failed *first* call returns the conversation exactly as it came in; a later one
ends at the last good call plus the results of tool calls that ran but were never sent
(`ModelAdapter.append`); a `max_tokens` stop holding `tool_use` gets an `is_error` "not run" results
message.

**A revoked session mid-turn** (a tool's write raises 42501 "this device has been signed out") ends
the stream with `error 42501` and no `done`. Verified over HTTP by `/auth/v1/logout?scope=others`
from a second session during a fake turn's `waitMs`.

**Tool searches are `.ilike(column, likePattern(text))` in the query**, never a filter over a fetched
page (`max_rows`: [max-rows-is-a-silent-ceiling](max-rows-is-a-silent-ceiling.md)). `likePattern`
backslash-escapes `\`, `%`, `_` and wraps in `%…%` (measured on local PostgREST: `50%` matched only
`… 50%_off`, not `… 5000`). `,` `(` `)` `"` in a plain (non-`or`) value need no quoting. A `*`
cannot be escaped — PostgREST turns it into `%`, so `x*y` also matched `xzzy`. It folds case, not accents.

**`ai_usage` is service-only, like `apple_tokens`**: RLS on, no policy, `revoke all … from anon,
authenticated`; its three functions are `security definer`, executable by `service_role` and
`postgres` only (`proacl` `{postgres=X/postgres,service_role=X/postgres}`; the purge's `service_role`
grant is Supabase's default privilege). Over REST anon gets 401 `42501`, authenticated 403 `42501`.
"Today" is the database's `current_date`; the DB time zone is UTC locally and on staging (owner),
so the allowance resets at midnight UTC. Rows go after 90 days
([deletion-is-a-tombstone](deletion-is-a-tombstone.md)), a period step 8 promises on the privacy pages.

**Device actions are instructions, never run by `chat`.** `set_theme`, `set_sort`, `open_screen`,
`open_site_page`, `sign_out`, `sign_out_everywhere` and `delete_account`
([tools/device.ts](../../../supabase/functions/chat/tools/device.ts)) validate input, answer the
model `{ status: 'sent_to_device' }`, and `runTool` hands the call back so the loop emits an SSE
`action { id, name, args }` at once, args as the model gave them; the app applies them (step 5).
Verified over HTTP: after all three session actions the account and its `auth.sessions` rows were
untouched. The three session actions end the turn: the message's other calls run first, then the
session action, then `done` with no further model call (turn log `session_action`), the pending
results in `done.conversation`. A second session action in one message is answered `not_run` (step 3's
choice, beyond the spec). `delete_account` stays on the app so `SessionContext.deleteAccount()` — the
Apple revoke and the forced sign-out ([apple-refresh-token-revoked-before-account-deletion](apple-refresh-token-revoked-before-account-deletion.md),
[account-deletion-forces-signed-out-and-clears-twice](account-deletion-forces-signed-out-and-clears-twice.md))
— remains the one path.

**Reading is not the person seeing.** `list_notifications` calls `my_notifications` only, never
`mark_notifications_read`: the bell stays until the Notifications screen is opened. Answering an
invitation through the chat does mark its own notification read, but that is the database
(`accept_invitation`/`decline_invitation` set `read_at`), as for the screen.

**Until step 6 every action runs at once, on purpose** — the six the UI confirms first included
(remove a member, leave, withdraw an invitation, block, sign out everywhere, delete the account).
The prompt and tool descriptions carry no caution wording, so step 4 can measure injection against
an unguarded baseline; step 6 adds confirmation cards and wording, step 7 the trusted/untrusted
split. Do not add it early: `tools/index.test.ts` and `prompt.test.ts` assert its absence.

**The model override is local only.** `x-chat-model` (`provider:model`, a `PRICES` row) and
`x-chat-effort` (`low|medium|high`) are honoured only when `SUPABASE_URL` is the local one
(`overrideFor`, `adapters/types.ts`); a bad value is `chat_not_configured`. On cloud they are
ignored, proven by `adapters/types.test.ts` alone. Text the model writes before a tool call reaches
the app as part of the reply (`onText`); step 5's chat screen decides how it shows (decision 24).

**Other details.** 29 tools, names asserted in order. `find_people` is capped at 5 searches a turn
(a query under 3 characters after trim is `invalid_input`, uncounted). A member's `name` is
`name ?? email`, never the email otherwise. `list_members` reads `pending_invitations_of` only when
the caller is owner; a list the caller is not on is `not_found`. `withdraw_invitation` takes
`listId` but sends only `p_invitation_id`. A chat write nudges the same realtime topics as the app's
direct RPC (measured with `set_member_role`).

**Only the 15 database writes are `strict: true`; the reads and device actions are not.** Anthropic
caps strict tools per request, across all strict schemas: at most 20 strict tools, 16 parameters
using `anyOf`/type arrays (how `orNull`/`nullable` in `chat/tools/schema.ts` declare nullable
inputs), and 24 optional parameters; past any, the API answers 400 "Schema is too complex for
compilation" (also unnumbered grammar-size limits, a 180 s compile timeout). These numbers are on the
live structured-outputs page ("Schema complexity limits", fetched 2026-10-28), not in the bundled
Claude API reference, so step 1's "`strict: true` on each" looked safe. At 29 strict tools the first
paid smoke (`chat-smoke.mjs people`) failed all 4 turns as `error invalid_request`, `calls=0`, $0 —
cause inferred (the 20-tool cap was the only limit exceeded), not read from the error. `ToolSpec.strict`
is required on every spec and `buildParams` sends it; `runTool` validates every input anyway, so a
non-strict tool cannot run on malformed input. No strict tool has an `anyOf` parameter, leaving 5
strict slots for steps 6–7: **a new tool must fit the limits.** `tools/index.test.ts` pins the strict
set; `anthropicMessages.test.ts` asserts the three limits. `strict` is hashed into `promptVersion()`.
`failureOf` (`adapters/anthropic.ts`) logs a 400/422 as status, error type, the API's message (first
300 chars) and request id — they describe the request's shape, not the user's words; other errors
log only status and class.
