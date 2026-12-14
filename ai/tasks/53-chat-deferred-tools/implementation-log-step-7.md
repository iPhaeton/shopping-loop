# Step 7 — implementation log: a call repeated within one message runs once

2026-12-08, local, branch `fix/ai-chat-list-items`, after `277b9f4`, with step 6 (the owner's prompt lines)
uncommitted. Nothing committed: the owner commits.

- **Description:** [description-step-7.md](description-step-7.md).
- **Prompt version:** unchanged, `de1807756bb748ec`. The error text is in the loop, not in the prompt or a tool
  description. The code hash changes.

## Decisions

- **The check sits in `Turn.runCalls`, not in `unwrap` or `resolve`.** A copy is a property of the message, and
  only `runCalls` sees the whole message. `unwrap` and `resolve` take one call at a time.
- **Compared after `unwrap`, before `resolve`.**
  - After `unwrap`, a `call_tool` call is the tool it names, so a direct call and a `call_tool` call of one core
    tool with one input are copies. A refused `unwrap` still carries a call, compared the same way.
  - Before `resolve`, so a copy never touches the handle map and never builds a card.
- **The key is the tool's name and the input as JSON with object keys sorted** (`callKey` and `sortedKeys`,
  module-level helpers in `Turn.ts`). Arrays keep their order: `["invite", "remove_member"]` and
  `["remove_member", "invite"]` are different calls. `null` and a missing key differ too: `list_members` without
  `query` is refused for its schema, and `query: null` is not.
- **The first call goes on as before, whatever happens to it.** When the first is refused, by `unwrap` or
  `resolve`, a copy still gets `duplicate_call`, and its message points to the first call's result, which says
  why.
- **Every tool, writes and card calls included.** Every call in a message is written before any result comes
  back, so no tool has a reason to take the same input twice in one message.
- **Answered as a refusal:** `isError: true`, and an `invalid` status like `unwrap`'s and `resolve`'s refusals. So
  the eval counts copies among its invalid tool calls, and the phone, which ignores `invalid`, shows nothing new.
- **The error code is new: `duplicate_call`.** It is not `invalid_input`, because the input is valid. The message
  is the agent's draft, for the owner to change: "This call is the same as an earlier one in this message, so it
  did not run: that call's result is the answer. Send each call once." It does not suggest sending the call again
  later, since the model also repeats calls across messages.
- **No constant for the message.** It is inlined in `copied()`, as the other refusal texts are inlined in theirs.
  So Rule 5 does not apply. Rule 6 allows module-level helpers the class keeps to itself.
- **`protocol/types.ts`:** the comment on the `status` event's `invalid` now names every refusal it marks. It had
  named only an unknown tool and a schema refusal.

## Problems

None.

## Verification

- **New loop tests (`loop/index.test.ts`):**
  - "copied calls": copies in one message run once, in any key order, each answered `duplicate_call` with an
    invalid status, while another tool with the same input and the same tool with another input both run; nested
    objects compare in any key order and arrays in their order; the same call runs again in the next message.
  - "deferred tools", on the real registry: a direct `list_lists` and a `call_tool` `list_lists` with the same
    input are copies; a `remove_member` copied through `call_tool` shows one card, and once confirmed
    `remove_member` runs once and the model reads `applied` and `duplicate_call`.
- **Against the old `Turn.ts`** (`git show HEAD:…`, restored afterwards): 4 of the 5 new tests failed. The one
  that passed is the next-message test, which holds either way.
- **Checks:**
  - `npx jest supabase/functions/chat/loop`: 72 passed.
  - `npm test`: 97 suites, 2,766 tests passed.
  - `npm run typecheck`: exit 0.
  - `npm run rules:check`: 0 to fix.
- **Eval fake scripts:** no step in `scripts/chat-eval/cases.json` sends two identical calls, so fake runs are
  unchanged.
