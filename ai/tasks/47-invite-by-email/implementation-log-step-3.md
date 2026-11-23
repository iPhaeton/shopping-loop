# Step 3 — implementation log: the invitation email and its two Edge Functions (2026-11-23)

Done and verified on the local stack. **Local only:** no `db push`, `functions deploy`, `secrets set` or
`config push`. Nothing under `src/` changed. Not committed.

## What changed

- **Messages**
  - `supabase/templates/invite-email.messages.ts` (new): the 10 `invite-*` messages, English as the description's
    table. Each comment carries the table's rules plus what the block is. The footer is not redeclared: the invitation
    uses the catalog's `footer` (same id).
  - `lingui.config.ts`: the email catalog's `include` gains it. `otp-code.messages.ts`: comment only.
  - `npm run i18n:extract`: the 10 messages are in all 22 email `.po` files (English in `en`, empty elsewhere). The app
    catalogs are unchanged.
- **Generator**
  - `scripts/email/render.mjs`:
    - `frame({ lang, title, blocks, smallPrint })` is extracted from `buildTemplate`, together with `heading` and
      `paragraph`; `buildTemplate` uses it.
    - New: `INVITE_BLOCKS`, `APP_STORE_URL`, `toInviteText`, `inviteTemplates` and `buildInviteModule`.
  - `scripts/build-email.mjs`:
    - `ALL_BLOCKS` and `INVITE_NEEDS` (`INVITE_BLOCKS` + `footer`);
    - completeness per email;
    - one summary warning for the invitation;
    - a third output, `supabase/functions/_shared/inviteEmail.generated.ts`, which `--check` covers.
- **Generated module** (`inviteEmail.generated.ts`): self-contained TS, with no imports and no Deno. It exports:
  - `INVITE_LOCALES` (now `['en']`) and `isInviteLocale`;
  - `renderInviteEmail({ locale, name, email, optOutUrl }) → { subject, html, text }`;
  - `optOutAnswer(locale, 'done' | 'invalid')`.
- **Functions**
  - `supabase/functions/_shared/optOut.ts` (new): `optOutSignature`, `signatureMatches` (constant time) and
    `optOutUrl`.
  - `supabase/functions/invite-by-email/index.ts` (new).
  - `supabase/functions/invite-email-opt-out/index.ts` (new).
  - `_shared/supabase.ts`: `serviceClient`'s comment names its three tables.
- **Config**
  - `supabase/config.toml`, `[edge_runtime.secrets]`, with literal values: `MAILPIT_URL`, `INVITE_LINK_BASE` and
    `INVITE_OPT_OUT_SECRET`.
  - `supabase/config.toml`: `[functions.invite-email-opt-out] verify_jwt = false`.
  - `.env.example`: a comment block for `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET` (`supabase secrets set`).
    There are no `KEY=` lines.
- **Translation tooling** (beyond the description, approved in the plan):
  - `scripts/translate/prompts.mjs`'s `EMAIL_TRANSLATION_RULES` now describes both emails:
    - the invitation's audience;
    - the opt-out lines are plain text in a browser;
    - `{name}` is never inflected, and the inviter's gender is unknown;
    - the placeholder list gains `{name}`;
    - the six-digit and apostrophe rules are scoped to the sign-in email.
  - `backRules`/`compareRules`: "sign-in code email" became "emails".
  - Comment edits only in `translate.mjs` and `icu.mjs`; no validator logic changed.
- **Tests**
  - `scripts/email/render.test.ts`: 5 new cases.
  - `scripts/email/inviteEmail.test.ts` (new): 7 cases against the generated module. Importing it also brings it under
    `npm run typecheck`, although `tsconfig.json` excludes `supabase/functions`.

## Deviations and decisions beyond the description

