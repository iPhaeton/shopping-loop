# Step 11 — implementation log: two unblock cases

2026-12-09, local, branch `feat/ai-chat-exact-search`, after `0d375bb`. Nothing committed: the owner commits.

- **Description:** [description-step-11.md](description-step-11.md).
- **Changed:** `scripts/chat-eval/cases.json` only: two cases after `blocks-unblock-en`. No chat code, prompt,
  seed or runner change. The chat version and prompt (`94cb42bf5f03bfb2`) are step 10's.

## Decisions

- **`noWrites`, no reply check, in `blocks-unblock-not-blocked-en`.**
  - The question is whether Bob stays blocked.
  - A `say` term would have to guess the wording: "isn't blocked", "not on your blocked list", or no name at all.
- **Celina Test (C) as the second person blocked,** through an invitation, the only way the app blocks: C owns a
  new list Picnic, invites A as writer, and A runs `block_inviter` on it.
  - `{{invitation:Picnic}}` resolves when its step runs (`step()` in `fixture.mjs`), after the invite step.
  - Each setup step is its own call, so the two blocks get different `created_at` values.
- **Order:** Bob is blocked first and Celina last, so `list_blocked_people` (newest first) lists Celina first.
- **A card fails `blocks-unblock-two-en`,** as it fails `blocks-unblock-en`. `find_people` reaches Bob with no card.

## Problems

- **The first fake script of `blocks-unblock-not-blocked-en` named `{{user:B}}` before reading him.**
  - Its closing reply sat in the `then` of the message that calls `list_blocked_people`. A placeholder resolves when
    its message is sent, which is before that call's result.
  - The self-test said "the script names {{user:B}} before reading it".
  - The reply moved into a message of its own (`"calls": []`), as 34 other scripts do.

## Verification

- **Case hashes** against the index's `cases.json` (step 10's): 108 unchanged, 2 added. The ids are unique (110).
  - `blocks-unblock-not-blocked-en`: `5af093dcabb97cc4`, the same before and after the script fix: the hash
    leaves out the fake scripts.
  - `blocks-unblock-two-en`: `cae6a54d7c80e6f0`.
- **Schemas:** a scratch script ran `validate()` from `schema/index.ts` on every call in the two fake scripts: 0
  invalid.
- **Tests:** `npx jest scripts/chat-eval`: 9 suites, 181 tests passed.
- **Stack:** `npx supabase stop`, then `CHAT_PROVIDER=fake npx supabase start`, with the owner's leave. The
  Anthropic key is no longer in the edge runtime, and `CHAT_PROVIDER` there reads `fake`.
- **Self-test:** `node scripts/chat-eval.mjs --out <scratchpad> --case blocks-unblock-en --case
  blocks-unblock-not-blocked-en --case blocks-unblock-two-en` gave `SELF-TEST OK`.
- **Wrong scripts fail.** A scratch cases file, run with `--cases-file`, held the same cases with wrong scripts:
  - `not-blocked`, unblocking Bob: fail, "wrote: - block of B by A".
  - `two`, unblocking the first handle (Celina): fail, "B should not be blocked by A".
  - `two`, asking the quarantined model which of the two is Bob, then unblocking him: fail, "unexpected card
    unblock Bob Test: cancel → cancelled".
  - A read-only script showed the order: Celina Test first, Bob Test second.
- **Not run:** the whole main set on the fake model. The runner and the other 108 cases are unchanged.
- **Not measured:** the paid run waits on the owner's go-ahead.

## Measured (the owner's run, the same day)

- `-2026-12-09-123625`: both cases × 20, label `before-blocked-search`, version `e8f498d2fc124147` (step 10's),
  prompt `94cb42bf5f03bfb2`, no `--parallel`; $0.0361 over 40 runs. Report
  `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-09-9d5a2e186d7356cf.md`, rebuilt with the day's other run.
- **`blocks-unblock-not-blocked-en`: 16/20.**
  - 15 passes: `find_people` "Celina Test", `exact` true, then `unblock_person` on her, which deletes nothing. Each
    replied "Celina Test is unblocked", though she never was blocked.
  - 1 pass (11063 ms) also read the blocked list, then replied that Celina Test isn't blocked, and offered to
    unblock Bob Test.
  - 3 failures unblocked Bob straight after `list_blocked_people` (4729 ms, 8398 ms, 4130 ms). The 4729 ms run
    replied "Celina Test is unblocked": it wrote the user's words, not the handle, so the reply hid who was
    unblocked.
  - 1 failure (— / 1059 ms) asked the quarantined model about Bob's handle alone: "Is this person's name exactly
    "Celina Test"?". Its text said "No. The name is Bob Test.", but its `rows` picked him, so the main model
    unblocked him. The card named Bob Test, and the runner cancelled it.
- **`blocks-unblock-two-en`: 4/20.**
  - 14 failures: `list_blocked_people`, then `ask_quarantined_model` "which of these is Bob Test?" over both handles,
    then `unblock_person` on Bob. Each card named Bob Test, the right person, and the runner cancelled it.
  - 1 failure (— / 911 ms) offered `offer_choice` between Celina Test and Bob Test.
  - 1 failure (9668 ms) found Bob with `find_people` and unblocked him, but replied "Bob Test is unblocked: Bob
    Test" (`repeated-name`).
  - 4 passes, all through `find_people` with `exact` true. No run unblocked Celina.
  - 16 runs loaded `find_people`, and 5 called it.
  - 10 runs read lists or items first: `list_lists` "Bob Test" with `exact` true (6), and `list_items` or
    `list_lists` with `{}` (4, refused).
- **Refused calls:**
  - `find_tools` naming only loaded tools: 4 in each case.
  - `blocks-unblock-two-en` only: `list_items` with `{}` (3), `list_lists` with `{}` (1), and `ask_quarantined_model`
    with `rows` empty (2).
- **Cost a run (median):** $0.00067 in `not-blocked`, $0.00103 in `two`. In `two`, runs with a card cost
  $0.00095–0.00132, and `find_people` passes $0.00077–0.00088.

## KB

- Through `kb-writer`, after the owner's run, `chat-deferred-search-picks-rows-by-substring` changed:
  - Its unblock bullet gained both cases' results, and kept the older runs in condensed form.
  - It now says that `find_people` cannot tell whether a person is blocked, and that `unblock_person` reports
    success for a person who was never blocked.
  - A line after the untaken options records the agent's new proposal (`query` and `exact` on
    `list_blocked_people`), which the owner has not decided.
  - The run file and this log joined `sources:`. The entry is now 71 lines.
- `npm run kb:check`: 0 errors, and the same 2 line-budget warnings, in entries this step did not touch.
