# Step 4 — implementation log: inviting by email address in the app

Done 2026-11-23, local stack only, on top of `b54eeae` (step 3). **Nothing is committed.**

## User decisions (2026-11-23, AskUserQuestion)

1. **IE001's English is the database's words.** The banner reads `you can invite 10 people by email a day`, lowercase
   with no full stop, like every Sharing refusal. It is not step 2's drawn `You can invite 10 people by email a day.`.
   The drift test requires `recognise(failure) === failure.message`. Translations write a proper sentence (Polish:
   `Dziennie możesz zaprosić e-mailem # osoby.`).
2. **`invite-by-email`'s malformed-body answer gets its own code**, `invalid_invitation`, in place of `invalid_request`.
   The app mapped `invalid_request` to Apple's sentence (step 3, deviation 3).
3. **Looks are checked on web at 390×844**, Day and Night. No simulator.
4. **Translation is the owner's.** They ran `--dry-run` and the paid run in their own terminal: the agent shell has no
   Anthropic credentials. The actual bill was not reported here. The dry run priced the translation rows at $0.76 (app)
   + $0.81 (email); its $13.23 of `review:` rows are never spent by a plain run.
5. **The model's Polish "nazwa" for a person's name was hand-fixed** to "imię" in two messages (the user said yes). See
   Translation.

## What changed

