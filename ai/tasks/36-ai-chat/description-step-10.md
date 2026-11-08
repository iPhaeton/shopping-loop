# Step 10 — Staging: deploy, verify, a TestFlight build, and the cost

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. **This step needs steps 7d and 9.** It is the first time the chat runs outside the local
stack. **Production is untouched (D8).**

## Who does what

**Agents don't set cloud secrets, don't spend money without a go-ahead, and never work around a
page behind a sign-in through a CLI or an API: they ask the owner to sign in**
([edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md)). The owner's
part is marked **Owner**. Ask for each one in turn, and wait.

1. **Owner: the Anthropic Console.**
   - A workspace for staging (for example `shoppingloop-staging`), with a monthly spend limit. Suggest
     $20.
   - An API key in it.
   - If step 1 didn't already make one, the same for local runs (`shoppingloop-local`, about $10).
   The limit is the backstop if the quota fails (D8).
2. **Agent: the migrations to staging.**
   - Run `npx supabase migration list --linked` first. Only step 1's two files and step 7a's
     name-length file may be pending. If anything else is, stop and ask: an unapplied migration
     wedges every later push ([supabase-local-stack](../../kb/entries/supabase-local-stack.md)).
   - **Before pushing 7a's file, read the longest list name, item title and user name on staging**
     (`select max(char_length(…))`, in the dashboard's SQL editor if the owner prefers). Its checks
     fail on any row over 100 characters. If one is, stop and ask.
   - Then `npx supabase db push` (the linked project is staging). It asks for the database password
     unless `SUPABASE_DB_PASSWORD` is set; ask the owner.
3. **Agent: the function to staging:** `npx supabase functions deploy chat`, with this one function
   named, the linked project, and no `--project-ref`. **Never deploy it to production.**
4. **Owner: the secrets on staging:**
   ```sh
   npx supabase secrets set CHAT_ANTHROPIC_API_KEY=<staging key> CHAT_DAILY_LIMIT_USD=0.25
   ```
   Leave `CHAT_PROVIDER`, `CHAT_MODEL`, `CHAT_QUARANTINED_MODEL` (step 7b) and `CHAT_EFFORT` unset: the
   defaults are D1's, Haiku 5.5 for both models since step 7a. Every message sent on staging is a
   paid run, so it is on Haiku alone (request 8). **Never set
   `CHAT_PROVIDER=fake` on a cloud project**; the fake refuses there anyway (step 1).
   - The agent checks each secret's digest without printing it, by the KB entry's
     `secrets list` and `shasum` recipe.
5. **Never `config push`.** Step 1's `[edge_runtime.secrets]` lines are local only, and a config push
   sends the whole root ([supabase-config-push-sends-the-whole-root](../../kb/entries/supabase-config-push-sends-the-whole-root.md)).

## Verify on staging

Read-only probes first, then one throwaway staging account. Ask the owner which address to use;
staging keeps its data.

- **Probes:**
  - No `Authorization` header: `callerOf`'s refusal. Hosted `verify_jwt` lets a key-only call
    through, so this proves `callerOf`.
  - A signed-in account without consent: `403` `consent_required`.
- **`cron.job` holds `purge-ai-usage`**, and the database's time zone is UTC. Read both the way
  earlier steps read staging, or ask the owner to run the query in the dashboard's SQL editor.
- **Streaming through the hosted gateway.** **Paid: ask first; a few cents.**
  - With consent set, send one message that makes a tool call.
  - Time the first `text` event against `done`. If every event arrives at once at the end, the
    gateway is buffering, and the chat would feel broken. Stop and record it.
- **CORS from the web app:** web against staging, by a shell override of
  `EXPO_PUBLIC_SUPABASE_TARGET` (never by editing `.env`;
  [supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md)). Then:
  - send one message;
  - check one `ai_usage` row;
  - check the entry points are visible (`chatAvailable()` is true on staging).
- **The production gate.** Web against production by the same override: the entry points and the
  Account card are absent. Send nothing.

## The TestFlight build

**Owner:** `npm run build:staging`. That is the `testflight` profile into group Staging, never with
`--what-to-test` ([testflight-builds-told-apart-by-group](../../kb/entries/testflight-builds-told-apart-by-group.md)).
`eas` runs only under nvm's Node 24.

The chat adds no native module. A new build is still needed for the JavaScript.

**Owner, on the iPhone.** Give them a checklist, and record each result:

- the consent sheet appears first;
- Turn on;
- add three items to a list by typing;
- tick one;
- an invite, through its card; then a removal, cancelled on its card;
- "what's left on <list>?": the reply names the items, and then "tick the second one";
- "add bread to <a name two lists share>": the choose card, and a pick;
- "fix the typos in <list>": a card for each corrected title before anything is renamed;
- "switch to night";
- "open <list>";
- leave the screen and come back: the conversation is still there;
- go into airplane mode and send: the offline state;
- New chat;
- Account → turn off, then reopen the chat: the consent sheet;
- the STAGING pill is still shown.

These are the first checks of the chat on a phone, and of
[phone-is-the-product](../../kb/entries/phone-is-the-product.md)'s look. Record the owner's notes
on the look. A fix is a later step's, unless it is broken.

## The cost

After about two weeks of the owner's and testers' use, read staging's `ai_usage` and record in
`ai/tasks/36-ai-chat/cost-staging-<yyyy-mm-dd>.md`:

- turns per active user per day, at the median and the 95th percentile;
- cost per turn, at the median and the 95th percentile, and per active user per month;
- how much of the input was cache reads;
- how often a turn hit `turn_limit`, `over_quota` or `refused`, from the function's logs;
- the time to the first `text`, from the logs.

Then **a recommendation, for the owner's decision on production**:

- the daily allowance;
- whether the owner-paid model holds at 100 and at 1,000 active users. The alternatives are the
  suggestion's D1: a subscription, which needs trader status first, or a mix.

State what production would still need: this decision, step 8's pages published, the App Store
label, and removing `chatAvailable()`'s gate.

## Verification

- Staging answers every probe above as expected, or the log says which didn't and why.
- The owner's phone checklist is recorded.
- The cost report exists, or the log names the date it is due and what remains to read.
- `npm run kb:audit` passes, or each failure is explained.

## After this step

- Write `implementation-log-step-10.md`.
- **Hand to `kb-writer`, in one batch:**
  - **edge-functions-local-dev-loop:** `chat` on staging only, its secrets, and whether the hosted
    gateway streams;
  - **supabase-local-stack:** `ai_usage` and its purge on staging, not production;
  - the measured cost per turn and per user, as a fact with its date. A later model change re-measures
    it.
- The task is done when this step's log is written. The owner may then run `/librarian deposit
  36-ai-chat`. Never run it unasked.
