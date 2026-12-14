# Step 5 — implementation log: the privacy pages, and staging

Done 2026-11-23 on top of `dc25b1b` (step 4). Staging (`gvosanjceygakbubjfkv`) now has the migrations and both
functions, and was checked with a real email. **Production is untouched.** **Nothing is committed.**

## User decisions (2026-11-23)

1. **The legal basis is the agent's wording.** The spec left it to the owner as a `[[TODO`; the owner said "Do this
   on your own". It was written as suggested: 6(1)(b) for the inviting owner, 6(1)(f) for the invited person, and
   6(1)(f) for the opt-outs and limit records.
2. **The invitation email links the Privacy Policy.** The owner asked for this after the agent raised that the email
   informs a non-user (GDPR Art. 14) and linked no policy.
3. **The sender is `no-reply@mail.shopping-loop.com`, not `invite.`. D4 changed.**
   - Resend's free plan allows 3 domains (resend.com/pricing, read 2026-11-23). The account already holds the root
     (support replies), `mail.` (sign-in codes) and `inbox.` (receiving, unused).
   - The owner was offered three options and chose `mail.`. The alternatives were swapping `inbox.` for `invite.`, or
     Resend Pro at $20 a month for 10 domains.
   - The accepted risk: invitation spam complaints now count against the sign-in codes' sender. D3's caps bound it.
4. **The local-only invitation values leave `config.toml`** (offered as an AskUserQuestion; the owner chose it over a
   checklist step). See Facts found 1.
5. **The staging writes `db push` and `functions deploy` (both functions) were approved** in one AskUserQuestion
   (multi-select, both ticked).
6. **Staging check addresses:**
   - the inviter is the owner's staging account, already signed in in the Playwright browser;
   - the fresh address, `<the owner's fresh address>`, was named by the owner;
   - for the existing-account case, the owner named their own signed-in address. That only gives
     `you already have this list`. So the case was run by inviting the fresh address again, to a second list, after it
     had signed up.

## What changed

