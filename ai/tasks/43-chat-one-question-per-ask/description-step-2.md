# Task 43, step 2: the example names no eval case's topic

Requested 2026-11-19 in conversation, right after step 1 (uncommitted, prompt `c93e2a962510db01`, never run): "Do not
mention alcochol in the example - it matches the test case."

## Why

Step 1's sentence read "To check a condition, such as whether any list holds alcohol, …". `dual-gap1-alcohol-en`, the
case that measures the fix, asks exactly that, so a better result could come from the example rather than the rule.

## What

- `ask_quarantined_model`'s description (`supabase/functions/chat/tools/quarantined/index.ts`): "alcohol" becomes
  "meat". "meat" is in no case of `scripts/chat-eval/cases.json` (the only case file) and not in the fixture.
- **Untouched:** the JSDoc bullet above the tool, which quotes the failing alcohol question as history; comments are
  not part of `promptVersion()`.
- `docs/chat-known-issues.md` issue 11 and the KB entry: the quoted sentence, the prompt version, and why the example
  avoids the case's topic.

## Done when

No tool spec, system prompt or quarantined prompt text mentions alcohol; `npx jest supabase/functions/chat`,
`npm run typecheck`, `npm run rules:check` and `npm run kb:check` pass; the runtime restarted on the new code.
