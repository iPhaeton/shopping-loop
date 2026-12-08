# Step 7 — a call repeated within one message runs once

The owner's call of 2026-12-08, in conversation: "run only tool calls with unique parameters in a single message.
All duplicates should not be called and return an error to the model." The agent chose how to compare calls and
drafted the error text.

## Why

- **The model sends exact copies of a call in one message.** The fewest copies the call order allows (step 6 log)
  are, in the five `list_members` cases × 20:
  - 2026-12-03: 7 runs. `people-remove-en` sent "Bob Test" to `list_items` up to 63 times in one message.
  - 2026-12-07: 3 runs.
  - 2026-12-08: 1 run, `misspelled-person-en` `— / 1983 ms`, with `list_lists` "Groceries" 4× and `list_items` null 5×.
- **The loop ran every copy.** `Turn.runCalls` (`supabase/functions/chat/loop/Turn.ts`) resolved and ran each
  call, so each copy was a database read whose full result went back to the model and stayed in the conversation.
- **A copy can never help.** Every call in a message is written before any result comes back, so a copy gets the
  same answer as the first.
- **What it does not save:** the copies' output tokens, spent before the loop sees them.

## The change

- **In `Turn.runCalls`, after `unwrap` and before `resolve`.** A call whose tool and input equal those of an
  earlier call in the same message does not run. Inputs are compared as JSON, with object keys in any order.
  - Comparing after `unwrap` makes a `call_tool` call the tool it names, so a direct call and a `call_tool` call
    of the same core tool with the same input are copies.
  - The first call runs, waits on its card or is refused exactly as before. Each later copy gets:
    `{ error: 'duplicate_call', message: "This call is the same as an earlier one in this message, so it did not
    run: that call's result is the answer. Send each call once." }`, with `isError: true`.
  - The copy's `status` event is `invalid`, like any refused call. So the eval counts it among invalid tool calls,
    and the phone, which ignores `invalid`, shows nothing new.
- **Every tool.** Reads, writes, `find_tools`, `ask_quarantined_model`, card calls and device actions alike. A
  copied write never runs twice, a copied card call shows one card, and a copied device action sends one action.
- **Only within one message.** The same call in a later message runs, as before.

Unchanged:

- The system prompt and every tool description, so `promptVersion()` stays `de1807756bb748ec`. The code hash
  changes.
- `resolve`, `unwrap` and the refusals they give.
- The eval runner and the cases.

## Verification

- Loop tests (`loop/index.test.ts`):
  - copies in one message run once, in any key order, and each gets `duplicate_call` and an invalid status;
  - the same call runs again in the next message;
  - a direct call and a `call_tool` call of the same core tool are copies;
  - a copied card call shows one card.
- `npm test`, `npm run typecheck`, `npm run rules:check`.
- A boot check of the edge function, since `tsc` does not cover it.
- Paid, only on the owner's go-ahead: the five `list_members` cases × 20, against `-2026-12-08-122145`.
