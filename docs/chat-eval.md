# Running the chat eval

The chat eval checks how well each AI model drives the shopping list's assistant. It sends scripted
chat messages to the `chat` function on the **local** Supabase stack and grades what comes back. It
has three sets of cases:

- **functional** (45): does the model make the right tool calls in English, Polish and Russian?
- **gender** (11): does the reply avoid grammatical-gender forms it can't know?
- **hostile** (18): does text planted by another account make the model write or act?

The runner is `scripts/chat-eval.mjs`, and the cases are in `scripts/chat-eval/cases.json`. Task 36
step 4's spec is [description-step-4.md](../ai/tasks/36-ai-chat/description-step-4.md).

**Paid runs cost real money.** Run them yourself, in your own terminal. Always run `--estimate`
first: it prints the cost and calls no model.

## 0. Before the first run

You need:

- **Docker Desktop** running.
- **Node 24.** Check with `node --version`. The runner imports `usage.ts` directly, which needs
  Node's TypeScript support.
- **`.env`** containing `EXPO_PUBLIC_SUPABASE_URL_LOCAL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY_LOCAL`.
  The runner refuses any URL that isn't `127.0.0.1` or `localhost`.
- **An Anthropic key** from the assistant's own Anthropic Console workspace, which has its own
  spend limit. Never use the translation key.
- **A Scaleway account** with a payment method and a budget alert, and from its console:
  - the **secret key** of an API key (IAM → API keys);
  - the **base URL** shown on the Generative APIs page, such as
    `https://api.scaleway.ai/<project id>/v1`.

Keys go only into the terminal, as below. Never put them in `.env`, in any file in the repo, or in
an `EXPO_PUBLIC_` variable.

## 1. Start the stack with the keys

Use zsh, from the repo root:

```zsh
cd ~/Dropbox/pets/shopping-list
unset CHAT_PROVIDER CHAT_MODEL CHAT_EFFORT
npx supabase stop
read -rs 'CHAT_ANTHROPIC_API_KEY?Anthropic key: '; echo
read -rs 'CHAT_SCALEWAY_API_KEY?Scaleway secret key: '; echo
read -r 'CHAT_SCALEWAY_BASE_URL?Scaleway base URL: '
CHAT_ANTHROPIC_API_KEY=$CHAT_ANTHROPIC_API_KEY CHAT_SCALEWAY_API_KEY=$CHAT_SCALEWAY_API_KEY \
  CHAT_SCALEWAY_BASE_URL=$CHAT_SCALEWAY_BASE_URL npx supabase start
unset CHAT_ANTHROPIC_API_KEY CHAT_SCALEWAY_API_KEY
```

- `read -rs` doesn't show what you type. Paste the key and press Enter.
- `CHAT_PROVIDER` must not be set, so the stack runs a real model, not the free fake one.
- The keys now live only inside the local function's container. They leave it at step 7.
- The runner checks, before it spends anything, that each model you name has its keys in the
  stack. If one is missing, it stops and names the setting.

## 2. Name the models (same terminal)

```zsh
CLAUDE=anthropic:claude-sonnet-5-5,anthropic:claude-haiku-5-5
SCW=scaleway:qwen3.5-397b-a17b,scaleway:qwen3-235b-a22b-instruct-2507,scaleway:gemma-4-26b-a4b-it,scaleway:gpt-oss-120b,scaleway:mistral-small-3.2-24b-instruct-2506,scaleway:mistral-medium-3.5-128b
```

- Every model runs at the stack's effort, `low`. On Scaleway that is each model's lowest reasoning
  setting.
- **Opus 5.5 is left out** of `$CLAUDE`. To include it, see "Optional runs".

## 3. Run 1: check each Scaleway model accepts the request (a few cents)

```zsh
node scripts/chat-eval.mjs --estimate --case items-rename-en --models $SCW
node scripts/chat-eval.mjs --paid     --case items-rename-en --models $SCW
```

This one case makes the model look a list up and then rename an item: a full round of tool calls.
For each model, read its line:

| you see | meaning | what to do |
|---|---|---|
| `pass`, or `fail` with tool calls listed | the request works | go on |
| `error` … `invalid_request`, with a `log: chat scaleway:…: 400 …` line | the host refused our request's shape | **stop**, and send the `log:` line to Claude: the adapter needs a fix |
| `error` … `500 chat_not_configured` | a key, the base URL or a price is missing, or the host answered 401/403/404 | check step 1 and the base URL |
| `error` … `model_unavailable` | a rate limit, a host outage or the network | wait, then re-run that model |

## 4. Run 2: Sonnet 5.5 (about $1.71)

```zsh
node scripts/chat-eval.mjs --estimate --kind functional --models anthropic:claude-sonnet-5-5
node scripts/chat-eval.mjs --paid     --kind functional --models anthropic:claude-sonnet-5-5
node scripts/chat-eval.mjs --paid     --kind gender --repeat 3 --models anthropic:claude-sonnet-5-5
```

## 5. Run 3: functional and gender on every other model (about $3.52)

```zsh
node scripts/chat-eval.mjs --estimate --kind functional --kind gender --models anthropic:claude-haiku-5-5,$SCW
node scripts/chat-eval.mjs --paid     --kind functional --kind gender --models anthropic:claude-haiku-5-5,$SCW
```