| file | change |
|---|---|
| `src/lib/emailAddress.ts` (new) | `isEmailAddress(text)`: trimmed, `^[^@\s]+@[^@\s]+\.[^@\s]+$`, at most 254 **code points** (`[...s].length`, as Postgres `length()`). Its own module: the UserAutocomplete and SharingScreen suites mock `membersApi` with a factory. |
| `src/lib/listsApi.ts` | `export type FunctionFailure` (structural `{name, message, context?}`) and `export async function functionResult(error)`: `deleteAccountWithApple`'s decoding moved verbatim (`error.name !== 'FunctionsHttpError'` → status 0; else the `{code,message}` body, falling back to `error.message`, with `response.status`). |
| `src/lib/profileApi.ts` | `deleteAccountWithApple` = `if (!error) return resultFor(null, 204); return functionResult(error);`. Its tests are unchanged and pass. |
| `src/lib/membersApi.ts` | `inviteByEmail(listId, email, role): Promise<Result & { dailyCapReached }>` → `functions.invoke('invite-by-email', { body: { listId, email, role } })`. Failure gives `functionResult` and `false`; success gives `data?.dailyCapReached === true`. `PendingInvitation` is now a union on `kind`, `person` or `address`. The row type has nullable `user_id`/`name` and `email`. `toInvitation`: `email` set → `address`. |
| `src/lib/limits.ts` | `MAX_EMAIL_INVITES_PER_DAY = 10`, `EMAIL_INVITES_CODE = 'IE001'`. **Not** added to `LIMIT_CODES`, so `isLimitCode` and `humanize` are unchanged; it arrives as 400, which is `permanent` by status. |
| `src/lib/serverMessages.ts` | `22023 that is not an email address`; `[EMAIL_INVITES_CODE]` `you can invite 10 people by email a day` as `plural(max, …)` with `const max = MAX_EMAIL_INVITES_PER_DAY`; `EDGE_FUNCTIONS.invalid_invitation` "That invitation couldn't be sent. Try again."; header comment names `invite-by-email`'s `FAILURES`. |
| `supabase/functions/invite-by-email/index.ts` | `const FAILURES = { invalid_invitation: { status: 400, message: "…" } } as const` (`apple.ts`'s shape, double-quoted for the drift regex); a malformed body answers from it. `unexpected` (500) is unchanged and commented: the app reads a 500 as retryable, so its words never show. Applied with `docker restart supabase_edge_runtime_shopping-list`. |
| `src/lib/serverMessages.test.ts` | `failuresIn(file)` reads a `FAILURES` block, starting the `} as const;` search at the block. `answeredByTheEdgeFunctions()` reads `apple.ts` and `invite-by-email/index.ts`. `mapped.length >= 8`, and it contains `invalid_invitation`. A new case checks that both refusals render their English exactly. Test names are kept. |
| `src/components/icons.tsx` | `EnvelopeIcon`: step 2's glyph (`Rect` 3.5/5.5 17×13 rx2, path `M4.5 7.5l7.5 6 7.5-6`, stroke 2, round). |
| `src/components/Avatar.tsx` | `AddressStand({ email, size: 36 \| 30 })`: `Avatar`'s private `hash(email) % 3` band, with the envelope (18 or 15) in the band's ink, hidden from a11y. |
| `src/components/Notice.tsx` (new) | `ErrorBanner`'s frame and margins with a `surfaceOutline` ring, `text` ink on `bannerSurface`, no role. Imports nothing from `lib/`. |
| `src/components/UserAutocomplete.tsx` | `export type InviteTarget = ({ kind: 'person' } & UserSuggestion) \| { kind: 'address'; email }`. See the list below the table. |
| `src/screens/SharingScreen.tsx` | See the list below the table. |
| `scripts/email/inviteEmail.test.ts` | See **Problems hit**: the fallback test no longer names a language. |
| catalogs | `i18n:extract`/`compile`: 12 new app messages, `Start typing a name` gone, a comment edit on `Invited {age}`. The owner's run filled all 20 languages in both catalogs. Then `node scripts/build-email.mjs`: `INVITE_LOCALES` = `en` + 20. Two hand edits in `pl` (see Translation). |

**`UserAutocomplete.tsx` in detail:**
- **Address row:** shown first when `isEmailAddress(trimmed)` and nothing is selected. It shows and selects
  `trimmed.toLowerCase()`, and name rows follow with a divider.
  - Style: `minHeight` 44, padded 8/15, gap 12, a 30 stand-in, `Invite by email` 14/19 in `textSecondary` over the
    address at 17 in `text`, wrapping.
  - It is a `Pressable`, role `button`, label `Invite {email} by email`.
- **No-match line:** new state `emptyFor`, the trimmed query whose search answered `[]`. It is set to null on a failed
  search, a selection, or under 3 characters.
  - It shows iff `!selected && emptyFor === trimmed && trimmed.length >= 3 && !trimmed.includes('@')`.
  - It is plain `Text`, 15/20 in `text`, padded 12/15.
  - Name rows still keep the last answer until the next lands, as before.
- **Placeholder and label:** one message, `Name or email`.

**`SharingScreen.tsx` in detail:**
- **State:** `selected: InviteTarget | null`, plus a `capNote: boolean` flag, so the note renders in the current
  language. `run` clears it beside `setError(null)`.
- **`invite()`** branches on `kind`. An address goes to `inviteByEmail`; on success it clears the field and sets
  `setCapNote(result.dailyCapReached)`.
- **Pinned slot:** `error`, else `capNote`. The header's `paddingTop` drops `insets.top` when either shows.
- ***Invited* rows:** `personInvitation` (task 28's row, moved out unchanged) and `addressInvitation`.
  - `addressInvitation` is full width: a 36 `AddressStand`, then the address (wrapping), over a line of
    `Invited {age}` (flex 1), the badge and `×`, gap 13.
  - **The hint** shows when `now - Date.parse(createdAt) >= INVITE_HINT_AFTER_DAYS * DAY_MS`, with
    `INVITE_HINT_AFTER_DAYS = 3`. It sits 6 under the card, padded 4, in `hintColor`, and the wrapper has
    `marginBottom: 4`, so the next card is 14 below.
  - **Shared helpers:** `invitedAge(age)` and `withdrawLabel()`, so both row kinds use one message each.

**New app messages, verbatim:**
- `Name or email`
- `No one found. If they're not on ShoppingLoop yet, type their email address.`
- `Invite by email`
- `Invite {email} by email`
- `Withdraw the invitation to {email}`
- `The invitation to {email} will be withdrawn.`
- `Confirm withdraw the invitation to {email}`
- `Not joined yet? If they signed up with another address, find them by name.`
- `ShoppingLoop can't send more invitation emails today. The invitation is saved, so let them know yourself.`
- `that is not an email address`
- `{max, plural, other {you can invite # people by email a day}}`
- `That invitation couldn't be sent. Try again.`

**Comment rules:** every `{email}` comment says "the address exactly as typed, lowercased: never translate, inflect or
change it". The no-match line and the note say ShoppingLoop is never translated, and that "they"/"them" is one person
of unknown gender.

## Deviations and decisions beyond the description

1. **IE001's English casing** differs from step 2's mockup (decision 1).
2. **`invalid_invitation`** replaces `invalid_request` in `invite-by-email` (decision 2), and the drift test now reads
   that function too.
3. **The decoder lives in `listsApi.ts`** (`functionResult`, beside `resultFor`), which is where the shared
   result-classification helpers live. It is not a new module.
4. **`isEmailAddress` has its own module** (`src/lib/emailAddress.ts`), not `membersApi.ts`: a factory mock of
   `membersApi` would drop it.
5. **`InviteTarget` is `({kind:'person'} & UserSuggestion) | {kind:'address', email}`.** `UserSuggestion` and
   `searchUsers` are unchanged; a person pick passes `{ kind: 'person', ...user }`.
6. **Name rows are not gated on the current query.** Only the no-match line is (`emptyFor`), so name rows behave as
   before while typing.
7. **`Invited {age}`'s comment** now says "under the name or the email address". Its msgid is unchanged, so existing
   translations stand.
8. **The note is a separate `Notice` component**, not an `ErrorBanner` variant: `ErrorBanner` carries role `alert` and
   means "refused".

## Facts found

- **The claim, end to end in the app:** the account exists the moment the code is requested (`public.users` row with no
  name). Its `list_invitations` row has `invited_email` set and the original `created_at`, as does the notification
  (both 14:14:06.246633).
- **A psql `update` of `email_invitations.created_at` nudges** the owner's open Sharing through `notify_list_members`.
  The row re-read with no reload, both at 2 d 23 h (no hint) and at 3 d (hint).
- **The translation dry run is not free of credentials.** It calls `countTokens`, which needs `ANTHROPIC_API_KEY` or an
  `ant` profile. The agent shell has neither (`~/.config/anthropic/credentials/default.json` is absent), so the owner
  ran both commands.
- **RNTL 14: `findByRole('alert')` does not find `ErrorBanner`** (a host `View` with `accessibilityRole` but no
  `accessible`). Tests assert the refusal by its text.
- **Playwright `getByRole(..., { name })` matches substrings**, so `Withdraw the invitation to X` also matched
  `Confirm withdraw the invitation to X`. The `×` hiding is asserted with an exact name in Jest.
- **A focused web field showed the browser focus ring** in some shots (`t47s4-invited-hint-day.png`). This is existing
  web behaviour, unchanged here.

## Verification

### Jest
- **Totals:** 1285 tests across 55 suites, all passing (was 1240/1241 after step 3).
- **`emailAddress.test.ts`:**
  - refused: `a@b`, `no-at-sign`, 255 characters, a space, `@@`, `''`, spaces only, nothing before `@`;
  - accepted: 254 characters, spaces around it, capitals, a hyphen;
  - an astral-character case shows the length counts code points.
- **`membersApi.test.ts`:**
  - `inviteByEmail`: the body sent; `dailyCapReached` true, absent (`{}` and `null`) and false on failure; 400 `22023`
    and 400 `IE001` keep their words as `permanent`; 403 `42501` sets `sessionRevoked`; `FunctionsFetchError` is
    `retryable`;
  - `fetchInvitations` maps both kinds.
- **`UserAutocomplete.test.tsx`** (11 new cases):
  - the placeholder is the label;
  - the address row comes first, beside name rows, and the search still runs;
  - no row for `anna`, `anna@`, `anna@example`, or `anna @example.com`;
  - it picks lowercased, and `Invite` goes live;
  - a person pick is `kind: 'person'`;
  - the no-match line shows verbatim;
  - no line while the debounce is pending, or while the search is out (a deferred promise);
  - no line on a failed search, at 2 characters, with `@`, or when rows came back.
- **`SharingScreen.test.tsx`** (10 new cases):
  - inviting an address calls `inviteByEmail` with the role, then clears the field and hides the picker;
  - IE001 is pinned and the pick stays made;
  - `dailyCapReached` shows the note; without it there is none;
  - the note goes at the next write;
  - a revoked session signs out;
  - an address row shows the address, `Invited 1 d ago`, the badge and the address `×` label, and no `'s invitation`
    label;
  - the hint shows at exactly 3 d and not at 3 d − 1 ms;
  - no hint on a name row 10 d old;
  - the withdraw confirm names the address, then calls `withdrawInvitation(id)`.
- **`profileApi.test.ts`** is unchanged and passes.
- **The drift test** passes: both refusals mapped, `invalid_invitation` read from the function.

### The browser flow (local, Playwright at 390×844, 2026-11-23 14:12–14:20 UTC)

- **Setup:**
  - `.env` has only `# EXPO_PUBLIC_SUPABASE_TARGET=local` (commented), there is no shell override, and nothing was on
    8081.
  - `npm run web`.
  - O is `maya3@example.com` (Maya), on a new list, Party T47 (`a6000000-0000-4000-8000-000000000047`, inserted by psql).
  - The second browser context came from `browser.newContext()` in `browser_run_code_unsafe`.
  - Codes came from Mailpit's API.
  - The browser had held step 1's `t47o@example.test` session, which was signed out (this device only).

| # | case | seen |
|---|---|---|
| 1 | O invites `T47s4-New1@example.test` as writer | The address row shows `t47s4-new1@example.test` lowercased. After Invite the field clears, and *Invited* shows the address, `Invited just now`, Writer. Mailpit has exactly 1 email, From `no-reply@invite.shopping-loop.com`, subject `Maya invited you to a shopping list on ShoppingLoop` |
| 2 | Context B signs up with that address | The account was created at code request, with the claimed invitation dated 14:14:06. The code came from Mailpit. Name `Nina T47s4`. Notifications: `Maya invited you to Party T47 · as a writer · just now`, and its `created_at` equals the invitation's. Accept gives `You joined` and `list_members` writer |
| 3 | O's Sharing, open throughout | With no reload, Nina is on the roster and the *Invited* section is gone. O's Notifications: `Nina T47s4 accepted your invitation to Party T47` |
| 4 | O invites `T47S3C@example.test` (step 3's account, named `T47 Capped`) | The row shows `t47s3c@example.test`, never the name. The invitee has a `list_invitation` notification. Mailpit has 0 for the address. The log row says `emailed = f` |
| 5 | O withdraws it while Nina, made an owner, watches Sharing | The confirm shows `The invitation to t47s3c@example.test will be withdrawn.`. After Confirm the row is gone on both screens, through realtime, with no reload |
| 6 | `aleksandra.wisniewska-kowalczyk@example.test`, `created_at` set back 2 d 23 h, then 3 d 1 min | First `Invited 2 d ago` with no hint, then `Invited 3 d ago` with the hint. The address wraps after the hyphen, as in step 2 |
| 7 | 7 log rows seeded for O (O at 10 in 24 h); invite `t47s4-new2@…` | The red pinned `you can invite 10 people by email a day`. The field keeps the address, `Invite` stays live, and the picker stays on Writer. Nothing written (still 10 rows, no `email_invitations` row). The browser console logs the 400 |
| 8 | case 7's seeds deleted; 21 `emailed` rows seeded (overall 30 in 24 h, `inviter_id` null) | `t47s4-new2@…` (fresh), `t47s3c@…` and `t47s3a@…` (existing accounts) all saved. The note shows each time. A captured answer for `t47s3a` was `200 {"dailyCapReached":true}`, and the note was gone while it was in flight and back after. Mailpit has 0 for all three |

**Seeds** were deleted by id: case 7's 7 rows, case 8's 21, and the looks pass's 3 + 2.

### Looks (web, 390×844, Day and Night via Account's theme)

**Shots,** in `.playwright-mcp/`:
- `t47s4-{placeholder,no-match,address-row,address-row-long,invited-hint,withdraw-confirm,cap-note,cap-refusal}-{night,day}.png`;
- the flow shots `t47s4-flow-*.png`, which are Night.

**Compared with step 2's images:**
- **Address row:** first in the card, the envelope in its band disc, `Invite by email` over the address.
- **Long address:** wraps after the hyphen in the suggestion and on *Invited*.
- ***Invited* address row:** the address over `Invited …`, then the badge and `×`. The hint is 6 under the card and the
  next card 14 below.
- **Confirm:** `×` hidden, the badge at the right edge, the sentence on 2 lines, half-width Cancel and Withdraw.
- **Refusal and note:** pinned above the header. The note has a plain ring and `text` ink.
- **No-match line:** 2 lines.
- **Differences, both web-only:**
  - with the field blurred, a long address shows its start; a focused field shows its end, as the mockup draws;
  - the browser focus ring.

### Translation (the owner's run)

- **Completeness:** no empty `msgstr` in 20 languages of either catalog. `build-email.mjs` reports the invitation in
  20 languages.
- **Placeholder length** (room about 22 characters, 20 in Cyrillic), all within it:

  | language | text | characters |
  |---|---|---|
  | it | `Nome o email` | 12 |
  | fi | `Nimi tai sähköposti` | 19 (the longest) |
  | hu | `Név vagy e-mail-cím` | 19 |
  | pl | `Imię lub e-mail` | 15 (after the hand edit) |
- **Polish hand edits** (KB `translation-workflow`: a person's name is "imię", a thing's "nazwa"):
  - `bbgp4U` `Name or email`: `Nazwa lub e-mail` → `Imię lub e-mail`;
  - `5pr7J4` (the hint): `…wyszukaj ją po nazwie.` → `…wyszukaj ją po imieniu.`

  **A `--force` of either in `pl` undoes the edit.**
- **A Polish invitation:**
  - Nina's `user_metadata.locale` was set to `pl` through the admin API, and she invited `t47s4-pl@example.test` with a
    real token (`200 {"dailyCapReached":false}`).
  - Mailpit shows the subject `Nina T47s4 zaprasza Cię do listy zakupów w ShoppingLoop`, a fully Polish body,
    `<html lang="pl">`, every placeholder filled, and the `List-Unsubscribe-Post` header present.
  - Its opt-out link answered `200`, `text/plain`, `no-store`: `Gotowe. ShoppingLoop nie będzie już wysyłać e-maili z
    zaproszeniami na ten adres.`
- `otp-code.html` has no diff, and `i18n:check` passes all three parts.

### Repo checks

- `npm test` passes 1285/1285, `npm run typecheck` is clean, and `npm run i18n:check` passes.
- `npm run kb:audit`: 92 entries, 85 checked, **2 errors**, 21 ground-moved warnings from uncommitted files. Both
  errors are facts this step changed:
  - **`supabase-client-module-boundary`:** its `verify:` greps `error.name !== 'FunctionsHttpError'` in
    `profileApi.ts`, which is now in `listsApi.ts`'s `functionResult`.
  - **`queries-go-through-a11y-labels`:** its `verify:` pins UserAutocomplete's field label `message: 'Name',`, which
    is now `Name or email` per the address cue. All of its other clauses pass, checked one by one.

## Problems hit

- **The step 3 test `sends English for a language not translated…` used `pl` as its untranslated example.** The
  translation made `pl` real, so it failed.
  - It is replaced by `sends a translated language in that language, and English for any other or none`.
  - `xx`, `null`, `undefined` and `pseudo` still must equal the English. Every non-English `INVITE_LOCALES` entry must
    render `<html lang>` of itself, with a subject that differs from the English and contains the name.
  - The fallback is still checked, and the test no longer depends on which languages are translated.
- **The first extract produced `Invite {address} by email`:** the template variable was named `address`. It was renamed
  to `email`, so the placeholder matches its comment, and re-extracted before any translation.
- **The dry run failed for lack of credentials** (see Facts found). The run was handed to the owner.
- **Playwright's substring match on names** (see Facts found).

## State left (local)

- **Accounts:**
  - `t47s4-new1@example.test`, Nina T47s4: an owner of Party T47, `user_metadata.locale = pl`;
  - `maya3@example.com` was not changed in the database. This browser's theme preference is now Day (it was set
    to Night, then Day).
- **Party T47** (`a6000000-0000-4000-8000-000000000047`, owners Maya and Nina):
  - `email_invitations`: `aleksandra.wisniewska-kowalczyk@example.test` (dated 3 d back), `t47s4-new2@`,
    `t47s4-note-night@`, `t47s4-note-day@`, `t47s4-pl@` (by Nina);
  - `list_invitations` pending for `t47s3c@` and `t47s3a@` (by address), plus Nina's accepted one.
- **Opt-outs and logs:**
  - `email_opt_outs` holds `t47s4-pl@example.test`'s hash;
  - maya3 has 8 real log rows in the last 24 h, so locally she can invite 2 more addresses until they age out.
- **Mailpit** holds this step's emails (until the next `stop && start`).
- **The web dev server** is still running on 8081. The second browser context is closed.

## For step 5

- **Unchanged from step 3:** the owner sets `RESEND_INVITE_API_KEY` and `INVITE_OPT_OUT_SECRET` with
  `supabase secrets set`, and `INVITE_LINK_BASE` stays unset on cloud.
- **Deploying `invite-by-email` now also ships `invalid_invitation`.** The app build that maps it is this step's, so
  the function and the app should reach staging together.
- **The privacy pages** (the memory's after-task rule) are step 5's per step 1's plan: addresses typed by inviters, the
  email, the caps, the opt-out.

## KB candidates

The description's table, corrected to what was done, then what it missed.

| entry | change |
|---|---|
| scope-boundaries | **In:** inviting an email address (task 47, D1–D10).<ul><li>An account that has it gets an ordinary invitation, in-app only. Otherwise `email_invitations` holds it, and an account created with that exact address claims it.</li><li>One email, in the inviter's language, from `invite.`.</li><li>The three caps, with the overall one announced on Sharing.</li><li>An opt-out.</li><li>The address shown on *Invited*, never the name.</li></ul>**Still out:**<ul><li>the suggestion's Options 1, 3 and 4 (a "Send app link" share sheet, Supabase's built-in invite, invite links);</li><li>claim codes;</li><li>address normalisation beyond lowercase;</li><li>telling the inviter whether an email went, beyond the overall cap.</li></ul>Replace the entry's "inviting someone with no account (`list_invites`)… out" and its "database limits" paragraph. |
| supabase-client-module-boundary | **Its `verify:` fails.** Edge Function failures are decoded by one helper, `functionResult` in `listsApi.ts` (beside `resultFor`), used by `deleteAccountWithApple` and `inviteByEmail`. The `error.name !== 'FunctionsHttpError'` check now lives there. `isEmailAddress` is in its own module, `src/lib/emailAddress.ts`, for the factory-mock reason `limits.ts` gives. The new components `Notice` and `AddressStand` import nothing from `lib/`. |
| queries-go-through-a11y-labels | **Its `verify:` fails.** Sharing's invite field's label and placeholder are `Name or email` (no longer the shared `Name`). Address rows' labels: `Invite {email} by email`, `Withdraw the invitation to {email}`, `Confirm withdraw the invitation to {email}`. RNTL 14's `findByRole('alert')` does not match `ErrorBanner`, so assert by text. |
| session-revoked-write-redirects | `inviteByEmail` is one more synchronous caller, through `SharingScreen`'s existing `run` check. |
| writes-retry-from-an-outbox | Invitations by address stay out of the outbox. |
| server-messages-recognised-on-the-phone | The drift test reads `FAILURES` from `invite-by-email/index.ts` too (`failuresIn`). `invalid_invitation` is that function's own code; `apple.ts`'s `invalid_request` means Apple's sentence. IE001 and `22023 that is not an email address` are mapped. `IE001` is beside `LIMIT_CODES`, not in it. |
| phone-is-the-product | The changed Sharing states (address row, no-match line, placeholder, *Invited* address rows with the hint, address withdraw confirm, IE001 refusal, daily-cap note) were checked **on web at 390×844, Day and Night, by the user's choice**. They are unverified on any phone. |
| translation-workflow | The dry run needs credentials too (`countTokens`); the agent shell has none, so the owner runs both. Two more `pl` hand edits: `bbgp4U` `Imię lub e-mail` and `5pr7J4` `…po imieniu.`. A `--force` undoes them, as for the 11 earlier ones. The invitation email is now translated into all 20 languages (`INVITE_LOCALES`). |
| lingui-message-conventions | An address inside a message is a placeholder named `{email}` (the template variable's name becomes the placeholder). Its comment says "exactly as typed, lowercased: never translate, inflect or change it". The model kept every `{email}` intact in 20 languages. |
| invite-by-email-hides-its-send-decision | The app half: Sharing shows the same row and the same answer for an address with or without an account. Only `dailyCapReached` is surfaced, as the note. Seen end to end in cases 4 and 8. |