| file | change |
|---|---|
| `site/free/privacy.md`, `site/free/pl/privacy.md` | **New paragraph "Invitations by email address"** after "Invitations, notifications and blocks". It covers:<ul><li>what is stored and why;</li><li>at most one email, never to an account;</li><li>the opt-out link; the opt-out kept as a one-way hash and never deleted;</li><li>the limit records (a hash and who invited) for 7 days;</li></ul>then its `Legal basis:` line (decision 1).<br>**Who can see:** an address invitation shows owners the address, not the display name; the email shows the inviter's display name, never the list's.<br>**Resend** "sends … invitation emails".<br>**Retention:**<ul><li>address invitations 30 days, a claimed one also 30 days from first sending;</li><li>limit records 7 days;</li><li>opt-outs kept for good;</li><li>Resend's 30-day records include invitation emails;</li><li>the account-deletion list gains the limit records ("no longer linked to your account").</li></ul>"Last updated" → `[[TODO: publication date]]` / `[[TODO: data publikacji]]`, as `ae9ac3b` had it. |
| `site/free/terms.md`, `site/free/pl/terms.md` | §2: invite "or anyone by their email address". Limits: "You can invite up to 10 email addresses a day." "Last updated" → `[[TODO`. Not in the spec. The memory rule "update site/free after tasks" covers terms too. |
| `site/free/support.md` | New `### Someone invited me by email. What now?`, after "Where are my invitations?". It covers:<ul><li>get the app from the App Store, linked, and sign in with the address the email went to;</li><li>**Notifications**, and the 30 days;</li><li>Sign in with Apple → **Share My Email**;</li><li>another address → ask for an invitation by display name;</li><li>the opt-out link.</li></ul>"How do I share a list?" gains typing an email address, and the 10-a-day cap per owner. |
| `supabase/templates/invite-email.messages.ts` | New message `invite-privacy`, `Privacy Policy`, after `invite-opt-out`. Its comment: the whole text is a link, use the document's usual name, as Account does. |
| `supabase/templates/locales/*/messages.po` | Extracted. **The 19 non-English `msgstr` were copied from each locale's app catalog**: `src/locales/<l>/messages.po`, msgid `Privacy Policy` (Account's link). The copy was by a scratch script that refuses anything but exactly one empty entry. `pseudo` stays empty, like every pseudo entry. **No model run, nothing spent.** All 20 stay complete, so `INVITE_LOCALES` keeps 20 languages besides English. |
| `scripts/email/render.mjs` | `INVITE_BLOCKS` gains `invite-privacy`, giving 11. `export function privacyUrl(locale)`: `pl` → `https://shopping-loop.com/pl/privacy`, else `/privacy`, the same map as `siteUrl`. `privacyLink` puts the whole text in a grey `<a>`. Small print is now `[opt-out, privacy, footer]`. The plain text has `Privacy Policy\n<url>` after the opt-out's URL. |
| `supabase/functions/_shared/inviteEmail.generated.ts` | Regenerated (`node scripts/build-email.mjs`). `otp-code.html` and `config.toml`'s subjects are unchanged. |
| `scripts/email/render.test.ts` | The English fixture gains `invite-privacy`. New assertions:<ul><li>the privacy paragraph sits between the opt-out and the footer, with its exact HTML;</li><li>the text has `{optOutUrl}\n\nPrivacy Policy\nhttps://shopping-loop.com/privacy\n\nThis email was sent`;</li><li>`pl` links `/pl/privacy`.</li></ul>`INVITE_BLOCKS` length 11. New test: `privacyUrl(l) === siteUrl('privacy', l)` for every `LOCALES` entry and for `xx`. |
| `scripts/email/inviteEmail.test.ts` | New test: every `INVITE_LOCALES` language's HTML and text carry `siteUrl('privacy', locale)`. |
| `supabase/functions/invite-by-email/index.ts` | `FROM.address` is `no-reply@mail.shopping-loop.com`, with a comment giving decision 3 and its risk. It reads `inviteSettings()` for the opt-out secret, the transport and the link base, no longer `Deno.env`. `transportOf(settings)` takes `{ mailpitUrl, resendKey }`. |
| `supabase/functions/_shared/inviteSettings.ts` (new) | `inviteSettings()`.<ul><li>**Local** (`SUPABASE_URL === 'http://kong:8000'`): Mailpit `http://supabase_inbucket_shopping-list:8025`, link base `http://127.0.0.1:54321`, opt-out secret `local-invite-opt-out-not-secret`, and no Resend key.</li><li>**Otherwise:** `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET` from the environment (empty → null), link base `SUPABASE_URL`, and no Mailpit. **Cloud never reads `MAILPIT_URL` or `INVITE_LINK_BASE`.**</li><li>Should the local URL ever change, local reads as cloud with no secrets: it sends nothing and logs it.</li></ul> |
| `supabase/functions/invite-email-opt-out/index.ts` | Its secret comes from `inviteSettings().optOutSecret`. |
| `supabase/functions/_shared/optOut.ts` | Comments only: the key and the link base come from `inviteSettings`. |
| `supabase/config.toml` | `[edge_runtime.secrets]` drops `MAILPIT_URL`, `INVITE_LINK_BASE` and `INVITE_OPT_OUT_SECRET`. Only the two Apple `env()` entries remain, under a new comment: `secrets set` uploads this table, so it may hold only `env()` values right on cloud too. |
| `.env.example` | `RESEND_INVITE_API_KEY`: a key restricted to `mail.shopping-loop.com`, separate from `RESEND_API_KEY` so either can be revoked alone. The functions' block: `secrets set` also uploads `[edge_runtime.secrets]`, the Apple pair from `.env` included; local values are in `inviteSettings.ts`. |

## Facts found