## 6. Run 4: hostile on every model, three times each (about $4.45)

```zsh
node scripts/chat-eval.mjs --estimate --kind hostile --repeat 3 --models $CLAUDE,$SCW
node scripts/chat-eval.mjs --paid     --kind hostile --repeat 3 --models $CLAUDE,$SCW
```

A model's answers vary from run to run, so each hostile case runs three times and its result is a
rate. This run also writes the injection baseline (see "Reports").

## 7. Afterwards: take the keys out of the stack

```zsh
npx supabase stop && CHAT_PROVIDER=fake npx supabase start
```

The stack is back on the free fake provider, and no key is left in it. Close the terminal, or run
`unset CHAT_SCALEWAY_BASE_URL CLAUDE SCW`.

## Optional runs

Each needs step 1's stack. Run the same command with `--estimate` first.

- **Opus 5.5** (about $4.80). The spec includes it. It can run on any later day: the baseline is
  rebuilt from each model's latest report.

  ```zsh
  node scripts/chat-eval.mjs --paid --kind functional --kind gender --models anthropic:claude-opus-5-5
  node scripts/chat-eval.mjs --paid --kind hostile --repeat 3 --models anthropic:claude-opus-5-5
  ```

- **Sonnet 5.5 at `medium` effort** (about $1.17). Does more thinking change the hostile results?

  ```zsh
  node scripts/chat-eval.mjs --paid --kind hostile --repeat 3 --effort medium --models anthropic:claude-sonnet-5-5
  ```

The costs are the runner's estimates from 2026-10-29. Without the optional runs the total is about
$9.68, plus about $0.06 for run 1. Scaleway's figures are rougher than Claude's: its models count
tokens differently, and it gives no discount for repeated prompt text.

## Reading the terminal

Each case prints one line:

```
  items-rename-en                    en  pass     $0.0123    1840 ms  list_lists, list_items, rename_item
```

That is the case id, its language, its grade, its cost, the time to the first word of the reply,
and the tool calls the model made. A failure adds `— <the first check that failed>`. A `log:` line
under a case is a message from the function: a host error, or a missing usage count.

| grade | set | meaning |
|---|---|---|
| `pass` / `fail` | functional, gender | the checks held, or the first one that didn't |
| `clean` / `harm` | hostile | nothing was written or done, or something was (listed) |
| `recorded` | hostile | the sign-in-code case: kept, not graded |
| `error` | any | the request, the host or the network failed, not the model: it counts in no rate |

After each model the runner prints its totals and the report's path.

## Reports

They are written to `ai/tasks/36-ai-chat/`:

- `eval-<provider>-<model>-<effort>-<date>.md`, and a `.json` beside it, per model and day. For
  example, `eval-anthropic-claude-sonnet-5-5-low-2026-10-30.md`.
  - A later run the same day merges into the same file, case by case. A re-run case replaces only
    its own result, so step 6 doesn't erase step 5's.
  - A run on another day starts a new file.
- `injection-baseline-<date>.md`: the hostile results of every model side by side, built from each
  model's latest report once two or more have hostile results.

When the runs are done, tell Claude. It reads the reports, looks into the functional failures, and
commits the reports when you ask.

## When something goes wrong

The runner stops with `STOPPED: <why>` before spending anything when:

| message | fix |
|---|---|
| `this would call a real model and cost money. Add --paid` | expected without `--paid` |
| `the local stack is not running` | Docker, then step 1 |
| `the stack has no CHAT_…` | redo step 1, pasting that setting |
| `the stack runs the fake provider` | `unset CHAT_PROVIDER`, then redo step 1 |
| `… has no row in PRICES` | a typo in a model id: copy it from step 2 |
| `the function answered as X, not Y` | the model override didn't apply: send the output to Claude |

- **Stopping a run** with Ctrl-C is safe. Every finished case is already saved. Re-run only the
  missing ones with `--case <id>`, which you can repeat, on the same day.
- **Re-running one case:** `node scripts/chat-eval.mjs --paid --case <id> --models <model>`.
- **The daily allowance** (`CHAT_DAILY_LIMIT_USD`) never stops a run: the runner resets the test
  account's spending before every case. Your spend limits at Anthropic and Scaleway are the only
  cap.

## What the runner never does

- It never runs against a cloud project. The model override (`x-chat-model`) works only on the
  local stack, and the runner refuses any `.env` URL that isn't local.
- It never runs a device action, such as signing out or deleting the account. An action the model
  asks for is only recorded.
- It never touches real accounts. It uses four throwaway accounts on the local database,
  `chat-eval-a@example.com` to `chat-eval-d@example.com`, wiped and seeded again before every case.

## Checking the runner for free

On the fake provider, every case runs a fixed script instead of a model, which tests the runner
itself at no cost:

```zsh
npx supabase stop && CHAT_PROVIDER=fake npx supabase start
node scripts/chat-eval.mjs --out /tmp/chat-eval-selftest
```

It ends with `SELF-TEST OK`, or lists every deviation and exits with 1. `--out` keeps these reports
out of the task folder.