1. **The generated module holds each locale's assembled `subject`, `html` and `text`, not loose blocks** (approved in
   the plan).
   - `render.mjs`'s `frame` is applied at build time, so `renderInviteEmail` only picks a locale and fills.
   - The templates keep `{name}`, `{email}` and `{optOutUrl}`. `inviteTemplates` throws if any other brace is left.
   - `toInviteText` throws on a literal `{`/`}`, on a placeholder its block does not carry, and on a tag without a
     link.
   - `inviteTemplates` throws on a missing or empty block. Found by a test: `parse(undefined)` did not throw.
2. **Auth comes before the body**, as `delete-account` and `callerOf` do. The description lists the body first. A
   malformed body from a signed-in caller is still `400 invalid_request`.
3. **`invalid_request` shows an Apple sentence in the app.** The app maps the code by name (`EDGE_FUNCTIONS` in
   `src/lib/serverMessages.ts`) to "Apple's sign-in code is missing. Try again."
   - Kept as described: the app always sends a well-formed body, so only direct callers get it.
   - **For step 4:** decide whether `invite-by-email`'s `invalid_request` needs its own app message, or another code.
4. **Answers the description leaves open:**
   - `invite-by-email` answers `500 {code:'unexpected'}` if the RPC returns no row (never seen).
   - `invite-email-opt-out`:
     - other methods get `405` with `Allow: GET, POST` (HEAD included, so a scanner's HEAD opts nobody out);
     - with no `INVITE_OPT_OUT_SECRET`, or when the upsert fails, it logs and answers `500` with the `invalid` line;
     - every answer carries `Cache-Control: no-store`.
5. **Small decisions:**
   - **Sanitising** strips `\p{Cc}` from the name and the address before the name is cut (40 code points + `…`).
     Format characters (`\p{Cf}`, such as bidi overrides) are not stripped; the description said control characters.
   - **HTML escaping** covers `& < > "` in the name and the address, and in the opt-out URL, where `&` becomes `&amp;`
     in the `href`.
   - **Logs:** `invite-by-email` logs `invite_by_email: <status>` as `delete-account` does. Every other line carries
     only `hash8`.
   - **A failed send** logs the transport's status and up to 500 characters of its body, with the address replaced
     (case-insensitive) by `<address>`. A thrown error is logged the same way.
   - **`role`** must be `reader`, `writer` or `owner`, and **`listId`** a uuid. `email` need only be a string: the RPC
     judges the address.
6. **The look** (the description gave no design):
   - task 27's frame;
   - a button in the email's own `#1c1c1e`, with white 16 px bold text, 12/20 padding and radius 8;
   - the opt-out, then the footer, in small grey print under the rule.

   In the plain-text part each link's URL sits on its own line under its text: the button, then the opt-out. The
   footer's link is the address itself.

## Facts found (checked, not assumed)

- **`config push` and `functions deploy` never send `[edge_runtime.secrets]`** (CLI 2.116.0, read from its source at
  tag `v2.116.0`):
  - the Go `UpdateRemoteConfig` (`apps/cli-go/pkg/config/updater.go`) calls Api, Db, Auth, Storage and Experimental
    only;
  - the TS CLI's `apps/cli/src/legacy/commands/config/push/SIDE_EFFECTS.md` lists postgrest, db, auth, storage and
    webhooks routes;
  - `functions/deploy/SIDE_EFFECTS.md` lists only `/functions` routes.

  So the literal local `MAILPIT_URL` cannot reach cloud. Cloud secrets come only from `supabase secrets set`. **Tell
  the user before step 5:** cloud needs `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET`, and `INVITE_LINK_BASE`
  stays unset there.
- **Mailpit v1.30.2** (`supabase_inbucket_shopping-list`, port 8025) accepts `POST /api/v1/send` with `Headers`. The
  message is stored `multipart/alternative`, with `List-Unsubscribe` and `List-Unsubscribe-Post` as sent. This was
  checked by a pre-flight post from the host, then deleted.
- **The edge runtime reaches Mailpit by container name.** Both are on `supabase_network_shopping-list`, and every send
  below went through it.
- **Inside the edge runtime, `SUPABASE_URL=http://kong:8000`**, so `INVITE_LINK_BASE` is needed locally.
- **`EdgeRuntime.waitUntil` works on the local runtime.** The client got `200` at 12:21:45.595Z, and Mailpit stored
  the email at 12:21:45.629Z.
- **`bytea` through PostgREST as `\x` + hex works for the upsert.** `encode(email_hash,'hex')` equals
  `shasum -a 256` of the address.
- **The service role has full grants on `email_opt_outs` and `invitation_email_log`** (Supabase's default privileges;
  step 1 revoked only `anon`/`authenticated`).
- **Mailpit's database lives in its container's `/tmp`** (`/api/v1/info`), so `supabase stop && start` empties it.
  Step 1's note "Mailpit keeps the sign-in mails" held only until the next restart.
- **Inserting into `public.lists` makes its `created_by` an owner** by trigger. Inserting a `list_members` owner row
  as well fails on the primary key (fixture only).
- **The first request after a restart takes ~1.1–1.2 s** (worker boot). After that, ~65–90 ms.

## Verification

**Fixture:**
- **Accounts:** `t47s3a/n/l/c/g/r@example.test`, made and signed in with GoTrue's admin `generate_link` (magiclink),
  then `POST /auth/v1/verify` (step 1's method). Each has a real session.
- **Names** (psql):
  - `T47 Sender`, `T47 Locale`, `T47 Capped`, `T47 Overall`, `T47 Revoked`;
  - for `n`, `<b>Ann & "Co"</b> Bartholomew Wiśniewska-Kowalczyk, the 3rd.` (60 characters).
- **Lists** `47300000-0000-0000-0000-0000000000{a1–a8,b1,c1,d1,e1,f1}`, named `T47S3 …`.
- **Step 1's 15 log rows were moved back 25 h** so the overall count started at 0.

**Calls:** every call went through `POST /functions/v1/invite-by-email` with the publishable/anon key and the
inviter's access token, as `supabase.functions.invoke` sends it.

| case | seen |
|---|---|
| invite `new1@example.test` (A) | `200 {"dailyCapReached":false}`. One Mailpit email: From `"ShoppingLoop" <no-reply@invite.shopping-loop.com>`, To `new1@…`, Subject `T47 Sender invited you to a shopping list on ShoppingLoop`, `multipart/alternative` (HTML 2247 B, text 727 B), the App Store link in both parts, `List-Unsubscribe: <http://127.0.0.1:54321/functions/v1/invite-email-opt-out?a=d52057e3…&s=…&l=en>`, `List-Unsubscribe-Post: List-Unsubscribe=One-Click`, no Reply-To. Runtime log: `invite_by_email: 200`, `invite-by-email d52057e3: sent through mailpit` |
| the opt-out link, opened in Playwright | page text `Done. ShoppingLoop won't send invitation emails to this address again.`; `200 text/plain; charset=utf-8`, `cache-control: no-store`; `email_opt_outs` holds `d52057e3…` (= SHA-256 of `new1@example.test`). A second GET was idempotent: one row. The console's one error was the browser's own `favicon.ico` 404 |
| re-invite `new1@…` to another list | `200 {"dailyCapReached":false}`; log row `emailed` f; still 1 email in Mailpit |
| one-click POST (`new2@…`, body `List-Unsubscribe=One-Click`) | `200` done line, `text/plain`; repeated `200`; the hash stored |
| tampered `s` (a character added; one changed); a valid `s` for another hash; `a=zz` | each `400` with `This link doesn't work. Open it again from the email, whole.` |
| HEAD / PUT on the link | `405`, `allow: GET, POST` |
| an existing account's address (`t47i`, `t47p`, `t47x`, `t47o`, `claimnew47`, `mixed47`) | `200 {"dailyCapReached":false}` every time; 0 emails to any of them; a `list_invitations` row with `invited_email` set |
| timing, existing vs fresh (see below) | the same single answer; medians 54.1 vs 59.4 ms, with overlapping middle halves |
| inviter named `<b>Ann & "Co"</b>…` (60 characters) | Subject `<b>Ann & "Co"</b> Bartholomew Wiśniewska… invited you…` (40 code points + `…`). HTML `&lt;b&gt;Ann &amp; &quot;Co&quot;&lt;/b&gt; Bartholomew Wiśniewska…` in the title, intro and safety lines, with no raw `<b>`. Text unescaped and cut. Screenshot: the tags show as text |
| inviter `locale` `pl`, then `xx` (admin `PUT /auth/v1/admin/users/:id`) | both get the English invitation, `<html lang="en">`, the link's `l=en`. Then a sign-in code for that `pl` account (`POST /auth/v1/otp`) arrived as `Twój kod logowania do ShoppingLoop`. `git diff otp-code.html` is empty, and `config.toml`'s subject lines have no diff |
| the 11th address in 24 h | it came up unplanned: A's 11th invite answered `400 {"code":"IE001","message":"you can invite 10 people by email a day"}` (also its 12th and 13th). The planned seeded run was not needed |
| per-address cap (3 emailed log rows for `cap3@…` at 1, 3 and 6 days) | `200 {"dailyCapReached":false}`; saved in `email_invitations`; `emailed` f; no email |
| overall cap (26 rows seeded to reach exactly 30 emailed in 24 h) | `overall-fresh@…` and `t47i@…` (existing): both `200 {"dailyCapReached":true}`, both saved, both `emailed` f, no email |
| revoked session (`POST /auth/v1/logout?scope=global`, then the old token) | `403 {"code":"42501","message":"this device has been signed out"}`, from `callerOf` (no `invite_by_email` log line); nothing written |
| malformed bodies: `not json`, empty, `null`, no role, `listId` `not-a-uuid`, role `admin`, `email` 42 | each `400 {"code":"invalid_request","message":"listId, email and role are required"}` |
| RPC refusals through the function | `a@b` gives `400 22023 that is not an email address`; not an owner gives `403 42501 only an owner…`; a binned list gives `500 P0002 this list is in the bin`; a repeat gives `400 22023 they have already been invited`. PostgREST's status and words, unchanged |
| publishable key only, through Kong | `401 {"code":"no_authorization","message":"This endpoint requires a valid Bearer token"}` (GoTrue's, through `callerOf`) |
| `MAILPIT_URL` commented out, then restart | `200 {"dailyCapReached":false}`; log row `emailed` t; runtime log `[Warning] invite-by-email 257d7e74: invite mail not configured, nothing sent`; nothing in Mailpit. Restored and restarted; the next invite was delivered |
| CORS, bypassing Kong (Node `fetch` from `supabase_studio_shopping-list` to `supabase_edge_runtime_shopping-list:8081`) | OPTIONS `200 ok` and a POST refused `400`, both with the function's own `access-control-allow-origin: *` and the allow-headers/-methods of `npm:@supabase/supabase-js@2.112.4/cors`. With no Authorization at all, the runtime's own `verify_jwt` gate answered `401 UNAUTHORIZED_NO_AUTH_HEADER` first. `invite-email-opt-out` sends no CORS headers |

**Timing (D2).**
- **Uncontrolled, existing then fresh in fixed order:** existing median 71.4 ms (n=14), fresh 79.2 ms (n=13). Each
  batch's first call was 160–193 ms.
- **The RPC alone over REST** (`/rest/v1/rpc/invite_by_email`, after its first call): fresh 24–30 ms, existing
  25–36 ms. No gap.
- **Controlled** (`timing.mjs`: 2 warm-ups, then 20 pairs in random order within each pair, both caps reset before
  every pair):

  | | median | middle half | range |
  |---|---|---|---|
  | existing account | 54.1 ms | 42.9–64.5 | 37.9–94.7 |
  | fresh address | 59.4 ms | 44.5–64.2 | 36.0–322.5 |

- **Before answering, the function does the same work for both:** `callerOf`, the RPC, then
  `waitUntil(sendIfEmailed(…))`, whose synchronous part (`serviceClient()` and the log read's start) runs either way.

**Email screenshots** (Mailpit's HTML view, `/view/<id>.html`; `.playwright-mcp/` is gitignored):
- `t47s3-invite-390.png` (390 wide);
- `t47s3-invite-desktop.png` (1000 wide; the 480 px column centred);
- `t47s3-invite-hostile-name-390.png`.

**Repo checks:**
- `npm run i18n:check` passes, including `PASS email: … inviteEmail.generated.ts match the catalog (sign-in in 20
  languages besides English, the invitation in 0)`.
- `npm run typecheck` passes.
- `npm test`: 53 of 54 suites, 1240 of 1241 tests. The one failure is the drift test in `serverMessages.test.ts`, on
  exactly `22023 that is not an email address` and `IE001 you can invite 10 people by email a day`. It has failed
  since step 1, and step 4 maps both.
- `git diff supabase/templates/otp-code.html` is empty, and `config.toml`'s two `subject` lines are unchanged.
- `npm run kb:audit`: 91 entries, **1 error**, which was expected: `edge-functions-local-dev-loop`'s `verify:`
  requires exactly one `[functions.*]` block, and there are now two. There are 4 "ground moved" warnings, from
  uncommitted `config.toml`/`.env.example`/`_shared/supabase.ts`.

## Problems hit

- `npx supabase` and `node` need `PATH=$HOME/.nvm/versions/node/v24.11.0/bin:…`. zsh did not word-split a
  `$P`-in-variable psql command, so a wrapper script `psql.sh` was used.
- The fixture's list ids first used non-hex suffixes, and the first insert also added owner rows the trigger already
  adds. Both were fixed in place; nothing was left behind.
- `sed` extraction of `List-Unsubscribe` from Mailpit's headers JSON failed (it is not the last key), so it is parsed
  with Node now.
- The first timing batch used one inviter for 13 calls and hit its own `IE001` at the 11th. That covered the cap case;
  further timing reset both caps before each pair.

## State left (local)

- **Accounts:**
  - `t47s3a/n/l/c/g/r@example.test`;
  - `r`'s sessions are revoked;
  - `l`'s `user_metadata.locale` is `pl`;
  - `n` carries the hostile 60-character name.
- **Lists:** `T47S3 a1–a8`, `b1`, `c1`, `d1`, `e1` and `f1`. `a6` is binned.
- **Invitations on them:** 51 `email_invitations` and 42 address `list_invitations`.
- **`email_opt_outs`:** 2 rows (`new1@`, `new2@example.test`).
- **`invitation_email_log`:** 108 rows, 7 emailed in the last 24 h.
  - All seeds (3 per-address and 26 overall) were deleted by id.
  - Step 1's 15 rows, and A's, C's and the timing inviter's rows, were moved back by 25 h, some more than once.
- **Mailpit** holds 2 invitations (`restored@`, `anna.kowalska@example.test`); the restarts emptied the rest.
- **The stack** is up with this step's config, and `MAILPIT_URL` is restored.

## For step 4

- Call `supabase.functions.invoke('invite-by-email', { body: { listId, email, role } })`. `role` must be one of the
  three `list_role` values, and `listId` a uuid.
- **Success:** `200 {"dailyCapReached": boolean}`.
- **Refusals:** PostgREST's status, `code` and `message`, unchanged. `P0002` arrives as HTTP 500.
- **Revoked session:** `403 42501`, `this device has been signed out`.
- **`invalid_request`** reaches only a malformed body, and the app currently shows Apple's sentence for that code
  (deviation 3).
- **Translation:** the `invite-*` messages are untranslated in all 20 languages, so the invitation is English
  everywhere. The approved translation run covers them under the updated `EMAIL_TRANSLATION_RULES`. After it, run
  `node scripts/build-email.mjs`: `INVITE_LOCALES` grows per language whose 10 messages and footer are complete.

## For step 5 (staging)

- **Secrets:** the owner sets `RESEND_INVITE_API_KEY` (restricted to `invite.shopping-loop.com`) and
  `INVITE_OPT_OUT_SECRET` with `supabase secrets set`. `INVITE_LINK_BASE` stays unset, so the link uses
  `SUPABASE_URL` (https, which RFC 8058 one-click needs).
- **`functions deploy`** carries `invite-email-opt-out`'s `verify_jwt = false` from `config.toml`.
- **Unchecked on cloud:** `EdgeRuntime.waitUntil` and Resend's handling of `headers`.

## KB candidates

| entry | change |
|---|---|
| edge-functions-local-dev-loop | Five functions now. `invite-email-opt-out` is the second with `verify_jwt = false`, the first reached from an email: its `verify:` count of `[functions.*]` blocks becomes 2, and the list of functions with CORS gains `invite-by-email`. `[edge_runtime.secrets]` now also holds **literal** local values (`MAILPIT_URL`, `INVITE_LINK_BASE`, `INVITE_OPT_OUT_SECRET`), not only `env()`. **Neither `config push` nor `functions deploy` sends that table** (CLI 2.116.0 source), so cloud secrets come only from `secrets set`. Mailpit's `POST /api/v1/send` (v1.30.2) is the local transport, reached as `http://supabase_inbucket_shopping-list:8025`. Inside the runtime `SUPABASE_URL` is `http://kong:8000`, which a browser cannot open. `EdgeRuntime.waitUntil` works locally (measured). The service role now also reads `invitation_email_log` and writes `email_opt_outs`. Direct to the runtime with no Authorization, the runtime's own gate answers `401 UNAUTHORIZED_NO_AUTH_HEADER` |
| otp-email-templates-carry-the-code, or a new entry | The email catalog carries **two emails**. `build-email.mjs` writes a third output, `supabase/functions/_shared/inviteEmail.generated.ts`, and `--check` covers it. **Completeness is per email:** an untranslated `invite-*` never sends a sign-in email back to English, and a language joins `INVITE_LOCALES` only when its 10 `invite-*` and `footer` are complete. The invitation is rendered by the function from the generated module, not by GoTrue: multipart HTML and text, `{name}`/`{email}`/`{optOutUrl}` filled in one pass, no Go template. Both emails share `render.mjs`'s `frame`. The six-digit and TOML-apostrophe rules stay the sign-in email's alone |
| new candidate | **`invite-by-email` gives the same answer whatever it sends, and sends in the background** (D2). Before answering it runs `callerOf` and the RPC, then `EdgeRuntime.waitUntil(sendIfEmailed(…))` for every success, so even the start of the log read is identical. The only thing reported is `dailyCapReached`, from the overall count. Reasons for no email (an account, a cap, an opt-out, no transport, no secret, a failed send) are silent to the caller, and logs carry `hash8` only, with transport bodies redacted. Timing was measured: medians 54 vs 59 ms with overlapping middle halves; the RPC alone shows no gap |
| new candidate, or within the one above | **The opt-out link is signed** (`_shared/optOut.ts`): HMAC-SHA256 of the hex hash under `INVITE_OPT_OUT_SECRET`, base64url, compared in constant time. Changing the secret breaks every link already sent. **No secret means no email:** an email whose opt-out cannot work never goes. GET and POST do the same, idempotently; HEAD and others get 405 |
| supabase-local-stack | **Mailpit's database is in its container's `/tmp`, so `supabase stop && start` empties it.** Every earlier email is gone after a restart |
| lingui-message-conventions / translation-workflow | `EMAIL_TRANSLATION_RULES` describes both emails and the `{name}` rule. Step 4's run is the first to translate `invite-*` |