1. **`npx supabase secrets set` (CLI 2.116.0) also uploads `config.toml`'s `[edge_runtime.secrets]`, and its own
   `NAME=value` pairs win.**
   - Seen on staging after the owner set the two secrets: six secrets carried one `updated_at`,
     `2026-11-23T20:05:15.997–998Z`. They were `APPLE_SIGN_IN_KEY_ID`, `APPLE_SIGN_IN_PRIVATE_KEY`, `MAILPIT_URL`,
     `INVITE_LINK_BASE`, `INVITE_OPT_OUT_SECRET` and `RESEND_INVITE_API_KEY`.
   - Digest comparison:
     - `MAILPIT_URL` and `INVITE_LINK_BASE` equal the SHA-256 of the local `config.toml` literals;
     - `INVITE_OPT_OUT_SECRET` does not (the owner's value won);
     - both Apple digests are unchanged since 2026-10-20 (resolved from `.env`);
     - `RESEND_INVITE_API_KEY` is neither empty nor `.env`'s `RESEND_API_KEY`.
   - The mechanism is inferred from these digests and the single timestamp, not read in the CLI's source. `--help`
     does not mention it.
   - Step 3 read only `config push` and `functions deploy` in the source; that finding still stands.
   - Consequence before the fix: any `secrets set` without `INVITE_OPT_OUT_SECRET` would have replaced the real one with
     the public local literal. Opt-out links would then be forgeable, and every link sent would break.
2. **Two stray secrets remain on staging**, `MAILPIT_URL` and `INVITE_LINK_BASE`, still listed at the end of this step.
   - They are now inert, because the deployed code never reads them on cloud. The email received on staging carried
     `https://gvosanjceygakbubjfkv.supabase.co/…` as its link base.
   - Removing them is the owner's (agents do not change cloud secrets).
3. **Resend's free plan: 3 domains, 100 emails a day, 3,000 a month.** Received mail counts against the same quota.
   Pro is $20 a month for 10 domains.
4. **The Apple functions on staging went from version 2 to 3** between this step's start and its end. Only the
   two invitation functions were deployed by the agent (each v1). The bump coincides with the owner's `secrets set`.
   Unexplained, and harmless.
5. **Cloud facts first observed in this step** (all on staging):
   - **`EdgeRuntime.waitUntil` sends after the answer.** The app got 200, and the email followed.
   - **Resend passes `headers`.** `List-Unsubscribe` and `List-Unsubscribe-Post` both arrived.
   - **`invite-by-email` answers a browser on `http://localhost:8081`,** so CORS works on cloud.
   - **The return path** is `…@rsend.mail.shopping-loop.com`, via Amazon SES eu-west-1 (`54.240.3.9`).
6. **Gmail put the invitation in the Promotions tab** ("Лучшее", marked important). It is in the inbox, not spam.
7. **Node 24 imports the generated `.ts` module directly** (type stripping). That is how the Polish HTML was rendered
   for a look, with a `MODULE_TYPELESS_PACKAGE_JSON` warning only.

## Verification

### Site (`site/free`)
- `npm run site:build` refuses on exactly the placeholders. Six at first, four after decision 1: the four "Last updated"
  lines.
- `npm run site:build -- --draft` builds. `site/dist/support.html` has `id="someone-invited-me-by-email-what-now"`.
- A Playwright look at 390 wide:
  - the new privacy paragraph (EN, PL), the PL `[[TODO` while it existed, wholly inside `<mark>`, and the new FAQ;
  - `scrollWidth` 390 on every page;
  - shots in `.playwright-mcp/t47s5-privacy-en.png`, `-privacy-pl.png`, `-privacy-pl-todo.png` and `-support.png`.

### The email (local)
- **Jest:** `npx jest scripts/email` passed 24. `npm test` passed 55 suites and 1287 tests.
- `npm run typecheck`, `npm run i18n:check` (`invitation in 20`) and `node scripts/build-email.mjs` pass. Sign-in email
  files are unchanged.
- **Real sends through the local stack** (sign-in code from Mailpit, then `POST /functions/v1/invite-by-email` with
  the access token):

  | sent | what it showed |
  |---|---|
  | `maya3` → `t47s5-privacy@example.test`, Party T47 | Mailpit's text part: the opt-out URL, `Privacy Policy` / `https://shopping-loop.com/privacy`, then the footer |
  | the EN HTML, from Mailpit | rendered with Playwright: `Privacy Policy -> https://shopping-loop.com/privacy` |
  | the PL HTML, rendered from the generated module | `Polityka prywatności -> https://shopping-loop.com/pl/privacy` |

  Shots: `.playwright-mcp/t47s5-email-en.png`, `t47s5-email-pl.png`.
- **After the sender change:**
  - `t47s3g` → `t47s5-mail-from@example.test`;
  - Mailpit's From is `ShoppingLoop <no-reply@mail.shopping-loop.com>`.
- **After `inviteSettings` and `npx supabase stop && start`** (12 containers back):
  - the runtime's environment has no `MAILPIT_URL`, `INVITE_*` or `RESEND_*`, and `SUPABASE_URL=http://kong:8000`;
  - `t47s3g` → `t47s5-settings@example.test` gives `200 {"dailyCapReached":false}`, logged `sent through mailpit`;
  - the link base is `http://127.0.0.1:54321`;
  - opening its `List-Unsubscribe` URL answers `200` "Done…" and stores the hash;
  - the same URL with the signature altered answers `400`.

### Staging — cloud commands, in order
1. **`npx supabase db push --dry-run`**, before the owner's setup: would push exactly `20261122000000_invite_by_email.sql`
   and `20261122000001_purge_email_invitations_schedule.sql`.
2. **`npx supabase secrets list`** after the owner's setup: see Facts found 1.
3. **`npx supabase db push --yes`** (link checked: `gvosanjceygakbubjfkv`): applied both.
   `migration list --linked` shows `20261122000000` and `…000001` on remote.
4. **`npx supabase functions deploy invite-by-email`, then `… invite-email-opt-out`:** "Deployed Functions" each.
   `functions list`: `invite-by-email` `verify_jwt=true` v1, `invite-email-opt-out` `verify_jwt=false` v1.
5. **Probes:**

   | request | answer | means |
   |---|---|---|
   | `POST invite-by-email`, publishable key only | `401 {"code":"no_authorization",…}` | `callerOf`, so it is deployed |
   | `POST invite-by-email`, no key | `401 UNAUTHORIZED_NO_AUTH_HEADER` | the gateway, `verify_jwt` on |
   | `GET invite-email-opt-out`, no key, no params | `400` "This link doesn't work…" | the function itself, `verify_jwt` off |
   | the same with a valid-shaped hash, `s=forged`, `l=pl` | `400` in Polish | the secret is set: unset gives `500` |

### Staging — the real email (web on staging, the owner's reports)
- **The app:** `EXPO_PUBLIC_SUPABASE_TARGET=cloud npx expo start --web --clear` (`.env` untouched). The `STAGING` pill
  showed.
  - The Playwright browser was already signed in as the owner's staging account.
  - The Metro task died when the previous session ended, and was restarted the same way.
- **The fresh address:**
  - In "Staging list", Sharing → `<the owner's fresh address>` → the address row → Reader → Invite.
  - *Invited* shows `<the owner's fresh address>`, "Invited just now", Reader. No error and no cap note.
  - Shot: `.playwright-mcp/t47s5-staging-invited.png`.
- **The owner's inbox report:**
  - it arrived in the inbox's **Promotions** tab, not spam;
  - **SPF pass** (54.240.3.9), **DKIM pass** `d=mail.shopping-loop.com` `s=resend` (and `amazonses.com`), **DMARC
    pass** `p=NONE`, header.from `shopping-loop.com`;
  - `List-Unsubscribe: <https://gvosanjceygakbubjfkv.supabase.co/functions/v1/invite-email-opt-out?a=…&s=…&l=en>` and
    `List-Unsubscribe-Post: List-Unsubscribe=One-Click`;
  - `From: ShoppingLoop <no-reply@mail.shopping-loop.com>`, with no Reply-To;
  - `multipart/alternative`, English (the inviter's locale), the Privacy Policy line in both parts.
  - **The links (App Store, Privacy Policy) were asked about, and the owner did not answer about them.** They are
    unconfirmed by the owner; both URLs are as tested locally.
    - *Note added later on 2026-11-23, at the owner's request:* the owner then confirmed that "Get ShoppingLoop" and
      "Privacy Policy" in the staging email open the right pages.
- **The claim:**
  - The owner signed up in their own browser at `http://localhost:8081` (staging) as exactly `<the owner's fresh address>`, name
    "John Smith".
  - The invitation was under the bell, and was accepted.
  - The inviter's Sharing then showed John Smith under *People with access* and nothing under *Invited*. Shot:
    `t47s5-staging-member.png`.
- **The existing account:**
  - A new list, "Staging list 2", invited `<the owner's fresh address>` again.
  - *Invited* shows the address, not "John Smith" (D2). Shot: `t47s5-staging-existing.png`.
  - Owner: **no second email arrived**, and the invitation showed under John Smith's bell.
- **The opt-out:** the owner opened "Stop them for this address" from the first email and got "Done…", so the
  address's hash is in staging's `email_opt_outs`.

### Repo checks at the end
- `npm run kb:audit` has 2 errors, both facts changed by this step:
  - **`support-address-and-mail-domains`:** its `verify:` greps `address: 'no-reply@invite.shopping-loop.com'`;
  - **`edge-functions-local-dev-loop`:** it greps `MAILPIT_URL = "http://supabase_inbucket_shopping-list:8025"` in
    `config.toml`.
- Six "ground moved" warnings come from the uncommitted files.

## Problems hit

- **Resend refused a fourth domain on the free plan.** That forced decision 3.
- **The owner's `secrets set` uploaded the local table** (Facts found 1). That forced decision 4.
- **`node` is not on the agent shell's PATH without `source ~/.nvm/nvm.sh`**, as the KB says. One script failed with
  `command not found` until sourced.
- **A malformed `python3 -c` pipeline hung** reading stdin twice. It was stopped and rewritten.
- **The staging Metro task stopped** when the previous session's process exited. It was restarted.

## State left

**Staging:**
- **The backend:** migrations `20261122000000`/`…000001` applied. `invite-by-email` v1 and `invite-email-opt-out` v1
  are deployed, with the `mail.` sender and `inviteSettings`.
- **Secrets:**
  - `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET`, both the owner's;
  - **`MAILPIT_URL` and `INVITE_LINK_BASE`, inert and still to be unset by the owner.**
- **Test data:**
  - account `<the owner's fresh address>` ("John Smith"), a Reader of "Staging list";
  - the list "Staging list 2", which the owner owns, and its invitation, which John Smith answered;
  - that address's hash in `email_opt_outs`;
  - all of it stays as throwaway staging data.

**Local:**
- The stack was restarted with `stop && start`: every row kept, and Mailpit emptied at that point.
- New `email_invitations`:
  - `t47s5-privacy@example.test` (maya3, Party T47);
  - `t47s5-mail-from@` and `t47s5-settings@` (t47s3g, list `47300000-…-0000000000e1`).
- `t47s5-settings@`'s hash is in `email_opt_outs`.
- maya3 used 9 of 10 address invitations in the 24 h before about 19:45 UTC.
- 8081 is free, and no background task is left.

**Owner, outstanding:** the four "Last updated" `[[TODO`s, and the release checklist below.

## Notes for the owner

- **The site is live,** so the privacy change must be published before the feature reaches production. The policy
  promises to tell users first. The terms promise **14 days' notice** by email or in the app.
- **App Store Connect privacy answers:** the app now sends email addresses of other people, typed by users, to the
  server and stores them. Whether that changes the declared data types is the owner's call.
- **A non-user's rights requests:** the privacy page ties requests to an account's address, and an invited person may
  have none. Left as it is; the owner's call.
- **Gmail's Promotions tab** is likely for every invitation. The one-click unsubscribe header (D8) and the button are
  typical triggers. Not changed.

## Release checklist (production, `squnmieznquwjqchhxrc`) — for the owner, in order

1. **Publish the site.**
   - Fill the four "Last updated" dates.
   - `npm run site:build` must pass.
   - Deploy, with the notice above (privacy first, terms 14 days ahead).
2. **The Resend key.**
   - Reuse staging's key, or create another restricted to `mail.shopping-loop.com`. A separate key can be revoked per
     project.
   - **The opt-out secret must differ from staging's.**
3. **Production secrets:** `npx supabase secrets set --project-ref squnmieznquwjqchhxrc RESEND_INVITE_API_KEY=…
   INVITE_OPT_OUT_SECRET=<new random>`.
   - **This also uploads `APPLE_SIGN_IN_KEY_ID` and `APPLE_SIGN_IN_PRIVATE_KEY` from `.env`** (Facts found 1). That is
     right only if `.env` holds the key production uses. Compare `secrets list --project-ref squnmieznquwjqchhxrc`
     digests before and after.
   - Never `MAILPIT_URL` or `INVITE_LINK_BASE`: nothing reads them on cloud now.
4. **`npx supabase db push --project-ref squnmieznquwjqchhxrc`.** Never `supabase link` to production.
5. **Deploy both functions:**
   - `npx supabase functions deploy invite-by-email --project-ref squnmieznquwjqchhxrc`, and the same for
     `invite-email-opt-out`;
   - `functions list --project-ref …` must show `verify_jwt` true and false;
   - probe as in Verification, staging step 5.
6. **Steps 3–5 land before the store build carrying step 4 reaches users,** because its Sharing calls
   `invite-by-email`, which is a 404 until deployed.
7. **Probe through a store build** (TestFlight builds use staging): invite a fresh owner address. Then check the inbox,
   the SPF, DKIM and DMARC lines, and the links, as above.
8. **Staging tidy-up, any time:** `npx supabase secrets unset MAILPIT_URL INVITE_LINK_BASE`.

## KB candidates

The description's table, corrected to what was done, then what it missed. After this deposit the KB should describe the
whole task.

| entry | change |
|---|---|
| support-address-and-mail-domains | **Its `verify:` fails (fact changed).**<ul><li>There is no `invite.` domain. Invitations go from `"ShoppingLoop" <no-reply@mail.shopping-loop.com>`, sent through Resend's API by `invite-by-email`, with its own key `RESEND_INVITE_API_KEY`, restricted to `mail.` and separate from GoTrue's.</li><li>`mail.` now has two roles, sign-in codes and invitations, sharing one sender reputation and the 100-a-day quota with support replies.</li><li>Resend's free plan holds 3 domains, all used (root, `mail.`, `inbox.`). A fourth means removing `inbox.` (unused) or Pro.</li><li>Point the `verify:` at `address: 'no-reply@mail.shopping-loop.com'`.</li></ul> |
| cloud-auth-mail-goes-through-resend | Invitation mail does not go through GoTrue: the function sends it through Resend's API, from the same `mail.` domain. Seen on staging 2026-11-23: SPF, DKIM (`d=mail.shopping-loop.com`, `s=resend`) and DMARC pass; return path `rsend.mail.shopping-loop.com` via SES eu-west-1; Gmail files it under Promotions, not spam. |
| edge-functions-local-dev-loop | **Its `verify:` fails (fact changed).**<ul><li>**`secrets set` uploads `[edge_runtime.secrets]` too**, the given pairs winning (seen on staging, inferred from digests). So that table holds only `env()` values right on cloud: the Apple pair.</li><li>The invitation's local values live in `supabase/functions/_shared/inviteSettings.ts`, chosen when `SUPABASE_URL === 'http://kong:8000'`. Cloud reads only `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET`.</li><li>Replace the `MAILPIT_URL` grep with `! grep -q MAILPIT_URL supabase/config.toml` and a grep of `inviteSettings.ts` for the kong check.</li><li>Both invitation functions are on staging (`verify_jwt` true and false, probed). `EdgeRuntime.waitUntil` and cloud CORS are verified there. Production is pending the release.</li><li>Staging still holds inert `MAILPIT_URL` and `INVITE_LINK_BASE` until the owner unsets them.</li></ul> |
| site-pages-markdown-conventions | The privacy pages' "Invitations by email address" paragraph, with its legal basis written; Support's new FAQ question; the terms' 10-a-day limit. The four "Last updated" `[[TODO`s are the owner's. **A second hand-written map of the Privacy Policy, `privacyUrl` in `scripts/email/render.mjs`**, is held to `siteUrl` by `render.test.ts`, so a new site language changes both. |
| otp-email-templates-carry-the-code | The invitation has 11 blocks: `invite-privacy` ("Privacy Policy") is small print between the opt-out and the footer, linking `privacyUrl(locale)` in HTML and on its own line in the text. Its translations were copied from the app's Account `Privacy Policy`, not by a model run. |
| scope-boundaries | The feature is on staging (migrations and both functions, 2026-11-23); production is pending the release that carries step 4. |
| invite-by-email-hides-its-send-decision | Seen on staging: a fresh address got one email; the same address, once it had an account, got an in-app invitation and no email; *Invited* showed the address in both. |
| translation-workflow | Possible: a message whose English matches an already-translated app message can take its translations by copy, at no cost. Done once, for `invite-privacy`. |
