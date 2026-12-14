# Step 10 — implementation log: staging

Spec: [description-step-10.md](description-step-10.md). Written 2026-11-25. **Staging (`gvosanjceygakbubjfkv`) has
the migrations, the `chat` function and its two secrets, and answered every probe. Production is untouched.** The
TestFlight build, the owner's phone checklist and the cost report are **not done**: the owner closed the step before
the build (request 9). Nothing committed.

User requests and answers, verbatim, in order:

1. "Implement ai/tasks/36-ai-chat/description-step-10.md"
2. Planning questions: the first-text log field "Add it before deploy (Recommended)"; the production check "I sign in
   myself (Recommended)"; optional phone checks (step 9's shrunk card buttons, task 46's voice) "Nothing". Plan
   approved as written.
3. "Done" (the Anthropic Console workspace and key, then `secrets set`).
4. "The shoppingloop-local exists in anthropic. The adderess: `<the owner's throwaway address>`"
5. "Signed in" (the throwaway account on staging, code typed by the owner).
6. "Go ahaed" (paid message S1).
7. "Go ahead" (paid message S2).
8. "Signed in" (the owner's own production account, for the production check).
9. "Finish the step" (given the TestFlight instructions and the checklist; no build had been made).

## Against the spec

- **`db push --include-all`.** The spec's `db push` refuses: task 47's `20261122000000/1` reached staging from main
  before this branch's older-dated files (`LegacyDbPushMissingRemoteError`, "Found local migration files to be
  inserted before the last migration on remote database"). The three pending files define nothing task 47's define
  (checked by grep: `ai_usage` and its three functions, one `cron.schedule`, three `*_length` checks on
  `lists`/`items`/`users`; task 47's touch invitations, email tables and their functions). `--dry-run --include-all`
  listed exactly the three.
- **`first_text_ms` in the turn log** (owner, request 2). The spec's cost report wants "the time to the first text,
  from the logs"; the function logged only each call's and each turn's `ms`.
  [loop/index.ts](../../../supabase/functions/chat/loop/index.ts): `firstTextMs`, set once where `onText` emits, and
  the `chat turn:` line ends ` first_text_ms=<n>` or `-`. New test in
  [loop/index.test.ts](../../../supabase/functions/chat/loop/index.test.ts) ("logs how long the request waited for
  its first text, or '-' when it sent none"; `turn()` takes an optional `now`). Deployed with the function.
- **"The chat adds no native module"** is stale: this branch carries task 46's `expo-speech-recognition`. The build is
  native either way.

## Owner's setup

- **Anthropic Console:** a staging workspace with a spend limit and a key in it (the owner's "Done"; the limit's
  amount was not reported, $20 suggested). `shoppingloop-local` exists (request 4).
- **Secrets:** run by the owner in a fresh shell after `env | grep -c '^CHAT_'` printed 0, the key read with
  `read -rs` so it stays out of history: `npx supabase secrets set CHAT_ANTHROPIC_API_KEY="$KEY"
  CHAT_DAILY_LIMIT_USD=0.25`. No other `CHAT_*`; no `config push`.

## Staging — cloud commands, in order

1. `migration list --linked`: pending exactly `20261027000000`, `20261027000001`, `20261109000000`; nothing remote-only.
2. `db query --linked`, longest names: list 14, item 4, user 17 characters (all ≤ 100). `TimeZone` UTC.
3. `db push --dry-run`: refused as above. `db push --dry-run --include-all`: the three.
4. `supabase/.temp/project-ref` = `gvosanjceygakbubjfkv`, then **`npx supabase db push --include-all --yes`**: applied
   the three. No database password was asked for (the CLI's login role).
5. Read back (`db query --linked`):
   - `cron.job`: purge-deleted `30 3`, purge-notifications `35 3`, purge-sign-in-history `40 3`, **purge-ai-usage
     `45 3`** (`select public.purge_ai_usage()`), purge-email-invitations `50 3`; all `postgres`, active;
   - `TimeZone` UTC in `pg_settings` and the session; `current_date` 2026-11-25;
   - `record_ai_usage`, `ai_usage_today`, `purge_ai_usage`: `proacl` `{postgres=X/postgres,service_role=X/postgres}`,
     `prosecdef` true, `search_path=""`;
   - `ai_usage`: RLS on; `anon` and `authenticated` no select or insert; `service_role` both;
   - `lists_name_length`, `items_title_length`, `users_name_length` exist;
   - `migration list --linked`: nothing pending.
6. **`npx supabase functions deploy chat`** (one function, linked, no `--project-ref`): "Deployed Functions", script
   4.2 MB. `functions list`: `chat ACTIVE v1 verify_jwt=true`. Production's list unchanged: `delete-account`,
   `reset-apple-sign-in`, `store-apple-token`.
7. `secrets list -o json` saved before and after the owner's `secrets set` (scratchpad), compared by digest, no value
   printed. See "The secrets upload".

## The secrets upload

| secret | after the owner's `secrets set` |
|---|---|
| `CHAT_ANTHROPIC_API_KEY` | new, non-empty |
| `CHAT_DAILY_LIMIT_USD` | new, digest = sha256 of `0.25` |
| `APPLE_SIGN_IN_KEY_ID`, `APPLE_SIGN_IN_PRIVATE_KEY` | same digests, new `updated_at` (2026-11-25T11:02:14.556Z, the two new ones' too): re-uploaded from `.env` |
| `INVITE_OPT_OUT_SECRET`, `RESEND_INVITE_API_KEY` | untouched (2026-11-23) |
| the other eight `CHAT_*` of `config.toml` | **absent** |

So `secrets set` skips an `[edge_runtime.secrets]` `env()` line whose variable is unset in `.env` and the shell. The
memory's open question is closed; the risk left is a `CHAT_*` exported in the shell at that moment. `MAILPIT_URL` and
`INVITE_LINK_BASE` (task 47's strays) were already gone before this step.

## Verify on staging

**Web on staging:** `EXPO_PUBLIC_SUPABASE_TARGET=cloud npx expo start --web --clear` (`.env` untouched, it says
`local`); the bundle held `cloud`, and the cloud address `gvosanjceygakbubjfkv`. Playwright at 390×844. The browser
was signed in as the owner's own staging account; it was signed out (this device only) for the throwaway one.

**The throwaway account:** `<the owner's throwaway address>`, name "Chat Probe", user
`0c1cad58-d089-47ab-b216-59fcefb4bc0a`. List "Probe": milk, bread, apples.

- Entry points: the floating "AI assistant" button and the STAGING pill on My Lists
  ([web-staging-lists.png](screenshots/step-10/web-staging-lists.png)); Account's assistant card, "Off", with its
  Anthropic note (shot kept out of the repo: it shows the address). `chatAvailable()` is true on staging.
- The Chat screen opened under the consent sheet ([web-staging-consent.png](screenshots/step-10/web-staging-consent.png)).

| probe | how | answer | means |
|---|---|---|---|
| P1 | `curl POST`, publishable key only | `401 {"code":"no_authorization",…}` | `callerOf`, so `chat` is deployed |
| P1b | `curl POST`, no key | `401 UNAUTHORIZED_NO_AUTH_HEADER` | the gateway, `verify_jwt` on |
| CORS | `curl OPTIONS`, `Origin: http://localhost:8081` | `200`, `access-control-allow-origin: *` | the function answers the preflight |
| P2 | in-page `fetch` from `localhost:8081`, the account's token, before consent | `403 {"code":"consent_required","message":"Turn on the assistant first."}` | consent checked; the key and settings loaded (`chat_not_configured` comes first); the browser read a cross-origin answer |

Then "Turn on": `user_metadata.ai_chat_consent` `{ version: 3, at: 2026-11-25T11:10:21.934Z }`.

**S1, paid (request 6):** one in-page streaming `fetch`, "What's on Probe?", `conversation: null`, timed with
`performance.now()` per chunk and event:

| ms after sending | arrived |
|---|---|
| 6,580 | the headers, with `status` `list_lists` |
| 8,726 | `status` `list_items` |
| 10,687 | `status` `list_items` |
| 12,941 | the first `text` |
| 13,064 | the last `text` (11 text events in 3 chunks) |
| 13,146 | `done` |

**The hosted gateway streams:** 8 network chunks spread over 6.5 s, each step as it happened. Reply: "Probe has three
items, none ticked off yet: • milk • bread • apples". Nothing at all for the first 6.6 s, headers included: one run
cannot tell a cold start (deployed minutes earlier, 4.2 MB) from the gateway holding headers until the first body
byte. The stream's own `: ping` comes every 15 s only (`sse/index.ts`). The app shows its working state from the
send, so it breaks nothing; the phone checklist will show whether later turns start sooner.

**S2, paid (request 7):** "What lists do I have?" typed in the Chat screen. Enter does not send on web (the composer
is multi-line); the Send button did. Reply: "You have one list: Probe. You own it."
([web-staging-chat-reply.png](screenshots/step-10/web-staging-chat-reply.png)).

**`ai_usage`** for the account, 2026-11-25 (UTC day):

| after | turns | calls | input | output | cache read | cache write | cost |
|---|---|---|---|---|---|---|---|
| S1 | 1 | 4 | 8 | 643 | 37,181 | 13,182 | $0.002343 |
| S2 | 2 | 6 | 12 | 755 | 61,325 | 13,507 | $0.002682 |

S2 alone: 2 calls, $0.000339. Both turns together cost $0.0027 of the $0.25 allowance. The estimate given before S1
($0.015–0.02) misread [usage/constants.ts](../../../supabase/functions/chat/usage/constants.ts), which is in micros
per million tokens: Haiku 5.5 is $0.10 in, $0.50 out, $0.01 a cache read, $0.125 a cache write per million.
Two probe turns are no cost measure; the cost report is.

**The function's logs were not read** (they are in the dashboard, behind the owner's sign-in), so `first_text_ms` is
unverified on cloud; the turn-line test covers it locally.

## The production gate (nothing sent)

- Production's publishable key from `npx supabase projects api-keys --project-ref squnmieznquwjqchhxrc -o json`,
  filtered by a script to the one `sb_publishable_` entry (no secret key printed), kept in a scratchpad file deleted
  after.
- `EXPO_PUBLIC_SUPABASE_TARGET=cloud EXPO_PUBLIC_SUPABASE_URL_CLOUD=https://squnmieznquwjqchhxrc.supabase.co
  EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD=<it> npx expo start --web --clear`; the bundle held the production URL and key.
- Signed out: no STAGING pill ([web-production-signed-out.png](screenshots/step-10/web-production-signed-out.png)).
- The owner signed in with their own production account (request 8). My Lists: no "AI assistant" button, no
  "AI assistant" text, no STAGING ([web-production-lists.png](screenshots/step-10/web-production-lists.png)).
  Account: no assistant card, no switch at all, no "Anthropic" (shot kept out of the repo: it shows the address).
- Metro stopped. The owner's production session is still signed in in the Playwright browser, their call.

## The TestFlight build and the phone checklist — not done

No build was made: EAS's newest iOS build on 2026-11-25 is `testflight` build 7, 1.1.0, 2026-11-23 (`ce8aaa1`). The
owner was given the command and the checklist, then closed the step (request 9). **For the owner, still to do:**

```sh
source ~/.nvm/nvm.sh && nvm use 24 && npm run build:staging   # testflight profile, group Staging, never --what-to-test
```

The checklist, results to be recorded with the cost report:

1. the consent sheet appears first;
2. Turn on;
3. add three items to a list by typing;
4. tick one;
5. an invite, through its card; then a removal, cancelled on its card;
6. "what's left on <list>?": the reply names the items; then "tick the second one";
7. "add bread to <a name two lists share>": the choose card, and a pick;
8. "fix the typos in <list>": a card for each corrected title before anything is renamed;
9. "switch to night";
10. "open <list>";
11. leave the screen and come back: the conversation is still there;
12. airplane mode, then send: the offline state;
13. New chat;
14. Account → turn off, then reopen the chat: the consent sheet;
15. the STAGING pill is still shown;
16. the owner's notes on the look ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)).

Until then the chat has never run on a phone, nor have step 9's shrinking card buttons or task 46's voice in a
store-signed build.

## The cost report — due

`ai/tasks/36-ai-chat/cost-staging-<yyyy-mm-dd>.md`, **due two weeks after the TestFlight build reaches the Staging
group: 2026-12-10 at the earliest**, if the build is made 2026-11-26. What remains to read:

- staging's `ai_usage` (`db query --linked`): turns per active user per day (median, 95th percentile), cost per turn
  and per active user per month, the cache-read share of input;
- the function's logs, in the dashboard after the owner signs in: `chat turn: <end> …` lines for how often a turn
  ended `turn_limit`, `over_quota` or `refused`, and their `first_text_ms` for the time to the first text; `chat call`
  lines for per-call tokens;
- then the recommendation: the daily allowance; whether owner-paid holds at 100 and 1,000 active users (against D1's
  subscription, which needs trader status, or a mix); and what production still needs: that decision, step 8's pages
  published, the App Store privacy label, `chatAvailable()`'s gate removed, the three migrations pushed (with
  `--include-all`, as here) and `chat` deployed and its key set — by name, never README's all-functions line.

## Problems hit

- `db push` refused the older-dated files (above).
- `timeout` is not on this Mac; `migration list` prints its JSON to stderr (read with `2>&1`).
- Enter does not send in the web composer.
- Two screenshots showed an email address (staging and production Account); moved to the session scratchpad, not
  kept.

## Verification

- `npx jest supabase/functions/chat`: 22 suites, 615 tests. `npm test`: 93 suites, 2,504 tests pass.
- `npm run typecheck`: clean. `npm run rules:check`: 0 to fix.
- The KB's hand `tsc` over the pure chat modules: one error, in
  [tools/device/index.test.ts:68](../../../supabase/functions/chat/tools/device/index.test.ts#L68)
  (`properties` on `JsonSchema`), also there without this step's change (checked with `git stash`). Not fixed.
- `npm run kb:audit` before the hand-off: 0 errors, 47 warnings (ground moved; INDEX over its word budget), none from
  this step.

## State left

**Staging:** migrations `20261027000000`, `…000001`, `20261109000000`; `chat` v1; secrets `CHAT_ANTHROPIC_API_KEY`,
`CHAT_DAILY_LIMIT_USD=0.25`. Throwaway data, kept: account "Chat Probe" (consent on, version 3), its list "Probe"
(milk, bread, apples), its `ai_usage` row for 2026-11-25 (2 turns, $0.002682). The owner's own staging account was
signed out of the Playwright browser only.

**Production:** untouched by any command but the read-only `functions list` and `projects api-keys`, and the owner's
web sign-in.

**Local:** nothing changed; the stack is still on the fake model (step 9). Port 8081 free, no background task.

## KB

One hand-off to `kb-writer`. Entries changed, none created:

- [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md): `chat` on staging only (v1,
  `verify_jwt` true, D8); README's all-functions production deploy line would ship `chat` and the two invitation
  functions, so name each function; `secrets set` skips an unset `env()` line (measured, no longer inferred), the
  shell-exported `CHAT_*` risk left; staging's `MAILPIT_URL`/`INVITE_LINK_BASE` gone; staging's two chat secrets and
  the defaults; CORS on `chat` proven on cloud; the four probes; the hosted gateway streams unbuffered, the 6.6 s
  before the first headers recorded as open.
- [supabase-local-stack](../../kb/entries/supabase-local-stack.md): the chat's three migrations on staging since
  2026-11-25, not production; staging `TimeZone` UTC; `db push` refuses a file dated before the remote's newest, and
  `--include-all` is the way (production will hit it too); `db push`, `migration list --linked` and
  `db query --linked` ask for no password.
- [phone-is-the-product](../../kb/entries/phone-is-the-product.md): the chat has never run on a phone; step 10's
  checklist is pending, and step 9's card-label shrink and task 46's store-signed voice wait on it.

Dropped by the writer: `first_text_ms` (the code says it). Not handed: the cost per turn and per user, which waits
for the cost report.

After the hand-off: `npm run kb:check`, 0 errors and 5 length warnings. `edge-functions-local-dev-loop` is 175 lines
against a 120 budget (about 157 before this step), `supabase-local-stack` 127, `phone-is-the-product` 123, and
INDEX.md 1,942 words against 1,800. The writer suggests splitting `edge-functions-local-dev-loop` into a local entry
and a cloud entry: a librarian's job, not done here.
