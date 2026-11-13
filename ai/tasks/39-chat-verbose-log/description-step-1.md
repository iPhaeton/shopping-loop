# Step 1 — a verbose log of both chat models, behind `CHAT_VERBOSE`

User request (2026-11-13), verbatim:

> I want to be able to see the outputs of both models in the console when the ai chat is working,
> including the tool calls. The logs should be formatted so that they are easy to read. There should
> be an environment variable that switches the verbose mode of the chat

## Decisions — settled with the owner, 2026-11-13

| # | decision |
|---|---|
| D1 | **Server log only.** The blocks go to the `chat` Edge Function's console, read with `docker logs -f supabase_edge_runtime_shopping-list`. The app, `src/lib/chatApi` and the event stream are unchanged. Rejected: debug events in the stream printed by the app. |
| D2 | **Local stack only.** `CHAT_VERBOSE` takes effect only when `SUPABASE_URL` is `LOCAL_SUPABASE_URL` (`adapters/constants.ts`), the fake adapter's guard; on cloud it is ignored even if set. The log holds list names, item titles, people's names and emails, which the never-log rule (`loop/index.ts` header, `tools/quarantined/index.ts`) keeps out of every other line, and cloud keeps function logs on Supabase's servers. This is the rule's one exception. |
| D3 | **Handles as written.** The main model's text and arguments show `⟦L1⟧` as the model wrote them, no swap for names. So the log is a wrapper around `ModelAdapter`, and `loop/index.ts` (task 38's `Turn` rewrite) is not touched. |

## Design

`adapters/verbose/index.ts`: `verboseAdapter(inner, role, print, now)` returns a `ModelAdapter` that delegates
every method and prints one block per exchange, one `print` call each:

- `call`: the `add` entries (user message, context, tool results), the text collected from `onText`
  (still passed on), each tool call (name, short id, arguments), and a closing line (`stop`, tokens, cost, ms).
  A throw prints the block so far with the error, then rethrows the same error.
- `ask`: the quarantined model's rendered rows and question, and its answer pretty-printed when it parses.
- `append`: results added without a model call.

`verboseOn(settings)` is D2's guard. `CHAT_VERBOSE` is read by `readSettings` into `Settings.verbose`:
unset, empty, `0`, `false` off; `1`, `true` on; anything else `null` (`chat_not_configured`).
`chat/index.ts` wraps both adapters for `runTurn` only.

Block headers never contain the patterns `scripts/chat-eval.mjs` and `scripts/chat-smoke.mjs` scrape from the
same log (`chat call N:`, `chat quarantined call`, `chat (call|turn|usage|tool)`, `chat <provider>:<model>: `).

## Files

- new `supabase/functions/chat/adapters/verbose/{index,constants,types}.ts`, `index.test.ts`
- `supabase/functions/chat/protocol/{index,types}.ts`, `protocol/index.test.ts`
- `supabase/functions/chat/index.ts`
- `supabase/config.toml`, `.env.example`, `scripts/run-db/run_db.sh`
- the never-log comments in `loop/index.ts` and `tools/quarantined/index.ts` gain the exception

## Verification

1. `npx jest supabase/functions/chat`, then `npm test`.
2. `npm run rules:check`: `0 to fix`, no new allow-list entry.
3. The hand-run `tsc` over `supabase/functions/chat` in
   [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md); the import-cycle `git grep`
   in [coding-rules](../../kb/entries/coding-rules.md).
4. Free, on the fake: `CHAT_VERBOSE=1 sh scripts/run-db/run_db.sh fake`, then
   `node scripts/chat-eval.mjs --out <scratchpad>` ends `SELF-TEST OK`; read the blocks in `docker logs`; restart
   without the variable and see none.
5. `npm run kb:audit` after the KB hand-off. No paid run, no deploy. `site/free`: no change (nothing on cloud).
