---
id: scope-boundaries
title: Scope — named lists, OTP sign-in, offline writes, sharing, realtime, deletion, paged items and paged lists, required unique names, leaving a list, Day/Night/Auto themes, list and item limits, search and sort of live rows, account deletion, Sign in with Apple (native, iOS only), invitations between existing accounts, invitation-only blocking, the interface in 20 device-chosen languages, inviting an email address (claimed at sign-up, one email, three caps, an opt-out), pull to refresh on five screens (never on web), and item notes (1,000 characters, searchable, read and written by the assistant) in; invite links, a share sheet, claim codes, telling the inviter whether an email went, and an in-app language picker out
type: constraint
status: current
tags: [scope, product]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7a.md, ai/tasks/1/description-step-1.md, ai/tasks/2/description-step-2.md, ai/tasks/3/description-step-1.md, ai/tasks/4-offline-support/description-step-1.md, ai/tasks/4-offline-support/implementation-log-step-1.md, ai/tasks/5-supabase-cloud/description-step-1.md, ai/tasks/6-custom-smtp/description-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-2.md, ai/tasks/7-list-sharing/description-step-1.md, ai/tasks/7-list-sharing/description-step-2.md, ai/tasks/8-realtime/description-step-1.md, ai/tasks/8-realtime/implementation-log-step-1.md, ai/tasks/9-deletion/description-step-1.md, ai/tasks/9-deletion/implementation-log-step-1.md, ai/tasks/10-rename-item/description-step-1.md, ai/tasks/10-rename-item/implementation-log-step-1.md, ai/tasks/11-pagination/description-step-1.md, ai/tasks/11-pagination/implementation-log-step-1.md, ai/tasks/11-pagination/description-step-2.md, ai/tasks/11-pagination/implementation-log-step-2.md, ai/tasks/12-rename-shoppingloop/description-step-1.md, ai/tasks/12-rename-shoppingloop/implementation-log-step-1.md, ai/tasks/13-google-sign-in/plan-step-1.md, ai/tasks/13-google-sign-in/implementation-log-step-1.md, ai/tasks/13-google-sign-in/description-step-2.md, ai/tasks/13-google-sign-in/implementation-log-step-2.md, ai/tasks/14-account-screen/description-step-1.md, ai/tasks/14-account-screen/implementation-log-step-1.md, ai/tasks/17-user-names/description-step-1.md, ai/tasks/17-user-names/implementation-log-step-1.md, ai/tasks/18-share-by-name/description-step-1.md, ai/tasks/18-share-by-name/implementation-log-step-1.md, ai/tasks/18-share-by-name/implementation-log-step-2.md, ai/tasks/19-remove-oneself/description-step-1.md, ai/tasks/19-remove-oneself/implementation-log-step-1.md, ai/tasks/19-remove-oneself/description-step-3.md, ai/tasks/19-remove-oneself/implementation-log-step-3.md, ai/tasks/20-ux/description-step-1.md, ai/tasks/20-ux/implementation-log-step-1.md, ai/tasks/20-ux/description-step-2.md, ai/tasks/20-ux/implementation-log-step-2.md, ai/tasks/20-ux/description-step-5.md, ai/tasks/20-ux/implementation-log-step-5.md, ai/tasks/23-list-limits/description-step-1.md, ai/tasks/23-list-limits/implementation-log-step-1.md, ai/tasks/23-list-limits/description-step-2.md, ai/tasks/23-list-limits/implementation-log-step-2.md, ai/tasks/24-search-and-sort/description-step-1.md, ai/tasks/24-search-and-sort/description-step-2.md, ai/tasks/24-search-and-sort/implementation-log-step-2.md, ai/tasks/24-search-and-sort/implementation-log-step-3.md, ai/tasks/25-account-deletion/implementation-log-step-2-locks.md, ai/tasks/25-account-deletion/implementation-log-step-3.md, 29e8996, ai/tasks/26-apple-sign-in/implementation-log-step-2.md, ai/tasks/26-apple-sign-in/implementation-log-step-4.md, 1193228, 0eada7c, ai/tasks/28-invitations/implementation-log-step-3.md, ai/tasks/28-invitations/implementation-log-step-4.md, ai/tasks/28-invitations/implementation-log-step-4-unblock.md, d3e2d05, c639ae5, 2ab292c, ai/tasks/29-languages/implementation-log-step-1.md, ai/tasks/29-languages/implementation-log-step-2.md, ai/tasks/29-languages/implementation-log-step-3.md, 2674b0a, 868b797, 12b9c0d, ops-2026-10-20, ai/tasks/47-invite-by-email/implementation-log-step-4.md, ai/tasks/48-item-nudge-and-pull-to-refresh/implementation-log-step-2.md, bb2f99d, ai/tasks/49-item-notes/implementation-log-step-3.md, ccac926, ai/tasks/49-item-notes/implementation-log-step-4.md, ae909e2]
last_verified: 2026-12-11
related: [suggestions-are-proposals, keyset-paging-in-the-order-shown, writes-retry-from-an-outbox, list-cache-holds-acknowledged-rows, list-data-scoped-by-rls, select-policy-gates-update-and-delete, refused-writes-return-zero-rows, server-stamps-done-at, realtime-is-a-nudge-to-a-per-user-inbox, deletion-is-a-tombstone, writes-can-land-on-a-tombstone, read-rooted-at-list-members, max-rows-is-a-silent-ceiling, supabase-local-stack, supabase-target-picked-at-runtime, otp-email-templates-carry-the-code, supabase-config-push-sends-the-whole-root, cloud-auth-mail-goes-through-resend, shoppingloop-is-the-visible-name-only, native-build-toolchain, google-native-signin-library-gaps, session-still-valid-guards-writes, signed-in-event-fires-on-restore-too, trigram-index-needs-three-characters, phone-is-the-product, theme-reaches-native-surfaces, theme-tokens-only, auto-theme-follows-the-time-zone, limit-checks-pass-an-applied-resend, ownership-changes-lock-the-list-row-first, delete-account-locks-then-removes-sole-owned-lists, apple-refresh-token-revoked-before-account-deletion, apple-revoke-leaves-an-email-less-returning-sheet, blocking-is-per-invitation-and-unblock-restores, lingui-message-conventions, email-invitation-claim-runs-inside-sign-up, invite-by-email-hides-its-send-decision, voice-input-is-one-seam-over-platform-recognizers, voice-audio-goes-to-the-platform-recognizer]
---

