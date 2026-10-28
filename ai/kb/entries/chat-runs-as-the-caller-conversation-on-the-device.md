---
id: chat-runs-as-the-caller-conversation-on-the-device
title: The AI chat runs server-side as the caller, the server stores no conversation, and a changed model or prompt refuses every open one — the service role touches only `ai_usage`
type: decision
status: current
tags: [chat, edge-functions, supabase, rls, ai_usage, ilike]
sources: [ai/tasks/36-ai-chat/description-step-1.md, supabase/functions/chat/index.ts, supabase/functions/chat/protocol.ts, supabase/functions/chat/prompt.ts, supabase/functions/chat/tools/db.test.ts, supabase/migrations/20261027000000_ai_usage.sql, ai/tasks/36-ai-chat/implementation-log-step-1.md]
last_verified: 2026-10-27
verify: test -f supabase/functions/chat/tools/db.test.ts && grep -q 'conversation_outdated' supabase/functions/chat/protocol.ts && grep -q 'promptVersion' supabase/functions/chat/prompt.ts && grep -q '^alter table public.ai_usage enable row level security;' supabase/migrations/20261027000000_ai_usage.sql && grep -q '^revoke all on public.ai_usage from anon, authenticated;' supabase/migrations/20261027000000_ai_usage.sql && test "$(grep -c '^grant execute on function public\.[a-z_]*(.*) to service_role;' supabase/migrations/20261027000000_ai_usage.sql)" = 2 && ! grep -q 'postgres_changes' supabase/functions/chat/index.ts
related: [edge-functions-local-dev-loop, writes-retry-from-an-outbox, deletion-is-a-tombstone, session-still-valid-guards-writes, supabase-default-grants-defeat-revokes, list-data-scoped-by-rls]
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
mirrored in `chat/tools/db.ts`, or that suite fails.** Chat writes skip the outbox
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
