# Step 5 — the verbose log shows the main model's thinking

The owner's call of 2026-12-07, in conversation: "First, change the request to see the reasoning". This is for
diagnosing issue 3 (step 4): why Haiku calls `list_items` again and again with the same input after loading
`list_members`.

## Why

- **The run store keeps no transcript or thinking.** `CHAT_VERBOSE` prints each model call to the edge runtime's
  log (task 39), but only the streamed text and tool calls.
- **Haiku 5.5 sends thinking back empty by default.** Every `thinking` block comes back with an empty `thinking`
  field and a `signature`, unless the request sets `thinking: {type: "adaptive", display: "summarized"}`.
  - The bundled Claude API reference says so: "Thinking text is omitted by default … To receive summaries, set …".
  - `display` changes only what comes back. The model thinks, and is billed, the same.
  - The raw reasoning is never sent; the summary is all there is.

## The change

- **The request.** `buildParams` (`adapters/anthropicMessages/index.ts`) takes `showThinking`. When it is true, the
  request carries `thinking: SUMMARIZED_THINKING` (`anthropicMessages/constants.ts`), placed before `output_config`.
  Without it the request's bytes are unchanged: the existing test still asserts there is no `thinking` field.
- **Who sets it.** `anthropicAdapter`'s `call` sets `showThinking` to `verboseOn(settings)`: `CHAT_VERBOSE` on the
  local stack only, the verbose log's own guard. So staging, production and runs with the log off are untouched.
  The quarantined model's `ask` is unchanged.
- **Carrying it back.** `CallAnswer` (`adapters/types.ts`) gains an optional `thinking: string[]`.
  `thinkingOf(content)` collects the non-empty thinking blocks' text in order. The Anthropic adapter sets it only
  when `showThinking` is true.
- **Printing it.** `verboseAdapter` prints it as a `◂ thinking` section between what the call added and the
  streamed text, blocks a blank line apart, cut at `MAX_VALUE_CHARS` like any value.

The thinking blocks keep their summaries in the transcript sent back to the device. So with the log on, a
conversation is larger in bytes. Its tokens should be unchanged, since `display` does not change billing.
`CHAT_VERBOSE` is not among the settings the eval's version key hashes, so runs with the log on pool with runs
without it on the same code.
