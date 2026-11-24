# Step 5 — The privacy pages, and staging

The user's requests and decisions D1–D10 are in [description-step-1.md](description-step-1.md).
Read that first. **This step needs step 4.**

This step puts the feature on **staging only**. Production goes out with the release that carries
step 4. This step's log ends with that release's checklist (below), and nothing here touches
production.

## 1. The public site — `site/free`

Follow [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md).

- **`privacy.md` and `pl/privacy.md`, kept in step.** Add a section on invitations by email. It
  says:
  - **what is stored:** the address an owner typed, who invited, the list and the role;
  - **why:** to deliver the invitation that owner asked for, and to let the address's owner find it
    when they sign up;
  - **for how long:** 30 days from sending. A claimed invitation becomes an ordinary one, which also
    ends 30 days from sending;
  - **the email:** one email at most per invitation, and never to an address that already has an
    account;
  - **the opt-out:** what the link does, and that an opt-out is kept as a one-way hash of the
    address, never deleted, so that it keeps working;
  - **the cap counters:** a hash of the address and who invited, kept 7 days;
  - **the processor:** Resend, if the page lists processors. Check how it lists Resend for sign-in
    codes, and match that.
- **The legal basis is the owner's to word.** Write it as a `[[TODO …]]` with a suggested wording.
  The build refuses a page with a `[[TODO` left in it, so preview with `npm run site:build -- --draft`.
- **`support.md`**, which is English only: add one `###` FAQ question, "Someone invited me by email.
  What now?". The answer covers signing in with the same address, Share My Email for Sign in with
  Apple, the 30 days, and the opt-out.
- Build with `--draft`, check the pages render, and leave the `[[TODO` for the owner. **Deploying the
  site is the owner's job**, and it must happen before the production rollout.

## 2. Owner prerequisites — before anything reaches staging

Agents do not do these
([edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md): agents never set
cloud secrets). Ask the owner, and wait.

1. **Resend:** add the domain `invite.shopping-loop.com`. Copy the DNS records Resend issues into
   Cloudflare, then press Verify in Resend. Resolving DNS is not verified: Resend's own check is
   ([cloud-auth-mail-goes-through-resend](../../kb/entries/cloud-auth-mail-goes-through-resend.md)).
2. **Resend:** create an API key whose sending access is restricted to `invite.shopping-loop.com`.
   It is separate from `RESEND_API_KEY`, which GoTrue uses from `mail.`, and from the Gmail key for
   `support@`.
3. **Staging secrets,** with the link pointing at staging:
   `npx supabase secrets set RESEND_INVITE_API_KEY=… INVITE_OPT_OUT_SECRET=<a long random value>`.
   Never set `MAILPIT_URL` or `INVITE_LINK_BASE` on cloud. There `SUPABASE_URL` is already the
   public URL.
4. If step 3's log found that `config push` carries `[edge_runtime.secrets]`, the owner decides how
   to keep the local values off cloud before any further push.

**Probe the new domain** with a send, as the cloud-auth-mail entry shows for `mail.`. The owner does
this, or an agent does it with the key given only for the probe and never written to a file. Send
from `no-reply@invite.shopping-loop.com` to the owner's address. `200` means verified, and `403`
means not yet.

## 3. Staging — `gvosanjceygakbubjfkv`, the CLI's link

Ask the user before each cloud write:

1. **The migrations:** `npx supabase db push`. Bare, it reaches staging. If the auto-mode classifier
   denies it, the owner runs it. Then `npx supabase migration list --linked` must show both files.
2. **The functions:** `npx supabase functions deploy invite-by-email` and
   `npx supabase functions deploy invite-email-opt-out`. Bare, both reach staging. Check that
   `invite-email-opt-out` was deployed with `verify_jwt` off: a request with no key at all must not
   get the gateway's 401.
3. **Probe** with `POST /functions/v1/invite-by-email` and only the publishable key. A 401 from
   `callerOf` means it is deployed, and a 404 `NOT_FOUND` means it is absent.

## 4. Verification on staging

- Point the web app at staging with `EXPO_PUBLIC_SUPABASE_TARGET` set in the shell, never in `.env`
  ([supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md)).
  Sign in as a staging account the owner names.
- Invite a **fresh** address the owner controls. A plus-address such as `owner+invite1@…` is a
  different string, so no account has it.
  - The email arrives in the owner's inbox, **not spam**.
  - Its headers show SPF and DKIM passing for `invite.shopping-loop.com`, and both
    `List-Unsubscribe` headers.
  - Its links work: the App Store, and the opt-out.
- The owner signs up on staging with that exact address, on the dev phone or on web. The invitation
  is waiting, and accepting it makes them a member.
- An existing staging account's address gets no email.
- Record what the owner reports. A step that waited on the owner is named as waiting, not as done.

## Out of this step

- **Production.** It goes in the release, as the checklist below.
- **An invitation to an `@privaterelay.appleid.com` address** bounces unless
  `invite.shopping-loop.com` is registered with Apple's Private Email Relay. Only someone with no
  account could be emailed at one, so this is accepted and not registered here.

## The release checklist (end the log with it)

For the owner, in order, when the release that carries step 4 ships:
1. Deploy the site with the privacy and support changes, the legal basis filled in.
2. Production secrets: `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET`, with `--project-ref
   squnmieznquwjqchhxrc`. The opt-out secret should differ from staging's.
3. `npx supabase db push --project-ref squnmieznquwjqchhxrc` (never `supabase link` to production).
4. `npx supabase functions deploy invite-by-email --project-ref squnmieznquwjqchhxrc`, and the same
   for `invite-email-opt-out`.
5. A probe invitation to a fresh owner address, through a store build or TestFlight on production.

## After this step

Write `implementation-log-step-5.md`, ending in **KB candidates**. Then run `/librarian deposit 47`.
After this deposit, the KB should describe the whole task.

## KB impact

| entry | change |
|---|---|
| support-address-and-mail-domains | a fourth mail domain role: `invite.` sends invitation emails only, with its own restricted Resend key; it shares the 100-a-day quota with sign-in codes and support |
| cloud-auth-mail-goes-through-resend | invitation mail does not go through GoTrue: the `invite-by-email` function sends it through Resend's API |
| edge-functions-local-dev-loop | the two new functions on staging, their secrets, and `verify_jwt` checked; production pending the release |
| site-pages-markdown-conventions | the privacy section on invitations by email, and the support FAQ question |
| scope-boundaries | the feature is on staging; production pending the release |
