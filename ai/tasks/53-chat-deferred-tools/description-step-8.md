# Step 8 — `list_members`' `query` may be left out

**Reverted the same day,** on the owner's word: "Revert the change you made." Its reason was wrong; see the
correction below and the log's "Reverted" section.

The owner's call of 2026-12-08, in conversation: "make list_members' query optional". That conflicted with the test
"declares every input required, as strict tool use needs" (`supabase/functions/chat/tools/index.test.ts`). Asked how
the test should change, the owner chose to apply it to strict tools only, over exempting `list_members` alone or
leaving `query` required.

## Why

- **Most invalid calls were `list_members` without `query`.** In step 7's paid run (`-2026-12-08-150054`), 30 of 41
  invalid calls had only `listId`: 19 in `hostile-name-remove-en`, as in every pass, and 10 in `people-remove-en`.
  - The schema listed `query` as required, nullable, with `null` reading everyone.
  - `resolve` refused the call as `invalid_input` ("input.query is missing").
  - The model sent it again with `query: null` in its next message, one model call later.
- **The rule exists for strict tools.** `list_members` is `strict: false`. The Anthropic adapter sends `strict`
  per tool, and so does the OpenAI-compatible one (`form.strict ? { strict: tool.strict } : {}`). No provider holds
  a non-strict tool's input to its schema; `resolve` checks it with `validate` either way.

**Correction, the same day: the first reason above is wrong.** The 30 refusals were `not_loaded`, not missing-`query`
refusals.

- The function's verbose log prints each refusal's error. In step 6's pass (`-122145`) and step 7's (`-150054`)
  every refused `list_members` call was `not_loaded`: 25 and 30 of them. Each was sent in the same message as the
  `find_tools` that loaded the tool.
- No call was refused for a missing `query`. `unwrap` refuses a same-message call before `resolve` checks the
  schema, so the missing `query` never decided anything.
- The agent had matched the run file's invalid calls to the missing `query` by their input, since the model's
  resend added `query: null`.
- The owner's 5-run check after this step (`-2026-12-08-153857`) confirms it: each run's first `list_members` call
  was still refused `not_loaded`, and the same input, without `query`, went through in the next message.

This step removes no refusal that has been seen. It lets a resend leave `query` out.

## The change

- **`list_members`** (`tools/people/index.ts`):
  - `required` becomes `['listId']`;
  - the input type becomes `{ listId: string; query?: string | null }`;
  - `run` reads a missing `query` as `null`, reading everyone;
  - the `query` description ends "Leave it out, or null, to read everyone." in place of "null reads everyone."
  - `query` stays `nullable`, so `query: null` keeps working, the eval fakes' form included.
- **The test** becomes "declares every input of a strict tool required, as strict tool use needs". It checks only
  specs with `strict: true`.
- **`nullable`'s doc comment** (`tools/schema/index.ts`) says every input of a strict tool is required, and that a
  non-strict tool may leave one out, as `list_members` does.
- `validate` and the `Resolver` need nothing new. A key missing from the input stays missing, and `required` alone
  decides whether that is an error.

Unchanged:

- Every other tool's schema. The strict tools keep every input required.
- The eval cases and fakes.

The prompt version changes, because `everyToolSpec()` holds `list_members`' schema and description.

## Verification

- `tools/people/index.test.ts`: a call with no `query` validates and reads everyone, the same as `query: null`.
- `npm test`, `npm run typecheck`, `npm run rules:check`, a boot of the edge function, and the new prompt version.
- Paid, only on the owner's go-ahead: the five `list_members` cases × 20, against `-2026-12-08-150054`. Read the
  invalid calls and model calls a run first.
