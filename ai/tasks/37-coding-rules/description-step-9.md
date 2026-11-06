# Step 9 — Edge functions, and closing the task

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 8.**

Rules 1, 2 and 5 reach `supabase/functions/` (D5). Rules 3 and 4 do not. Scope: 64 type declarations
in 16 files, 82 module-level `const`s in 22 files before exclusions, and 18 named nested functions.
The heaviest are `chat/protocol.ts` (14 types, 10 constants, 5 nested), `chat/tools/people.ts`,
`chat/tools/db.ts`, `chat/adapters/openaiMessages.ts` and `chat/loop.ts` (6 nested).

## Layout here

D10 applies: a module with something to split becomes a folder (`chat/tools/db/index.ts`, `types.ts`,
`constants.ts`). Entry points stay put: the platform requires `supabase/functions/<name>/index.ts`,
and those folders can hold `types.ts` and `constants.ts` directly. `chat/adapters/types.ts` is the
shared types file, but it holds two constants that go to `chat/adapters/constants.ts`.

**Deno resolves no directory index.** Every import here is explicit, `.ts` included, so a move rewrites
every importer: `'./db.ts'` becomes `'./db/index.ts'`. This is unlike `src/`, where importers did not
change. Jest resolves the same specifiers, so its suites still run.

Do the moves first as one renames-only commit, as in step 2, then the splits.

## Tooling that names these paths

| where | what |
|---|---|
| `scripts/chat-eval.mjs:76-77` | imports `PRICES` from `chat/usage.ts` and `formOf`, `reasoningEffortFor` from `adapters/openaiMessages.ts` by path under Node. `PRICES` moves to a `constants.ts`. Node needs the explicit extension, and every value import in the chain must carry one, which Deno's rules already ensure |
| `scripts/chat-eval.mjs:22`, `docs/chat-eval.md:31`, `.env.example:83,88` | prose naming `usage.ts` and `protocol.ts` |
| `edge-functions-local-dev-loop`'s `verify:` | asserts `LOCAL_SUPABASE_URL = 'http://kong:8000'` in `chat/adapters/types.ts`, and its hand-run `tsc` line excludes by file name: `! -name index.ts`. **Every new `index.ts` under `chat/` would drop out of that check**, so rewrite the exclusion to name the three real exceptions by path |

## Rule 1 here

`chat/sse.ts`'s and `chat/loop.ts`'s nested functions close over a stream or a turn's state, so most
are probably allowance A1. Decide each one, hoist the rest, and record what stays in the allow-list
with a reason. There are no hooks here, and A1's "factory" wording is what covers them.

## Verification of this half

1. The gate, plus the hand-run `tsc` from
   [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md): `npm run
   typecheck` excludes `supabase/functions`, and `deno` is not on PATH.
2. Jest covers `chat`'s pure modules only. Nothing tests `chat/index.ts`,
   `chat/adapters/anthropic.ts`, `chat/adapters/openai-compatible.ts`, `delete-account`,
   `store-apple-token` or `reset-apple-sign-in`, so drive them on the local stack:
   - `npx supabase stop && CHAT_PROVIDER=fake npx supabase start`, which is free, then a chat turn
     from the web app, and the fake run in `docs/chat-eval.md`;
   - `anthropic.ts` and `openai-compatible.ts` run only with a real model, which costs money. **Ask
     the owner**, with one run per yes. Otherwise say plainly in the log that they were never executed;
   - delete a throwaway account from the web app;
   - send `store-apple-token` and `reset-apple-sign-in` a bad request, and compare the status with
     the same request before this step. A real Apple exchange is not available here.
3. No deployment. Backend changes go to staging first, and only on the owner's word.

## Closing the task

1. `npm run rules:check` passes with no entry whose `reason` is `baseline`.
2. **Show the owner the final allow-list**, each entry with its reason. Rule 1's and Rule 4's "only if
   necessary" is their judgement, so they decide whether each exception stands.
3. Run the whole gate once more on a clean checkout of the branch.
4. Write the step's log. In it, give the before and after of `--report`, and name what no check
   proves, such as anything verified on web only.
5. Tell the owner these are theirs to run: `/librarian deposit 37`, a simulator pass if not yet done,
   and the staging deployment. Mention that `feat/ai-chat` no longer merges (see Chat in step 1).