Scope is set by each step's `ai/tasks/<n>/description-step-<n>.md` — never by `ai/suggestions/`, a
proposal until a description promotes it ([suggestions-are-proposals](suggestions-are-proposals.md)). In, as of task 49
(the steps' logs hold the detail):

| | |
|---|---|
| steps 1–6 | named lists and items, email OTP sign-in with a surviving session, Postgres storage, writes queued on disk and retried, lists readable with no signal, a cloud project a physical device talks to, production mail through Resend |
| steps 7–11 | sharing at reader/writer/owner enforced in the database, with role-gated screens, list rename and a sharing screen; realtime between foregrounded members in about a second; tombstone deletion behind "Show deleted", restorable by whoever may delete, purged after 30 days; item rename via `rename_item`; items paged by keyset, fetched once a list opens |
| steps 12–14 | the visible name **ShoppingLoop** only — `slug`, `scheme`, `package.json` and `project_id` stay `shopping-list` ([shoppingloop-is-the-visible-name-only](shoppingloop-is-the-visible-name-only.md)); a native-only Google button, never completed on a real account ([google-native-signin-library-gaps](google-native-signin-library-gaps.md)); an Account screen with plain and global sign-out |
| steps 17–19 | a required, unique (case-insensitive), editable display name behind a blocking `SetNameScreen` gate; finding people by name (`search_users_by_name`, trigram-indexed, self-excluded, 5 rows) — the invite takes the id the search resolved; "Leave list" (`leave_list`) for a reader or writer, while an owner removes anyone, themselves included, via `remove_member`, both behind a Cancel/confirm |
| task 20 | the **Quiet Horizon** restyle, and **the phone becomes the product** ([phone-is-the-product](phone-is-the-product.md)): Day and Night palettes and a per-device Day / Night / **Auto** choice — Auto, the default, is night from sunset to sunrise at the time zone's city ([auto-theme-follows-the-time-zone](auto-theme-follows-the-time-zone.md)); every screen and the launch screen built to `ai/ux/primary/` |
| task 23 | lists paged as items are (100 a page, live and bin streams); three database limits — 100 lists you **own**, 1,000 lists you are on, 1,000 items in a list, none counting the bin — with Create swapped for a sentence at a list limit |
| task 24 | "Show deleted" switches a screen to its bin alone, newest deletion first, labelled with no count, **never searched, sorted another way, or loaded in full**; search and sort of **live** rows — search the resting state, sort toggles in fixed priority `todo` → `az` → `date` (`date` never off), per list or global, per device (`sort-preference` v1, above `SessionProvider`, never pruned); a query or non-default sort completes the stream in the background up to 2,000 rows (`COMPLETION_CAP`) and says so; a binned list shows no query |
| task 25 | deleting your own account: every list you solely own goes, live or binned, shared or not; a general warning, no per-list preview (the user's call). Only an `auth.users` delete bypassing `delete_account` can still leave an ownerless list ([delete-account-locks-then-removes-sole-owned-lists](delete-account-locks-then-removes-sole-owned-lists.md)) |
| task 26 | Sign in with Apple, native and **iOS only**; Android keeps email and Google, web email. The hidden-email sentence and `Share` for any relay address, on every platform. Deleting an Apple-linked account revokes Apple's stored refresh token first, with no sheet ([apple-refresh-token-revoked-before-account-deletion](apple-refresh-token-revoked-before-account-deletion.md)) |
| task 28 | **invitations between existing accounts**: Sharing invites (`invite_to_list`), nobody joins without accepting, the inviter hears accept and decline, an owner may withdraw. Notifications are **in-app only** — a bell and a Notifications screen, no push, no badge (D6). **Blocking, for invitations only** (D5): pressed on an invitation, it removes nobody from lists and hides nobody from search; an unblock restores every still-pending suppressed invitation ([blocking-is-per-invitation-and-unblock-restores](blocking-is-per-invitation-and-unblock-restores.md)) |
| task 29 | **the interface in D1's 20 languages** (21 catalogs: Serbian in Cyrillic and Latin), **chosen by the device** (D2), with **no in-app picker**. Kept as written in every language: `ShoppingLoop`, user-typed names (as typed, never inflected), and clock times (D13). How messages are written: [lingui-message-conventions](lingui-message-conventions.md) |
| task 36 (steps 1–6) | **an AI chat** — in only on the local stack and staging, never production (`chatAvailable()` in `supabaseTarget.ts` gates the Chat route, the floating button on six screens and Account's assistant card); at UI parity (every action the signed-in UI offers, nothing more); Claude Haiku 5.5; only the app's own tools, no web search. Six actions always wait for a confirmation card (invite, role change, remove a member, leave a list, withdraw an invitation, block); since step 7b every other call that changes data waits when a mark says the quarantined model may have steered it, a mark also coming from a partial-name search, and since 7c a choose card offers matching rows ([chat-marks-make-a-call-wait-for-a-card](chat-marks-make-a-call-wait-for-a-card.md), [chat-choose-card-offers-matching-rows](chat-choose-card-offers-matching-rows.md)); changing the name, signing out, signing out of all devices and deleting the account are not chat actions, the user does them on Account; step 7 adds prompt-injection protection. Production and web search are out (voice input is in since task 46, below); `ai/suggestions/ai-chat.md` stays a proposal beyond what task 36 built ([chat-runs-as-the-caller-conversation-on-the-device](chat-runs-as-the-caller-conversation-on-the-device.md), [chat-phone-side-streams-and-keeps-the-conversation-in-memory](chat-phone-side-streams-and-keeps-the-conversation-in-memory.md), [chat-confirmation-cards-name-only-what-was-read](chat-confirmation-cards-name-only-what-was-read.md)) |
| task 36 step 7a | list names, item titles and the user's name are capped at **100 characters** (code points): database checks `lists_name_length`, `items_title_length`, `users_name_length` (`supabase/migrations/20261109000000_name_length.sql`), `maxLength` on the app's six fields from `MAX_NAME_LENGTH` (`src/lib/limits/constants.ts`), and the chat's tools check `MAX_NAME` before the database; local only so far (staging is step 10, production not in this task) |
| task 36 step 8 | the public pages describe the AI assistant; the assistant stays open from age 13 (owner 2026-11-24, "Keep 13+, safeguards later"), and Anthropic's safeguards for minors are a production blocker, not built ([anthropic-is-the-chats-processor](anthropic-is-the-chats-processor.md)) |
| task 46 (steps 1–2) | **voice input to the AI chat**: push-to-talk (Microphone, then Send), the phone's own recognizer, the interface language, hidden where the recognizer lacks it (on iOS 27 that is sl, sr-Cyrl, sr-Latn, be and bg); on web only where the browser has a recognizer. Out (D9): reading replies aloud, answering cards by voice, spoken asides, cloud recognition, hands-free, deep link, `contextualStrings` ([voice-input-is-one-seam-over-platform-recognizers](voice-input-is-one-seam-over-platform-recognizers.md), [voice-audio-goes-to-the-platform-recognizer](voice-audio-goes-to-the-platform-recognizer.md)) |
| task 47 | **inviting an email address** (D1–D10). An account that has it gets an ordinary invitation, in-app only; otherwise `email_invitations` holds it, and an account created with that exact address claims it ([email-invitation-claim-runs-inside-sign-up](email-invitation-claim-runs-inside-sign-up.md)). One email, in the inviter's language, from `invite.`; three caps, only the overall one announced on Sharing; an opt-out. *Invited* shows the address, never the name ([invite-by-email-hides-its-send-decision](invite-by-email-hides-its-send-decision.md)) |
| task 48 | item-scoped re-reads: a nudge that names rows re-reads only those rows ([realtime-is-a-nudge-to-a-per-user-inbox](realtime-is-a-nudge-to-a-per-user-inbox.md)); **pull to refresh** on Lists, a list, Notifications, Sharing and Blocked people — not on Account, Chat, Set name or Sign in, nor on the web, where react-native-web's control never pulls |
| task 49 | **item notes** (D1–D5): one nullable note per item, at most 1,000 characters, folded at 2 lines, edited in the pencil's editor by writers and owners; **search over notes** (D8). The assistant reads, finds, sets, copies and clears notes; a write steered by marked text waits for a card ([chat-marks-make-a-call-wait-for-a-card](chat-marks-make-a-call-wait-for-a-card.md)) |

**Still deliberately out: task 47's suggestion Options 1, 3 and 4 (a "Send app link" share sheet,
Supabase's built-in invite, invite links), claim codes, address normalisation beyond lowercase,
telling the inviter whether an email went (beyond the overall cap), a block wider than invitations,
push notifications or an app badge, showing an owner how widely a list is shared without opening
it, passwords, and conflict resolution beyond last-write-wins.**

**"Shared with N" is a database limit, not backlog laziness.** The `list_members` select policy
shows you your own row, so a client-computed count would read `1` for everybody.

**"The user can create a list" means *many* named lists**, settled against an ambiguous step-1
description — hence two list screens (`Lists` → `ListDetail`). Do not "simplify" back to one list.

## What a landed step did *not* land — each easy to assume and wrong

- **step 4, offline** — no sync engine (PowerSync if this ever needs real convergence), no
  connectivity library, no conflict resolution beyond last-write-wins, no "wait for sync" on signing
  out with writes pending ([writes-retry-from-an-outbox](writes-retry-from-an-outbox.md)). Reading
  offline *did* land ([list-cache-holds-acknowledged-rows](list-cache-holds-acknowledged-rows.md)).
- **step 5, cloud** — no user-facing feature and no schema change ([supabase-local-stack](supabase-local-stack.md)).
- **step 6, SMTP** — deliverability is unproven, and no physical-device sign-in has ever completed
  against production ([cloud-auth-mail-goes-through-resend](cloud-auth-mail-goes-through-resend.md)).
- **step 8, realtime** — no echo suppression (`x-client-id`) and no "just updated" `SyncBanner` (both
  offered and declined), no presence, no per-field conflict UI: last-write-wins is made *visible*
  ([realtime-is-a-nudge-to-a-per-user-inbox](realtime-is-a-nudge-to-a-per-user-inbox.md)).
- **step 9, deletion** — no policy change, no realtime migration, no restore of a list's items when
  the list itself is restored, and no happens-before: the rule is who you are, not whose change came
  first ([deletion-is-a-tombstone](deletion-is-a-tombstone.md), [writes-can-land-on-a-tombstone](writes-can-land-on-a-tombstone.md)).
- **step 10, item rename** — no re-granted `title` column: the write is a `security definer` RPC
  because the client still holds no UPDATE on `items` at all
  ([server-stamps-done-at](server-stamps-done-at.md)). No realtime migration either.
- **step 11, pagination** — no migration. `ListRow` shows no item count at all, and an item added
  past a loaded page surfaces one scroll away, by design
  ([read-rooted-at-list-members](read-rooted-at-list-members.md)).
- **step 17, user names** — no backfill migration and no forced re-gate of an existing account before
  its next sign-in; every pre-step-17 row hits the same one-time gate as a brand-new account. No
  seeding from Google's `full_name` claim.
- **step 18, share by name** — no scoping to co-members: `search_users_by_name` is an open search
  over every named account, deliberately. No client-side cap — 5 rows, server-side. `set_name` has a
  3-character floor ([trigram-index-needs-three-characters](trigram-index-needs-three-characters.md))
  and still no character-set constraint.
- **step 19, leave list (steps 1-3)** — only a reader/writer's own row uses `leave_list`; an owner's
  "Remove" still calls `remove_member` for every row, their own included. No bulk leave, and no
  "leave and delete my account".
- **step 20, themes (steps 1–5)** — no app icon, no cross-fade, and the choice is per device, not
  per account. **Auto reads no location** ([auto-theme-follows-the-time-zone](auto-theme-follows-the-time-zone.md));
  some native surfaces follow the device ([theme-reaches-native-surfaces](theme-reaches-native-surfaces.md)).
  No iPhone 18 Pro Max pass, and step 5 unseen on Android ([phone-is-the-product](phone-is-the-product.md)).
- **task 23 step 1, paged lists** — no migration or index; the sharing roster is unpaged. Past 100
  lists in a stream, an acknowledged new list drops below the loaded range until a scroll reaches it,
  and a newly shared list arrives on the nudge only if it sorts inside that range.
- **task 23 step 2, limits** — **no locks: overshoot is accepted**, the user's call; task 25's
  ownership locks ([ownership-changes-lock-the-list-row-first](ownership-changes-lock-the-list-row-first.md))
  do not lift it. Count-then-write races under READ COMMITTED, so writes at a limit at the same
  instant can both pass; do not add `for update`, advisory locks, counter columns or serializable
  isolation. No backfill: an account already past a limit keeps everything and cannot add more.
  Ownership, not creation, is the cap, so handing a list over frees a slot. No item count or warning
  anywhere, and neither Restore nor the role picker is pre-checked — the refusal speaks
  ([limit-checks-pass-an-applied-resend](limit-checks-pass-an-applied-resend.md)). The counts the
  warning reads are approximate: they move with this device's creates and bins and with each full
  re-read, never with a nudge.
- **task 24 step 2, the bin view** — no index for the lists bin, so every page of it costs the whole
  account; denormalising the stamp onto `list_members` is the escalation, unbuilt until measured slow
  ([keyset-paging-in-the-order-shown](keyset-paging-in-the-order-shown.md)).
- **task 24 step 3, search and sort** — no server change: both run on the client over the rows held,
  and nothing past the 2,000-row cap is searched or sorted. Bin mode gets no search, no sort, no
  coverage line and no header button. A sort is never synced to the account.
- **task 25, account deletion** — nothing handles another device's 409 on a list create
  ([session-still-valid-guards-writes](session-still-valid-guards-writes.md)).
- **task 26, Sign in with Apple** — no Apple button on Android or web, and no Apple sheet at
  deletion. Cloud has the migration, the three Edge Functions and their secrets since 2026-10-20,
  but no real Apple exchange or revoke has run there yet. A revoke briefly leaves an email-less returning sheet
  ([apple-revoke-leaves-an-email-less-returning-sheet](apple-revoke-leaves-an-email-less-returning-sheet.md)).
- **task 29, languages** — no language picker in the app. Text the app does not recognise is shown
  as it arrives (D11). The database's own lowercase lines reach the screen as the database wrote
  them, in English: rewording them means editing the `raise` itself, and nobody has done that.

**Which migrations cloud has is `migration list --linked`'s answer, never this entry's.** No client
has ever connected to the cloud realtime socket, and a pushed migration is schema-level proof,
never behaviour-level ([supabase-local-stack](supabase-local-stack.md)).

**What to do:** never add an out-of-scope item speculatively or flag its absence in a review. When a
new task description lands, re-read and update this entry. No `verify:` — scope is a judgment fact.
