# Step 3 — implementation log: a repeated load is refused, and `find_tools` says a load lasts

2026-12-07, local stack, branch `feat/ai-chat-voice`, after `f973260`. Nothing committed: the owner commits.

- **Description:** [description-step-3.md](description-step-3.md), which holds the baseline and both texts.
- **Prompt:** `ae1454c080909757` became `4a0806b9e55fc0a5`, computed by
  `await promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT)` under `node --experimental-transform-types`
  from a scratch script.
- **`tools`:** `toolSpecs()` JSON grew from 11,335 to 11,418 characters.

## How it came about

- **Diagnosis, from the stored runs.**
  - The owner reported unnecessary `find_tools` calls in four cases (`ai/suggestions/eval-updates.md`, issue 1) and
    asked for a fix to be suggested.
  - The run store's top-level `calls` (`modelCalls`, `scripts/chat-eval/transcript.mjs`) keeps each call's input,
    `find_tools`' `names` included.
  - Replaying the loaded set over them gave every repeat. In the 2026-12-03 20-run pass, 163 `find_tools` calls asked
    for a tool already loaded, all single-name.
- **The agent proposed both parts with their texts.**
  - The owner first asked for the `before-find-tool-fix` runs to be checked. They had launched that baseline that
    morning; the numbers are in the description.
  - The owner then approved both parts as drafted, and the plan was approved in plan mode.
- **Two findings shaped the refusal message.**
  - The success answer `already_loaded` did not stop repeats: 30 runs repeated a tool after getting it.
  - The existing core-tool refusal did not teach the general rule: one run asked for `list_items` four times, then
    kept repeating other loads. So the message states the rule, not only the name.
- **The message names every requested tool.** The first build named only the first name, while the check requires
  all of them loaded. The owner caught it at review. It now names each name given, once, joined with `, `, in a
  plural sentence for several. The one-name message, the only shape the runs showed, is unchanged.

## Decisions

- **Refuse only when every name is loaded.** All 337 repeats seen (163 + 174) were single already-loaded names, so a
  mix gets nothing from a refusal but a retry. A mix still runs and answers `already_loaded` for the loaded names.
- **Same check spot and code as the sent-tool refusal.** The check sits in `unwrap`, inside the `FIND_TOOL` branch,
  after the sent-tool check and before the schema check. It answers `invalid_input`, as that refusal does.
  - A distinct code would only help counting, and the run store keeps no codes anyway (see `chat-eval-run-store`).
  - Like every refusal, it is `invalid`, so the eval's invalid-call rate counts it.
- **`loaded` is the message's snapshot** (`loadedBefore` in `Turn.runCalls`).
  - Two loads of a new tool in one message both pass: `load()` answers the second `already_loaded`, as before.
  - A load of a tool loaded in an earlier message is refused, whatever else that message holds.
- **The new sentence carries no banned caution words.** It holds none of the words the caution-wording test in
  `tools/index.test.ts` bans (`only when`, `be careful`, `confirm`, `make sure`, `never because`), so no exemption
  was needed.

## Changes

- `supabase/functions/chat/tools/deferred/constants.ts`: `FIND_INTRO`'s sentence, and its JSDoc's reason.
- `supabase/functions/chat/tools/index.ts`: `unwrap`'s new refusal, a code comment with the baseline, and the JSDoc
  sentence and table. The table gains the all-loaded row and the mixed row.
- `supabase/functions/chat/tools/index.test.ts`, two tests:
  - the refusal for `['invite']` and `['invite', 'invite']` (the one-name message) and for
    `['rename_list', 'invite', 'rename_list']` (both named once, plural);
  - passing a mix, an unknown name and an empty list.
- `supabase/functions/chat/loop/index.test.ts`, one test:
  - a second request's `find_tools(['set_theme'])` beside a `call_tool` of it;
  - the refusal comes back as an error result (`isError: true`), status `{ tool: 'find_tools', invalid: true }`;
  - `set_theme` still runs, and `loaded` stays `['set_theme']`.
  - The existing "answers a second load already_loaded" test (a mix) passes unchanged.

## Verification

- **Tests and checks:**
  - `npx jest supabase/functions/chat`: 703 tests in 24 suites pass.
  - `npm run typecheck`: clean.
  - `npm run rules:check`: 0 to fix, 147 baseline entries.
- **`npm test`, first run:** 9 failures in 6 app screen suites: `ChatScreen`, `NotificationsScreen`,
  `SharingScreen`, `AccountScreen`, `ListsScreen`, `ListDetailScreen`.
  - The suites took 24–45 s against 5–15 s normally, and their messages were not captured.
  - Run on their own, all 409 of their tests passed.
  - A second full run passed: 2,741 tests in 97 suites, 20 s.
  - None of them imports the chat function.
- **Fake scripts:** checked statically, not run.
  - The stack held the owner's Anthropic key from the morning's paid run.
  - A fake run needs `CHAT_PROVIDER=fake npx supabase stop && start`, which drops the key.
  - Instead, every fake script was walked with its loaded set: `cases.json` (143 scripts, 121 `find_tools`),
    `archive/gender.json` (22, 24) and `archive/other-languages.json` (44, 38).
  - None loads only loaded tools, so none can meet the new refusal.
