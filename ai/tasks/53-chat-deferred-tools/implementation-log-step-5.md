# Step 5 — implementation log: the verbose log shows the main model's thinking

2026-12-07, local, branch `feat/ai-chat-voice`, after `b179afb`, with step 4 uncommitted. Nothing committed: the
owner commits.

- **Description:** [description-step-5.md](description-step-5.md).
- **Prompt version:** unchanged. `promptVersion()` hashes the system prompt, the tools and the quarantined prompt,
  not the request's other fields. The code hash changes.

## Decisions

- **Tied to the verbose log, not always on.** The reasoning is for diagnosis, and `verboseOn` is already the
  local-only diagnostic switch. Every other request stays byte for byte as before, and summaries never reach the
  device's stored transcript outside the local stack.
- **The main model only.** The question is why the main model repeats a call. `buildAskParams` is unchanged.
- **The thinking travels as an optional field of `CallAnswer`, filled by the adapter.** The alternative was
  reading the transcript's last entry inside `verboseAdapter`, which would tie the provider-neutral wrapper to
  Anthropic's block format.

## Problems

- **Nothing type-checks `adapters/anthropic.ts`.** `tsc` excludes `supabase/functions`, and `deno` is not
  installed. The check was a boot instead:
  - `docker restart supabase_edge_runtime_shopping-list` kept `CHAT_VERBOSE=true` in the container's environment.
  - A POST to `/functions/v1/chat` with the local anon key logged "serving the request with
    supabase/functions/chat" and answered 403 `bad_jwt` from the function's own sign-in check.
  - The edge runtime links the whole import graph on the first request, so a broken import would have been a 503
    `BOOT_ERROR`.
  - A request with no key got Kong's 401 first, without reaching the function.

## Verification

- **Tests:**
  - `anthropicMessages/index.test.ts`: the request asks for summarized thinking only with `showThinking` and is
    otherwise byte-identical; `thinkingOf` keeps non-empty thinking text in order.
  - `verbose/index.test.ts`: the `◂ thinking` section comes before the text, with blocks a blank line apart, and
    there is none for an absent or empty list.
- **Checks:**
  - `npm test`: 97 suites, 2,761 tests passed.
  - `npm run typecheck`: clean.
  - `npm run rules:check`: 0 to fix.
- **The paid run, on the owner's go-ahead.**
  - Command: `node scripts/chat-eval.mjs --paid --case people-role-en --case people-remove-en --repeat 3 --label
    verbose-thinking-diagnostic`, run at `--parallel 1` so each run's blocks stay together, with `CHAT_VERBOSE=true`.
  - Results: 6/6 passed, $0.0095 (estimate $0.0082). The report is
    `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-13e7f188df0f813b.md`.
  - The log since 22:07:59 UTC holds 36 main-model blocks, 15 of them with a `◂ thinking` section. At effort
    `low` the model often does not think, and those blocks have none.

## What the thinking showed (issue 3)

Four of the six runs searched items before calling `list_members`: `people-role-en` once, `people-remove-en` three
times.

- **The model knows it needs the members.**
  - Run 4's first thought: "'remove' here probably means taking a person off a list, since Bob Test sounds like a
    member".
  - Every run loaded `list_members` with `find_tools` in its first message.
- **The first wrong message never thinks.** In all four runs, the message right after the load had no thinking and
  sent 2 to 6 `list_items` searches at once ("Bob Test", "Bob", "Test", repeated within the message).
- **When it does think, the thought names members and the call still goes to `list_items` or `list_lists`.** Five
  of the eleven messages with such calls had a thought. Each thought is shown below with the calls that followed it.

  | run | thought | calls |
  |---|---|---|
  | 2 | "I searched for items when I meant members, so I'll switch to list_members and query "Bob Test" instead." | `list_items` "Bob" |
  | 4 | "… I'll check the members next." | three item searches |
  | 5 | "… next I'll list the members matching the query "Bob Test."" | `list_items` and `list_lists`, both with a null query |
  | 6 | "Checking the member list for the item in question." | item searches |
  | 6 | "I'm checking whether this item is actually a member of the list." | an item search |

- **It gets out when a thought names the route.**
  - Run 5: "I'll look him up with list_members … I already loaded that tool through find_tools, so I'll call it
    through call_tool."
  - Run 2: "I just realized I called list_items when I meant list_members, so I need to switch to list_members and
    make that call correctly."
  - Each was followed by `call_tool` `list_members`.
- **Reading.** The intent is right and the action lands on a tool the model can call directly. "List the members"
  becomes `list_items` or `list_lists`, the two always-sent tools whose names start the same way. The empty results
  give no correction, so the next message repeats the call, until a thought spells out `call_tool`.
- **Thinking is not the user's reply.** Two thoughts call Bob "he"/"him". This is not graded.

## KB

- `chat-verbose-log-is-local-only`: the request change and the thinking section, through `kb-writer`.
- `chat-list-members-misrouted-to-core-search-tools`: what the thinking showed, through `kb-writer`.
