# Suggestion — inviting someone by email, including someone with no account

**Status:** proposal, not an approved step. Written at the owner's request on 2026-11-22.

**Date:** 2026-11-22, written against commit `f6a29c4` on `main`.

**Goal.** An owner wants someone on a list who is not in the app yet, and knows their email
address.

**Scope.** Options 2–4 cross a line [scope-boundaries](../kb/entries/scope-boundaries.md) keeps
out: "inviting someone with no account". Option 1 stores nothing and sends nothing, so whether it
crosses that line is the owner's call, as [first-stranger-download.md](first-stranger-download.md)
§5 already says. Nothing here is scope until a task description promotes it
([suggestions-are-proposals](../kb/entries/suggestions-are-proposals.md)).

## Now

- **Inviting goes by name only.**
  - The path: `SharingScreen` ([src/screens/SharingScreen.tsx](../../src/screens/SharingScreen.tsx))
    → `UserAutocomplete` ([src/components/UserAutocomplete.tsx](../../src/components/UserAutocomplete.tsx))
    → `search_users_by_name(p_query, p_list_id)`.
  - The search returns named accounts only, at most 5 rows. It leaves out the caller, the list's
    members and its pending invitees.
  - `invite_to_list(p_list_id, p_user_id, p_role)` takes the id the search resolved
    ([20261008000000_invitations.sql](../../supabase/migrations/20261008000000_invitations.sql)).
  - When nobody matches, `UserAutocomplete` shows nothing.
- **From the invitation on, it is task 28's flow.**
  - A `list_invitations` row plus a `list_invitation` notification.
  - The invitee gets the bell and the Notifications screen, with Accept / Decline / Block, and the
    inviter hears the answer.
  - Any owner may withdraw (`withdraw_invitation`).
  - `purge_notifications` deletes invitations and notifications 30 days after `created_at`.
  - Membership limits are met at accept (`LM001`/`LM002`), not at invite.
- **An email is never searchable, and no screen shows it before membership.** `public.users.email`
  mirrors `auth.users.email` through `handle_new_user`
  ([20260830000000_users.sql](../../supabase/migrations/20260830000000_users.sql), trigger
  `on_auth_user_created`, `after insert or update of email`). Only `list_members_of` returns it, to
  co-members.
- **An email account is created when its first code is requested, not when the code is verified.**
  - `requestCode` in `SessionContext` ([src/state/SessionContext.tsx](../../src/state/SessionContext.tsx))
    calls `signInWithOtp` with `shouldCreateUser: true`.
  - Its `data` becomes the new account's `user_metadata` before the email renders, so
    `handle_new_user` fires at request time.
  - Apple and Google create the account at the first sign-in, with the provider's address.
- **Apple's Hide My Email** gives the account an `…@privaterelay.appleid.com` address
  (`isRelayAddress` in [src/screens/AccountScreen.tsx](../../src/screens/AccountScreen.tsx)). Apple
  never tells the app the real address.
- **Mail.**
  - Supabase auth mail leaves through Resend SMTP from `no-reply@mail.shopping-loop.com`
    ([cloud-auth-mail-goes-through-resend](../kb/entries/cloud-auth-mail-goes-through-resend.md)).
  - Both remotes push the same `RESEND_API_KEY`. Resend's free plan is 100 emails a day, shared by
    every sign-in code and the support replies
    ([support-address-and-mail-domains](../kb/entries/support-address-and-mail-domains.md)).
  - GoTrue's own cap is `email_sent = 30` an hour on both remotes (`supabase/config.toml`).
  - The only email template is the sign-in code. `scripts/build-email.mjs` builds it per language,
    and `.Data.locale` (saved by `useAccountLocale`) chooses among them. `config.toml` has no
    `invite` template.
- **Privileged server code is an Edge Function**, and `supabase/functions/delete-account` is the
  pattern:
  - `verify_jwt` on;
  - `callerOf(request)` from `_shared/supabase.ts`;
  - the RPC runs with the caller's own token;
  - CORS headers for the web app.
- **Links.**
  - The app has only the custom scheme `shopping-list` (`app.json`): no `associatedDomains` and no
    Android `intentFilters`.
  - The site is static. `scripts/build-site.mjs` builds it from `site/free` markdown, and it is
    uploaded to Cloudflare Pages.
  - The store link is `https://apps.apple.com/app/id6818991409` (`site/free/index.md`). No Android
    store link exists anywhere.