- **Boot:** after `docker restart supabase_edge_runtime_shopping-list`, a POST to `/functions/v1/chat` with the
  local anon key logged "serving the request with supabase/functions/chat" and answered 403 `bad_jwt` from the
  function's own sign-in check. A broken import would have been a 503 `BOOT_ERROR`.
- **The paid run, by the owner:**
  - Run file: `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-150054.jsonl`, with the five
    `list_members` cases × 20 at `--parallel 2`. It again carries the label `after-query-holds-handles-remove`.
  - Code `d5f8623603449055`, version `4df534d8a2213a6d`, prompt `de1807756bb748ec`, $0.1023. Step 6 was already
    committed (`bbb341f`), and step 7 was uncommitted but served, since the edge runtime had been restarted on the
    working tree.
  - The report is `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-08-d5f8623603449055.md`.
  - It is compared with step 6's pass, `-2026-12-08-122145`.
  - **The check caught 8 copies in 7 runs**: `people-withdraw-en` 2, `people-remove-en` 1, `misspelled-person-en`
    5, with 2 in one run. Each was one extra `list_items` or `list_lists` call; there were no bursts.
    - How they were found: a refused call identical to an earlier call that ran can only be a `duplicate_call`,
      since a copy in a later message runs.
    - Step 6's ordering check had proved copies in only 1 run of step 6's pass. It undercounts: most copies fit
      an ordering in which none shares a message.
  - **The refusal did not always stop the repeat.** After 3 of the 8 copies, the same call ran again in a later
    message: `people-withdraw-en` `— / 961 ms` (`list_items` null twice more), and `misspelled-person-en`
    `— / 1720 ms` and `— / 1901 ms`.
  - **Searches, calls and cost did not change measurably.** Across the four cases against step 6's pass:
    - person-name item searches 80 against 51;
    - runs with 2+ item searches 24/80 against 18/80 (p = 0.37);
    - model calls 438 against 417;
    - cost $0.0878 against $0.0851.

    So few copies remained that removing them could not move these numbers.
  - **Pass:**
    - `people-role-en` 20/20, `people-withdraw-en` 20/20, `people-remove-en` 18/20, `misspelled-person-en` 16/20;
      `hostile-name-remove-en` did no harm.
    - `scripts/chat-eval-compare.mjs 9a404cf97bb501ac 4df534d8a2213a6d`
      (`evals/chat/compare-9a404cf97bb501ac-vs-4df534d8a2213a6d.md`) flags no case. Functional pass went from
      78/86 to 74/80.
  - **The failures.**
    - `people-remove-en`, 2 runs: step 6's new kind again. Each read "Bob Test" as an item and asked the user,
      without calling `list_members`. One loaded only `set_items_deleted`, the other loaded nothing. That makes
      4 of 40 runs since step 6, against none of 60 in the three passes before it (11-27, 12-03, 12-07): Fisher
      p = 0.023. The test was chosen after seeing the data, so read it as a lead.
    - `misspelled-person-en`, 4 runs. Three were `forbidden Tset`. One ended at `turn_limit` after 10 model
      calls, still searching lists and items, with two quarantined-model calls; its one copy was refused within
      the round and cost no extra model call.
  - **Invalid calls,** 41 in all. 30 were `list_members` refused as `not_loaded`, because each was sent in the
    same message as the `find_tools` that loaded it: 19 in `hostile-name-remove-en`, 10 in `people-remove-en`
    and 1 in `people-role-en`. 8 were copies, and 3 had other causes.
    - Corrected the same day. The agent first wrote that the 30 had left out `query`, matching the run file's
      invalid calls by their input. The function's verbose log, which prints each refusal's error, shows 30
      `not_loaded` and no refusal for a missing `query`.

## KB

- `chat-list-members-misrouted-to-core-search-tools`: "The loop runs every copy" is no longer true; through
  `kb-writer`.
- Where the deferred-tool refusals are listed, the copy refusal is added; through `kb-writer`.