- **Runtime:**
  - `docker restart supabase_edge_runtime_shopping-list` kept `CHAT_PROVIDER=anthropic` and the key.
  - The first probes got the gateway's "invalid response" while booting, then the runtime's own
    `UNAUTHORIZED_NO_AUTH_HEADER`/`UNAUTHORIZED_INVALID_JWT_FORMAT`.
  - With the local anon key as bearer, the function's own `bad_jwt` ("missing sub claim"), so it booted.
  - Probing the function itself takes a validly signed token; the anon key is one.
- **Estimate:** `--estimate` for the five cases at `--repeat 20 --parallel 4 --label find-tool-fix` gave ~$0.0746.
  The baseline's estimate is unknown; it spent $0.097.

## The paid run

- **The launch:** the owner launched it from their own terminal, on the stack as left (key loaded, the plural-message
  fix served):

  ```
  node scripts/chat-eval.mjs --case dictated-name-and-mark-en --case people-invite-en --case people-invite-cancel-en \
    --case people-add-and-invite-en --case people-ambiguous-en --repeat 20 --parallel 4 --label find-tool-fix --paid
  ```

- **Its files:**
  - store `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-105930.jsonl`;
  - code `d2a9730a4d0bbaa8`, version key `552fdc4ab2fe5d93`, prompt `4a0806b9e55fc0a5` on all 100 runs;
  - spent $0.0944, against the ~$0.0746 estimate;
  - report `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-07-d2a9730a4d0bbaa8.md`;
  - comparison `evals/chat/compare-8ddbe55f269f4d7a-vs-552fdc4ab2fe5d93.md`.
- **How it was counted.** The repeats come from a scratch script over the stored `calls`. It replays the loaded set,
  adds only names from `find_tools` calls not refused, and aligns calls with `statuses`; all 200 runs aligned.
  - It counts 171 repeats on the baseline, not the description's 174: the 3 were loads of a core tool, which `unwrap`
    already refused.

Before (`-091729`) and after (`-105930`), 20 runs a case:

| | before | after |
|---|---|---|
| Passed | 92/100 | 82/100 |
| Runs with a repeated load | 81 | 82 |
| Repeated loads | 171 | 120 (117 refused) |
| `find_tools` calls a run | 2.92 | 2.51 |
| Tool calls a run | 6.57 | 6.16 |
| Model calls a run | 4.77 | 4.70 |
| Cost a run | $0.000965 | $0.000944 |
| Invalid calls | 6 | 124 |
| `turn_limit` | 0 | 0 |

- **`dictated-name-and-mark-en` took all of the drop:**
  - repeats 81 → 29;
  - `find_tools` a run 5.8 → 3.3;
  - tool calls 10.8 → 8.4;
  - model calls 5.70 → 5.20;
  - cost $0.001349 → $0.001218.
- **The four people cases did not change:**
  - Repeats: 21 → 27, 23 → 20, 21 → 20 and 25 → 24; runs with one 61 → 64. Model calls a run are within ±0.15.
  - Their typical run now: `find_tools(find_people, invite)` with `list_lists`, then `find_tools(find_people)`,
    refused, then `find_people` and `invite`. Before the fix, the same repeat was answered `already_loaded`.
  - So the refusal took the same round trip.
- **What each part did:**
  - The `FIND_INTRO` rewording did not prevent the first repeat (81 → 82 runs).
  - The refusal ended the chains: no run repeated as in the baseline's 5-in-a-row.
  - 36 repeats came after a refusal in the same run. The store flattens a turn's calls, so whether they went out in
    the refused message is unknown.
- **The failures are unrelated to the refusals:**
  - All 18 are the two kinds the baseline had: 13 `offer_choice` cards between Celina Test and Celina Tester, and 5
    "eggs, eggs" repeated names.
  - Every choice card follows a first `find_people` query of "Celina", not "Celina Test" (issue 4 in
    `ai/suggestions/eval-updates.md`). That query: 8/60 people-case runs on the baseline, 14/60 after, 13/60 on
    2026-12-03 (unfixed code).
- **`chat-eval-compare.mjs`:** 0 of 5 cases flagged. A pools the unfixed version's three files (178/205, 87%), B
  82/100.

## KB

Written through `kb-writer` on 2026-12-07. No new entries; both stay `indexed: false`, so `INDEX.md` is unchanged.

- **`chat-tools-are-deferred-behind-find-tools-and-call-tool`:**
  - the new `unwrap` refusal: when it fires, its code, its order, its message, the mixed case and the tests;
  - the baseline behind it;
  - `FIND_INTRO`'s new sentence;
  - `tools` 11,335 → 11,418 characters, prompt `ae1454c080909757` → `4a0806b9e55fc0a5`;
  - that the core-tool refusal did not stop every loop.
- **`chat-deferred-tools-measured`:**
  - step 2's "each … ended its loop at the refusal" is now qualified;
  - the 2026-12-07 baseline: 92/100, 174 repeats, $0.097, failures unrelated, how to count repeats;
  - the after-fix run, as pending.
- **After the paid run, by the agent directly (small fixes):**
  - `chat-deferred-tools-measured`'s pending line became the after-fix results.
  - `chat-tools-are-deferred-behind-find-tools-and-call-tool` gained the plural message, which the owner caught at
    review.
- **Checks:**
  - The writer checked the texts against the code, not the numbers against the run file; the numbers are this log's.
  - Both entries' `verify:` pass.
  - `kb:check` gives 0 errors and 2 warnings, both pre-existing line-budget warnings on `coding-rules` and
    `edge-functions-local-dev-loop`.