- **The database sets no upper length limit** on `lists.name` or `users.name`. That matters to any
  option that puts them in an email.

## The four options at a glance

| | 1. Send the app link | 2. Email invitation, claimed at sign-up | 3. Supabase's built-in invite | 4. Invite link |
|---|---|---|---|---|
| The friend gets onto the list | later, once the owner invites them by name | an invitation is waiting at sign-up, if the address matches | the same, if the address matches | by opening the link while signed in |
| The server sends mail | no | yes, Resend API | yes, GoTrue SMTP | no |
| A non-user's address is stored | no | yes, at most 30 days | yes, as an account | no |
| Schema | none | 1 table, 1 column, RPCs, a trigger | none, plus a purge | 1 table, 3 RPCs |
| Native build | no | no | no | yes |
| Relative size | smallest | about task 28 | medium, with debts | largest |
| Recommended | yes, first | yes, when a real invite is wanted | no | later, if at all |

**Every option** needs:
- a mockup in `ai/ux/source/` before building
  ([phone-is-the-product](../kb/entries/phone-is-the-product.md));
- new Lingui messages, and so a paid translation run on the owner's go-ahead
  ([lingui-message-conventions](../kb/entries/lingui-message-conventions.md));
- a store release.

The client side of Options 1 and 2 is JavaScript only, so an EAS update could carry it if
[ota-updates.md](ota-updates.md) is approved. Option 4 cannot.

## Option 1 — "Send app link": the share sheet, nothing stored

**What the owner sees.**
- When the name search on Sharing finds nobody, a row says, for example, "Not on ShoppingLoop yet?
  Send them the app".
- It opens the system share sheet with a short message and a link, sent from the owner's own phone
  by Mail, Messages, WhatsApp or anything else.
- The friend installs the app and picks a name. The owner then invites them by name, as today.
- Whether the button also stays visible outside the empty state is the owner's call.

