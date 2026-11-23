# Step 4 — Inviting by email address in the app

The user's requests and decisions D1–D10 are in [description-step-1.md](description-step-1.md).
Read that first.

**This step needs steps 2 and 3.** Build to step 2's signed-off images, and take every visible
string and accessibility label from its log and from the address cue's,
[implementation-log-step-2-address-cue.md](implementation-log-step-2-address-cue.md) (signed off
after step 2: the bar's placeholder and the no-match line; its strings win where the two differ). **Local stack only**, as in step 3.

## API — `src/lib/`

- **`isEmailAddress(text)`**: trimmed, `^[^@\s]+@[^@\s]+\.[^@\s]+$`, at most 254 characters. It is
  step 1's rule exactly, and its tests use step 1's cases, so the client never offers an address the
  database refuses.
- **`inviteByEmail(listId, email, role): Promise<Result>`** in
  [membersApi.ts](../../../src/lib/membersApi.ts) calls
  `supabase.functions.invoke('invite-by-email', { body: { listId, email, role } })`.
  - **Move the error decoding out of `deleteAccountWithApple`** in
    [profileApi.ts](../../../src/lib/profileApi.ts) into one helper that both call. Today it tells a
    `FunctionsHttpError` apart by name, reads the `{ code, message }` body, keeps the status, and
    treats status 0 as retryable. Keep that behaviour unchanged, including the no-runtime-import rule
    of [supabase-client-module-boundary](../../kb/entries/supabase-client-module-boundary.md).
  - Success is `200` with `{ dailyCapReached }`. Return it beside the `Result`, for example as
    `Promise<Result & { dailyCapReached: boolean }>`. It is false on any failure, and false when the
    body lacks it.
  - A revoked session must come back with `sessionRevoked` set, as it does for
    `deleteAccountWithApple`.
  - Like every invitation write, it is synchronous and never queued
    ([writes-retry-from-an-outbox](../../kb/entries/writes-retry-from-an-outbox.md)).
- **`PendingInvitation`** becomes a union on `kind`:
  - `{ kind: 'person', invitationId, userId, name, role, createdAt }`;
  - `{ kind: 'address', invitationId, email, role, createdAt }`.

  `fetchInvitations` maps a row with `email` set to `address`. Withdrawal is still
  `withdrawInvitation(invitationId)` for both kinds (step 1).
- **[limits.ts](../../../src/lib/limits.ts):** `MAX_EMAIL_INVITES_PER_DAY = 10` and the code
  `IE001`, beside `LIMIT_CODES`.
- **[serverMessages.ts](../../../src/lib/serverMessages.ts):** map step 1's two new `raise`s:
  - `22023` `that is not an email address`;
  - `IE001` `you can invite 10 people by email a day`, as a `plural` over
    `MAX_EMAIL_INVITES_PER_DAY`. The number is never read out of the text, as the file's header says.

  The drift test (`serverMessages.test.ts`) reads the migrations, and must pass with both mapped.

## `UserAutocomplete`

[UserAutocomplete.tsx](../../../src/components/UserAutocomplete.tsx):
- When the trimmed query `isEmailAddress`, show the address row from step 2 **first**, above
  whatever the name search returns. The name search still runs on the same query.
- Choosing the address row selects `{ kind: 'address', email }`. The selection type becomes a union
  with today's `UserSuggestion`.
- The row's role and accessibility label are step 2's
  ([queries-go-through-a11y-labels](../../kb/entries/queries-go-through-a11y-labels.md)).
- **The row shows the address lowercased**, and selects it so. The field keeps
  `autoCapitalize="words"` for names, so iOS types `Anna.kowalska@…`; the database lowercases
  anyway (step 1).
- **The address cue** (its log has the exact strings, style and measures):
  - the placeholder becomes `Name or email`, and the field's accessibility label too, in place of
    the shared `Name` message;
  - **the no-match line**: the card holds only that text when the name search answered `[]` for the
    current trimmed query, the query is 3+ characters (`MIN_QUERY_LENGTH`) and has no `@`, and
    nothing is selected. Never while the debounce or the search is pending, never on a failed search
    (`users: null`), and never for an address (the address row shows instead). Plain text, not
    pressable, with no role.

## `SharingScreen`

[SharingScreen.tsx](../../../src/screens/SharingScreen.tsx):
- **Invite:**
  - a person selection calls `inviteToList`, as today;
  - an address selection calls `inviteByEmail` with the header picker's role.
  - Success, refusals and a revoked session go through the same path `inviteToList`'s do: the
    field clears, `serverMessage` shows the refusal, and a revoked session redirects.
  - `IE001` shows its message where refusals show today.
  - **`dailyCapReached`** shows step 2's daily-cap note after the success, as drawn. The invitation
    is still on *Invited*.
- ***Invited:***
  - an `address` row draws step 2's design: the address, wrapped as settled, with the avatar
    stand-in, the role badge, `Invited {age}` and `×`;
  - **the hint (D9)** goes under an address row whose `createdAt` is at least 3 days before the
    screen's read time. Put the 3 in a named constant; ages move at the next read, as today;
  - the withdraw confirm and its VoiceOver labels name the address, with step 2's text.
- **Nothing else on the screen changes.** Name invitations, the roster and the role picker behave as
  today.

## Messages

- Every new string goes through Lingui with a comment, following
  [lingui-message-conventions](../../kb/entries/lingui-message-conventions.md). An address is
  inserted as typed, so say so in the comment. Then run `npm run i18n:extract`.
- **One translation run for both catalogs**: the app's new messages and step 3's `invite-*` email
  messages, with `node scripts/translate.mjs`.
  - It costs money. **Ask the owner first, and run it only on their go-ahead.** Each run, retries
    included, needs its own yes.
  - Then run `npm run i18n:compile` and `node scripts/build-email.mjs`, and `npm run i18n:check`
    must pass.
  - If the owner defers the run, say so in the log. The app then shows English for the new strings,
    and the email is English.

## Tests (jest)

Remember that RNTL 14 needs `await` on `render` and `fireEvent`.

- `isEmailAddress`: step 1's accepted and refused cases.
- `inviteByEmail`:
  - `200` is success, with `dailyCapReached` read from the body, and false when absent;
  - a 4xx keeps its `code` and the server's words;
  - 403 `42501` with the session message sets `sessionRevoked`;
  - a failed fetch is status 0, retryable;
  - `deleteAccountWithApple`'s existing tests pass unchanged.
- `fetchInvitations` maps both kinds.
- `UserAutocomplete`:
  - an address query shows the address row first, beside name matches;
  - a non-address query shows none;
  - choosing it selects the address, lowercased;
  - the field's placeholder and label are `Name or email`;
  - an empty answer shows the no-match line verbatim; a failed search, a pending one, a query of 2
    characters and a query holding `@` show none; a non-empty answer shows rows, not the line.
- `SharingScreen`:
  - inviting an address calls `inviteByEmail` with the role, and clears the field;
  - `IE001` shows the cap message;
  - `dailyCapReached` shows the daily-cap note, and without it there is none;
  - a revoked session redirects;
  - an address row shows the address and no name;
  - the hint shows at 3 days and not at 2;
  - withdrawing an address row confirms with the address and calls `withdrawInvitation`.
- `serverMessages`: the drift test passes, and both new refusals render in English.

## Verification

- Before launching, read `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET` and check for any Metro already on
  8081 ([supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md)).
  Run against local.
- **Run the full flow in the browser** on the local stack, with two browser contexts and codes from
  Mailpit:
  1. O invites a fresh address as writer. The *Invited* row shows the address, and Mailpit has one
     email.
  2. In the second context, sign up with **that exact address**, using the code from Mailpit. Pick a
     name. Notifications shows O's invitation, dated when it was sent. Accept.
  3. O's Sharing now shows the new member on the roster and no *Invited* row. O's Notifications
     shows the acceptance.
  4. O invites an existing account's address. The invitee gets a notification and Mailpit gets no
     email. O's row shows the address, never the name.
  5. O withdraws an address invitation, and the row goes on every owner's screen.
  6. Set an address invitation's `created_at` back 3 days with `psql`: the hint shows.
  7. The 11th address that day shows the cap message.
  8. Seed 30 `emailed` log rows with `psql`. Inviting a fresh address and an existing account's
     address both show the daily-cap note, and Mailpit gets nothing.
- **Looks.** [phone-is-the-product](../../kb/entries/phone-is-the-product.md) signs looks off on the
  iOS simulator. In tasks 29 and 32 the user had them checked on web at 390×844 instead, so **ask
  the user which** before booting the simulator. Shoot only the changed states, in Day and Night,
  and compare them with step 2's images:
  - the empty bar's placeholder, and the no-match line;
  - the address row in the suggestions;
  - *Invited* with an address row, a long address and the hint;
  - the withdraw confirm;
  - the cap refusal;
  - the daily-cap note.
- `npm test`, `npm run typecheck`, `npm run i18n:check` pass. `npm run kb:audit` passes, or each
  failure is named.

## After this step

Write `implementation-log-step-4.md`, ending in **KB candidates**. Then run `/librarian deposit 47`.

## KB impact

| entry | change |
|---|---|
| scope-boundaries | **In:** inviting an email address (task 47, D1–D10): an account that has it gets an ordinary invitation, in-app only; otherwise `email_invitations` holds it, and an account created with that exact address claims it; one email, in the inviter's language, from `invite.`; the three caps, with the overall one announced on Sharing; an opt-out; the address shown on *Invited*, never the name. **Still out:** the suggestion's Options 1, 3 and 4 (a "Send app link" share sheet, Supabase's built-in invite, invite links); claim codes; address normalisation beyond lowercase; telling the inviter whether an email went, beyond the overall cap. Replace the entry's "inviting someone with no account (`list_invites`)… out" and its "database limits" paragraph |
| supabase-client-module-boundary | one shared decoder for Edge Function failures, used by `deleteAccountWithApple` and `inviteByEmail` |
| session-revoked-write-redirects | `inviteByEmail` is one more synchronous caller, through `SharingScreen`'s existing check |
| writes-retry-from-an-outbox | invitations by address stay out of the outbox |
| phone-is-the-product | the changed Sharing states, and where they were checked (simulator or web) |
| lingui-message-conventions | whatever the run taught about addresses inside messages |
