# Task 43, step 1: implementation log

Written 2026-11-19. Branch `feat/chat-issue-14`, on top of `53b4523`; not committed at the time of writing. Prompt
`c0bd80572187ef73` → `c93e2a962510db01` (`promptVersion(SYSTEM_PROMPT, toolSpecs(), QUARANTINED_PROMPT)`, the value
`chat/index.ts` computes).

## What changed

- `supabase/functions/chat/tools/quarantined/index.ts`, `askQuarantinedModel.spec.description`: after "`rows` holds the
  handles of the rows that answer the question, such as the rows that match.", the two sentences of the description,
  verbatim: "Ask one thing per call: `rows` gathers the rows for every part of a question, and nothing says which part a
  row answers. To check a condition, such as whether any list holds alcohol, ask only the condition and pass only the
  rows it is about: no rows back means the condition is not met." The JSDoc above the tool gained a bullet "One thing
  per call" with the failing question and issue 11's number.
- `docs/chat-known-issues.md`:
  - the intro now names issue 11 among the built fixes, "not measured yet";
  - issue 11's 2026-11-18 sentence gained the two-part question count (7 of 20, against 5 of 20 on 2026-11-17,
    p = 0.73, each then asking the items alone);
  - its "Possible fix" became "Fix built on 2026-11-19, not measured yet", quoting the sentences and naming the
    measure;
  - issue 9's fix paragraph says the fix is built and unmeasured on its cases ("would stop" became "could stop").

## Decisions

- **Tool description, not the system prompt:** `rows` is defined there, and task 42 put its naming rules in tool
  descriptions too. One place for the rule.
- **Issue 11 stays among the open issues:** the case passed 40 of 40 before the fix, with nothing aimed at it, so a fix
  is claimed only once the two-part question rate drops on a paid run and the owner marks it.
- **Rejected in the suggestion, not built:** a `check` refusing two-part questions, a yes/no answer field, a change to
  the quarantined model's prompt (reasons in `description-step-1.md`).

## Problems

- The stack holds the owner's key (`CHAT_PROVIDER=anthropic`), so the free fake self-test was not run: switching to the
  fake provider needs `supabase stop`/`start`, which the paid-run rule forbids while keys are held. The scripted fake
  model reads no description, so the self-test would not exercise this change anyway.
- The first `Edit` of issue 9's paragraph failed: its line breaks differ from the ones assumed; matched on the real text.

## Verification

- The assembled description printed through `toolSpecs()` with the new prompt version (temporary jest file, deleted)
  and read in full: the sentences sit between the `rows` and `texts` explanations, spaces at the joins right.
- `npx jest supabase/functions/chat`: 22 suites, 611 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0
  to fix, 147 baseline entries.
- `docker restart supabase_edge_runtime_shopping-list` (the one stack command allowed while keys are held), so the
  runner's "a `.ts` file is newer than the container" guard passes; back in 8 s, `CHAT_PROVIDER=anthropic` kept.
- `--estimate`, free: `dual-gap1-alcohol-en`, `items-dairy-tick-en`, `dual-answer-reply-en`, `items-duplicates-en` at
  `--repeat 20` ~$0.058; the whole main set at `--repeat 20` ~$1.25 (both measured on `c0bd8057`'s token counts).

## KB

Through the `kb-writer` agent:
[chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md):
a section "One question per call": the sentences and their place, why (`rows` mixes the parts of a question; the
2026-11-15 run's A1 as evidence; issue 9 the same misreading), prompt `c93e2a962510db01` unmeasured, the measure (two-part
questions, 5 and 7 of 20), the three rejected alternatives; a `grep` for "Ask one thing per call" in `verify`;
`description-step-1.md` in `sources`; `last_verified` 2026-11-19. `npm run kb:check`: 0 errors, 2 warnings on other
entries' line budgets (`coding-rules.md`, `edge-functions-local-dev-loop.md`).

## Not done

The paid runs, each on the owner's go-ahead: the four cases above at `--repeat 20` with a label, then the main set as a
baseline on `c93e2a962510db01`. Read `line.answers[].question` of `dual-gap1-alcohol-en` for two-part questions (7 of 20
on `c0bd80572187ef73`), and issue 9's cases for questions mixing kind and ticked-off state.