**How.**
- `Share.share({ message })` from React Native, as Account's `Share` button beside a relay address
  already does (`AccountScreen`, the relay branch's `PillButton`). Putting the link inside
  `message` works on both platforms.
- On web, react-native-web uses the Web Share API. A desktop browser without it rejects, and the
  press does nothing, as Account's does.
- **Which link** is the owner's call:
  - `https://shopping-loop.com` serves Android and web friends too, and can change without a
    release;
  - an App Store campaign link (`ct=share-sheet`, as in
    [first-stranger-download.md](first-stranger-download.md) §1) makes these downloads countable,
    but serves only iPhone friends.
- One message for the sheet text with the link as a placeholder, plus the row's label.

**Costs.** No server change, and no privacy-page change, because the app sends and stores nothing.

**Limits.**
- It takes two steps, and the second depends on the friend choosing a name the owner recognises.
- It is not "by email" in the strict sense, though Mail is one of the sheet's choices.

**Supersedes** [first-stranger-download.md](first-stranger-download.md) §5, which proposes the same
button.

## Option 2 — an email invitation, claimed when the account appears

**What the owner sees.**
- Typing something that parses as an email address into the Sharing search offers an
  "Invite <address>" row beside any name matches. Names have no character-set constraint, so a name
  may contain `@`.
- Pressing it invites at the role in the header picker, exactly as a name does.
- The Invited section shows the typed address and "Invited", whether or not an account has that
  address.

**What the friend sees.**
- One email: "<inviter's name> invited you to a shopping list on ShoppingLoop. Get the app and sign
  in with <this address> to answer.", with the link.
- After signing up, an ordinary invitation on the Notifications screen.

### Data

- **New table `email_invitations`.** This is the `list_invites` that scope-boundaries names.
  - Columns: `id`; `list_id → lists on delete cascade`; `inviter_id → auth.users on delete
    cascade`; `email text` (stored trimmed and lowercased); `role`; `created_at`.
  - Unique `(list_id, email)`. It is how "already invited" is refused, through
    `on conflict do nothing`, as `invite_to_list` does, never by raising `23505` (task 28's rule).
  - An index on `email` for the claim.
  - RLS on and every client grant revoked, like `list_invitations`.
  - The same `notify_list_members` trigger as `list_invitations`, so every owner's Invited section
    refreshes.
- **New nullable column `list_invitations.invited_email`**, set on every invitation that came from
  an address, whether it went to an existing account straight away or was claimed later.
  - `pending_invitations_of` returns it, and the Invited row shows it in place of the name.
  - Showing the name would tell the inviter that the address has an account. No screen reveals that
    today.
- **An index on `public.users (lower(email))`** for the existing-account lookup. Local may hold 1M
  load-test users ([supabase-local-stack](../kb/entries/supabase-local-stack.md)). Compare
  lowercased on both sides: whether GoTrue already stores addresses lowercased is unchecked.

### Writes

- **`invite_by_email(p_list_id, p_email, p_role)`.**
  - It has `invite_to_list`'s guard and refusals: the session check first
    ([session-still-valid-guards-writes](../kb/entries/session-still-valid-guards-writes.md)), owner
    only, list not in the bin, and the caller's own address refused with "you already have this
    list". It adds an address-format check and the caps below.
  - If **the address has an account**, it runs `invite_to_list`'s insert with `invited_email` set,
    block handling included. An inviter that account blocks gets a suppressed invitation, as today.
  - If **no account has it**, it inserts into `email_invitations`.
  - It returns whether to send mail: not when the invitation is suppressed, and not when the address
    opted out.
- **The claim, when the account appears.**
  - A new `after insert on auth.users` trigger. Postgres fires same-event triggers in name order, so
    name it to fire after `on_auth_user_created`.
  - For each `email_invitations` row with the new account's address, it inserts the
    `list_invitations` row with its notification, then deletes the email row.
  - It keeps the original `created_at`, so the 30 days run from sending.
  - The block check finds nothing for a brand-new account, so it is an ordinary invitation.
  - It fires when the code is requested, before it is verified (see Now). That is safe: answering
    needs a session for that address, which only the address's owner can get.
- **Withdraw.** `withdraw_invitation` gets an email-row twin, or accepts either id. An email already
  sent stays sent.
- **Purge.** `purge_notifications` also deletes `email_invitations` older than 30 days, and returns
  that count too.
- **Account deletion** needs no change: the cascades take both the inviter's side and the list's.
- **Synchronous and online only**, like every invitation write
  ([writes-retry-from-an-outbox](../kb/entries/writes-retry-from-an-outbox.md)). `SharingScreen`
  already checks the revoked-session flag inline
  ([session-revoked-write-redirects](../kb/entries/session-revoked-write-redirects.md)).

### Sending

- **A new Edge Function, `invite-by-email`**, built like `delete-account`:
  - it calls `invite_by_email` with the caller's own token;
  - only if the RPC says so, it sends with `POST https://api.resend.com/emails`;
  - `RESEND_API_KEY` is a function secret (`supabase secrets set`), staging first.
- **The From address is `no-reply@mail.shopping-loop.com`.** Only a verified domain works; any other
  From gets `403`. There is no Reply-To, so the recipient never sees the inviter's address.
- **The template** is a second catalog-built email beside the sign-in code.
  `scripts/build-email.mjs` and `scripts/email/render.mjs` render it per language.
  - The language is the inviter's saved `user_metadata.locale`, on the guess that friends share one.
  - English-only is the cheap alternative.
- **User-typed text in the mail.**
  - The inviter's name is required, and the list's name is optional.
  - Neither has a database upper limit, so truncate both and HTML-escape both.
  - Mail clients turn a URL into a link, so a list named like a URL makes the email a spam carrier.
    Recommended: leave the list's name out ("invited you to a shopping list").

### Abuse and quota — the part that needs the owner's numbers

- **Per inviter:** at most N addresses a day, counting `email_invitations` plus `list_invitations`
  with `invited_email` from the last 24 hours. Concurrent overshoot is accepted, as with the list
  limits (scope-boundaries, task 23).
- **Per address:** one pending invitation per list, from the unique index. At most M emails to one
  address a week, across all inviters.
- **Global:** per-inviter caps do not bound the total, and Resend's 100 a day also carries sign-in
  codes. A sign-in code that never arrives costs more than an invitation that never arrives. Either:
  - a global daily cap on invitation mail, well under 100; or
  - a paid Resend plan.
- **Reputation.** This mail goes to people who never asked for it. Spam reports against it hurt
  `mail.`'s reputation, which the sign-in code shares. A separate verified sending subdomain (for
  example `invite.shopping-loop.com`) keeps the two apart. It means DNS records in Cloudflare and a
  domain in Resend, both the owner's dashboards.
- **Opt-out.** A recipient with no account has no Block.
  - Each email carries a "don't email me again" link and a `List-Unsubscribe` header.
  - Both point at a second function (`verify_jwt = false`) that takes a signed token.
  - The function records a hash of the address in `email_opt_outs`.
  - Later invitations to that address are still stored and claimable, but send no mail. As with
    Block (task 28's D2), the inviter sees "Invited" either way.

### When the address does not match

The claim matches the exact address. It misses when the friend signs up:
- with Apple's Hide My Email;
- with a Google account under another address;
- with another spelling of the same inbox, such as `a.b@gmail.com` for `ab@gmail.com`. No address
  normalisation is proposed.

Nothing fails, so nobody is told. The friend's Notifications screen is empty, and the inviter's row
stays "Invited" until it expires. **The app cannot tell a mismatch from "not signed up yet"**, so no
fallback can fire automatically. Cheapest mitigations first:

1. The email names the address to sign in with. For Sign in with Apple, it says to choose Share My
   Email, though even that can be an Apple ID under another address.
2. After a few days still "Invited", the row adds: "Not joined yet? If they used another address,
   find them by name." The rescue is the name search that exists today.
3. Option 1's "Send app link" beside "Invite by email", for a friend whose address the owner is not
   sure of, or who will likely sign in with Apple.
4. A claim code in the email, typed in after sign-in. It catches every mismatch, but adds a screen,
   messages and protection against guessed codes. Not proposed.

### Privacy and costs

- **Privacy.** A non-user's address is stored for at most 30 days and mailed once.
  `site/free/privacy.md` and `site/free/pl/privacy.md` must say what is stored, why, for how long,
  and how to opt out. The legal basis is the owner's to word.
- **Costs:**
  - one migration;
  - two Edge Functions;
  - an email catalog and its translation run;
  - Sharing screen changes and their mockups: the address row, the Invited row, the refusals, the
    hint;
  - the site pages, EN and PL;
  - the Resend and DNS setup, by the owner.
- **Order.** Staging first, as for every backend change.

## Option 3 — Supabase's built-in invite (`auth.admin.inviteUserByEmail`)

**How it would work.**
- An Edge Function with the service-role client calls
  `inviteUserByEmail(address, { data: { locale } })`.
- GoTrue creates the account at once, and `handle_new_user` mints a `public.users` row with no name.
  GoTrue then sends its `invite` template through the same SMTP as sign-in codes.
- The function calls `invite_to_list` as the caller with the new id, and task 28 does the rest.
- The friend later requests a code for that address and lands in that account. Whether an invited,
  unconfirmed account can sign in by code without its invite link is unchecked.

**Why it is not recommended.**
- **An account nobody asked for.**
  - It exists from the moment of the invitation: in `auth.users`, in the `accounts` count
    ([measuring-usage.md](../marketing/measuring-usage.md)), and in the privacy pages.
  - Unused ones need a new purge, through the auth admin API, for accounts never signed in to and
    invited more than 30 days ago. Such an account owns no list, so deleting it leaves no ownerless
    list.
- **An existing address.** GoTrue refuses an address that already has an account. The function must
  catch that, look the id up and invite it, without telling the inviter which case happened.
- **Shared caps.**
  - Invite mail counts against Resend's 100 a day, as in Option 2.
  - It may also count against GoTrue's `email_sent = 30` an hour, which gates sign-in codes; whether
    admin invites count is unchecked. If they do, 30 invitations in an hour stop every sign-in for
    the rest of that hour.
- **The template.** `config.toml` has no `invite` template. The default sends a confirmation link
  that opens a browser, while the app signs in by code. It needs a catalog-built template, like
  Option 2's, anyway.
- **A mismatch is worse.** A friend who signs in with Hide My Email gets a second account, and the
  invited one lingers until the purge.
- **It saves little.** It saves only the `email_invitations` table and the claim trigger, and it
  still needs every abuse control of Option 2.

## Option 4 — an invite link

**What the owner sees.**
- Sharing → "Invite with a link" opens the share sheet with
  `https://shopping-loop.com/invite/<token>`.
- Mail is one of the sheet's choices, so this covers "by email" without the server sending
  anything.

**What the friend sees.**
- **App installed:** the link opens the app, as a universal link. After sign-in and the name gate,
  the app asks "Join <list> as <role>?".
- **Not installed:** the site's `/invite/…` page, with "Get the app" and, once installed,
  "Open in ShoppingLoop".

**Data.**
- Table `invite_links`:
  - `token_hash`: a hash, never the token itself;
  - `list_id`, `role`, `created_by`, `created_at`;
  - `expires_at`, 30 days after creation;
  - `revoked_at`.
- `create_invite_link(p_list_id, p_role)`: owner only. It returns the token once.
- `revoke_invite_link`.
- **`redeem_invite_link(p_token)`**, for a signed-in caller.
  - It checks the link is unrevoked and unexpired, its list is live, and its creator still owns the
    list.
  - In one transaction it inserts an invitation from the creator and accepts it through
    `accept_invitation`'s path. So the limits apply, and the creator gets `invitation_accepted`.
  - Redeeming is the consent, so task 28's D1 (nobody joins without accepting) still holds.

**Decisions.**
- Single-use (safest: a forwarded link is already spent) or reusable until it expires (a
  household).
- Whether owners see and revoke live links on Sharing.
- Whether redeeming should instead leave a pending invitation on Notifications.

**Native and site work — why it is the largest.**
- `ios.associatedDomains: ["applinks:shopping-loop.com"]` and Android `intentFilters` with
  `autoVerify` in `app.json`. Both are native:
  - a prebuild;
  - a new dev client, the iOS one built by the owner
    ([native-build-toolchain](../kb/entries/native-build-toolchain.md));
  - a store release.
- The site serves two files:
  - `/.well-known/apple-app-site-association`: JSON with no extension, its content type set in a
    Cloudflare Pages `_headers` file;
  - `/.well-known/assetlinks.json`: the Android signing certificate's SHA-256.
- The site also needs an `/invite/*` page: a Pages `_redirects` rewrite to one static page that
  reads the token in the browser. `build-site.mjs` builds only markdown pages today, so it has to
  copy all of these.
- The page's "Open in ShoppingLoop" button must use `shopping-list://invite/<token>`. iOS opens a
  universal link tapped on a page of its own domain in Safari, not in the app.
- React Navigation needs a linking config for the route.
- The token must survive the sign-in and name gates; `AuthState` stays `loading` until it knows
  ([restored-session-state-waits-for-evidence](../kb/entries/restored-session-state-waits-for-evidence.md)).
- **No deferred deep link.** iOS forgets the link across the install, so a new user taps it again
  afterwards. Third-party services (Branch and similar) fix that, at the price of an SDK and new
  privacy disclosures. Not proposed.

**What it gets right.**
- No address is stored, no mail is sent, and no quota is touched.
- **The mismatch problem disappears:** whoever signs in and opens the link is the invitee, whatever
  address they used.
- The price is the forwarding risk, since anyone holding the link can join until it is spent or
  revoked, plus all of the native work above.

## Recommendation

1. **Option 1 now.** It is the smallest, it fits the next release, and it helps growth on its own
   ([first-stranger-download.md](first-stranger-download.md)).
2. **Option 2 when a real invitation by email is wanted**, with Option 1's button beside it and
   today's name search as the rescue for a mismatch.
3. **Not Option 3.** It saves one table and one trigger, and costs accounts nobody asked for.
4. **Option 4 only if invites over messengers come to matter**, or if Option 2's mismatches prove
   common. It is the only option that solves both.

## Owner decisions, if Option 2 is chosen

- The caps: per inviter per day, per address per week, and a global daily cap or a paid Resend
  plan.
- A separate sending subdomain for invitations, or `mail.` shared with sign-in codes.
- The email's language: the inviter's, or English only.
- The list's name in the email, or not.
- When the address already has an account: send the same email anyway, or the in-app notification
  only. Recommended: send it. The inviter cannot tell the cases apart either way, and the app has
  no push.
- When the email fails to send after the row is saved: keep the invitation and say so, or undo it.

## Measure

- **Option 1:** if the link carries a campaign token, App Store Connect → Analytics → Campaigns.
- **Option 2:** invitations by address claimed against those expired. Claimed ones are
  `list_invitations` with `invited_email` set. Expired ones are the purge's new count. A high
  expiry rate means mismatches are real, and Option 4 is worth its cost.
