# Step 1 — implementation log: a verbose log of both chat models

Done 2026-11-13 on `feat/ai-chat-dual`, after `e515bfc`. Not committed; the owner commits.

## Delivered

With `CHAT_VERBOSE=1` on the local stack, the `chat` function prints one block per model exchange to its log
(`docker logs -f supabase_edge_runtime_shopping-list`):

- main model: the `add` entries (user, context, tool results with tool name, short id, ✓ / ✗ error), the
  streamed text, each tool call (name, short id, arguments), then `stop=… in=… out=… cache_read=… cache_write=…
  $cost time`;
- quarantined model: `▸ question` (the rendered JSON lines it was shown) and `◂ answer` (parsed and laid out, or
  raw, or `(empty)`);
- results appended without a model call (`append`: cancelled waiting calls, a turn's unsent results), closed by
  `added without a model call`;
- a throwing call prints what it had and `failed: <ModelFailure code | aborted | error name>`, then rethrows the
  same error.

Colours: header and gutter cyan (main) or magenta (quarantined), input headings dim, output headings bold, ✓
green, errors and a stop other than `done`/`tools` red.

## Files

- new `supabase/functions/chat/adapters/verbose/`: `index.ts` (`verboseAdapter`, `verboseOn`, private
  formatters), `constants.ts` (`MAX_VALUE_CHARS` 8,000, `LINE_WIDTH` 100, `MAX_ID_CHARS` 12, `SHORT_ID_CHARS` 6,
  `ANSI`, `ROLE_LABELS`, `ROLE_COLOURS`), `types.ts` (`ModelRole`, `Print`), `index.test.ts` (9 tests).
- `protocol/types.ts`: `Settings.verbose`. `protocol/index.ts`: `flag()` and `CHAT_VERBOSE` in `readSettings`.
  `protocol/index.test.ts`: `verbose: false` in the defaults, `CHAT_VERBOSE=yes` refused, six on/off values.
- `chat/index.ts`: both adapters wrapped for `runTurn` only when `verboseOn(settings)`; `checkConversation`
  keeps the bare adapter (the wrapper delegates `id` and `validateTranscript` anyway).
- `supabase/config.toml` (`CHAT_VERBOSE = "env(CHAT_VERBOSE)"` with a comment), `.env.example` (one entry),
  `scripts/run-db/run_db.sh` (header example; its echo shows `verbose=`).
- Comments: the never-log paragraphs of `loop/index.ts`'s header and `tools/quarantined/index.ts`'s doc name the
  exception. No other wording in `loop/index.ts` changed, so task 38's rewrite carries one more sentence.

## Decisions taken where the description left room

- **A factory returning an object literal, not a class**: the fake adapter's shape. Object-literal methods and
  the `onText` lambda are Rule 1 A3, so no Rule 6 file and no allow-list entry.
- **JSON layout by width, not depth** (the plan said `EXPAND_DEPTH` 2): a value stays on one line while
  `indent + length <= LINE_WIDTH`, else opens one level. Depth-based expansion stood `"titles": ["milk"]` on
  three lines; width-based keeps short values flat and puts a long list one row per line.
- **Short ids**: first built as the last 6 characters; the live run showed the fake's `fake_7_0` as `#ke_7_0`.
  Now an id of at most 12 characters is shown whole, a longer one (Anthropic's `toolu_…`) by its last 6.
- **Tool names on results** come from a per-adapter `Map` of the calls it returned. One adapter serves one
  request, so a result answering a call from before a card's pause shows its id alone.
- **The system prompt and tool specs are not printed**: fixed and long. Thinking blocks are not printed: they
  come back empty under the default display (`adapters/anthropic.ts`), and reading them would be per provider.
- **`CHAT_VERBOSE=yes` refuses the chat** (`chat_not_configured`), as `readSettings` does any unusable value.

## Problems hit

- A first `perl -0pi` edit of `protocol/index.test.ts` failed on shell quoting halfway (the first substitution had
  landed); finished with the Edit tool.
- The hand-run `tsc` refused `schema: { type: 'object' }` in the new test (not a full `JsonSchema`); the test
  passes the real `ANSWER_SCHEMA` instead.

## Verification

1. `npx jest supabase/functions/chat/adapters supabase/functions/chat/protocol`: 5 suites, 190 tests pass. `npm
   test`: 84 suites, 2,128 tests pass; a "worker process has failed to exit gracefully" warning comes from
   another suite (the touched suites alone print none).
2. `npm run rules:check`: `0 to fix, 147 baseline entries left, 169 listed in all`, unchanged, no new entry.
3. Hand-run `tsc` over `supabase/functions/chat` (edge-functions-local-dev-loop's command): exit 0. Import-cycle
   `git grep` over `constants.ts`/`types.ts`: no match. `chat/index.ts` is outside that `tsc`; it booted and served
   every self-test request below, so its imports link.
4. Live, free, on the fake. The stack was found on `CHAT_PROVIDER=fake` with nothing else set.
   - `CHAT_VERBOSE=1 sh scripts/run-db/run_db.sh fake`, then `node scripts/chat-eval.mjs --out <scratchpad>`:
     `SELF-TEST OK`. The log since the start held 740 main and 19 quarantined blocks, each with its closing line,
     ANSI codes intact; the runtime prefixes `[Info] ` to a block's first line only. Blocks read as designed
     (tool calls, results with names, the quarantined model's JSON lines and answer). 5 "CPU time soft limit
     reached", no hard kill, no `WORKER_LIMIT`.
   - `sh scripts/run-db/run_db.sh fake` (verbose off), the same self-test: `SELF-TEST OK`, 0 blocks, 3 soft
     limits. Verbose costs a little CPU locally; nothing failed. The stack was left as found.
   - The short-id change came after the verbose run; it is covered by the unit test, not seen live.
5. `npm run kb:audit`: see KB below.
6. No paid model run, no deployment.

`site/free`: no change. Nothing reaches a cloud project, and no user-visible behaviour changed.

## KB

One `kb-writer` hand-off:

- new [chat-verbose-log-is-local-only](../../kb/entries/chat-verbose-log-is-local-only.md) (decision,
  `indexed: false`, INDEX.md at its word cap): the never-log exception and why it is local only, the rejected
  alternatives, the flag's values, how to run and read it, the scraper-safe headers and their caveat (a model's own
  text inside a block can still match chat-smoke's unanchored regex), the CPU measurement.
- [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md): "eleven more, all `CHAT_*`"
  (stale: 13 now) became an uncounted "more", pointing at `config.toml`, and links the new entry.

`npm run kb:audit`: 105 entries, 0 errors, 33 warnings, all "ground moved" on entries this step did not touch.
