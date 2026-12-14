# Step 6 — implementation log (2026-10-14): the sign-in code email in every language

Spec: [description-step-6.md](description-step-6.md). Decisions D1–D14: [description-step-1.md](description-step-1.md).

**Status.** Uncommitted. The user signed off the Mailpit shots, pushed the config to production (diff below)
and checked a code email on the phone. `/librarian deposit 29` was not run (step 7).

**The user's override:** "No simulator for testing." The app was checked on web (Playwright, Chromium,
390×844) against the local stack, and the email in local Mailpit. There was no native or Maestro run.

**Also this session:** [implementation-log-step-5.md](implementation-log-step-5.md) was written first. The user
had committed step 5 (`d7d66a4`) without it, and step 7 stops on a missing log.

## What was built

| file | role |
|---|---|
| `src/i18n/locales.ts` | `isAppLocale(tag)`: one of the 21 shipped catalogs, never `pseudo`. |
| `src/state/SessionContext.tsx` | `requestCode` sends `options: { shouldCreateUser: true, data: { locale } }`, with `locale` taken from `i18n.locale` (`@lingui/core`). With pseudo active, `data` is left out. |
| `src/state/useAccountLocale.ts` | The hook. With a session (`signedIn` or `nameRequired`), when `user_metadata.locale` ≠ the active app locale, it writes `{ locale }`. Effect deps are `[userId, active, saved]`: once per session start, again on a language switch, no in-session retry after a failure, and nothing after the matching `USER_UPDATED`. |
| `App.tsx` | `<AccountLocale />`, a null component inside `SessionProvider` that calls the hook. |
| `src/lib/userMetadata.ts` | `saveUserMetadata(data)`: every `updateUser({ data })` from this device chained after the previous one (see Measurements). Used by the hook and by `appleSignIn.ts`'s `saveSuggestedName`. |
| `supabase/templates/otp-code.messages.ts` | Six `msg` descriptors, nothing imports it. `context` names the block: `subject`, `heading`, `intro` (`{email}`), `expiry`, `safety`, `footer` (`<0>{address}</0>`). The English is task 27's verbatim. |
| `lingui.config.ts` | A second catalog, `supabase/templates/locales/{locale}/messages`, whose `include` is that one file. The app catalog's `include` (`src`, `App.tsx`) never reached it. |
| `supabase/templates/locales/*/messages.po` | The email catalog: 22 `.po` files (`en`, 20 languages, `pseudo`). |
| `.gitignore` | `supabase/templates/locales/*/messages.ts`. `lingui compile` compiles every catalog, but the generator reads the `.po` files, so the compiled email catalogs go unused. |
| `scripts/translate.mjs` | `CATALOGS` (`app`, `email`) and `--catalog` (repeatable, default both). Per catalog: English, `targetCatalog`, `wanted`, `check`, `translateLocale`, sr-Latn regeneration, dry-run rows, review files (`translation-review-email.{json,md}` for the email), the outcome table and "Still missing". The glossary and its context stay the app's. A `--force`/`--message` ID must exist in a selected catalog. A `--message` review skips a catalog holding none of them. App request labels are unchanged; the email's are `translate email de`, etc. |
| `scripts/translate/prompts.mjs` | `translationSystem(entries, glossary, kind = 'app')`, with `EMAIL_TRANSLATION_RULES` for `kind: 'email'` (Apple-account-email register, `{email}` uninflected, `<0>{address}</0>` whole, plain text, no `{{`, no 6+ digit number, typographic ’). `backSystem(kind)` and `compareSystem(entries, kind)`. `shippedLocales()` is split out of `targetLocales()`. The app's three system texts are byte-identical to HEAD's (compared). |
| `scripts/translate/icu.mjs` | `validate({ …, email, context })`. For the email it also rejects `{{`, `\d{6}`, and an ASCII `'` in the `subject`. |
| `scripts/email/render.mjs` | Pure: `toTemplate` (ICU → Go template text; body HTML-escapes `& < >` only; `{email}` → `{{ .Email }}`; `{address}` → the address; `<0>`/`</0>` → task 27's `<a href="mailto:…" style="…">`/`</a>`; throws on `{{`, unknown fields or tags), `choice`, `buildTemplate`, `buildSubject`, `replaceSubjects`. |
| `scripts/build-email.mjs` | Writes `otp-code.html` and the two `subject =` lines from the `.po` files. `--check` fails if either would change. A locale with any empty `msgstr` is left out of every choice, with a warning. |
| `package.json` | `i18n:check` = `node scripts/i18n-check.mjs && node scripts/build-email.mjs --check`. |
| `supabase/templates/otp-code.html` | Generated, 202 lines. |
| `supabase/config.toml` | The two `subject` lines are generated. The comment above them was edited by hand: they and the template are generated and never hand-edited, and the stale "GoTrue picks `confirmation` for a brand-new user" is corrected. |
| tests | New: `useAccountLocale.test.tsx` (10), `userMetadata.test.ts` (2), `scripts/email/render.test.ts` (10). Appended: `locales.test.ts` +1 (`isAppLocale`), `icu.test.ts` +4. Edited: one assertion, `SignInScreen.test.tsx`, whose expected `signInWithOtp` options gained `data: { locale: 'en' }` (a call shape, not English copy). |

### The generated template

- **Order:**
  - the rationale `{{/* … */ -}}` (fields named without braces);
  - then `{{ $l := or .Data.locale "en" -}}`;
  - then task 27's document, line for line.
- **Each text** (`<html lang>`, `<title>` from the subject, h2, the four paragraphs) is a choice, one language per
  line:
  ```
  <h2 style="…">
        {{- if eq $l "de" -}} Dein Anmeldecode für ShoppingLoop
        {{- else if eq $l "fr" -}} …
        {{- else -}} Your ShoppingLoop sign-in code
        {{- end -}}
      </h2>
  ```
  The trim markers make it render exactly as inline text would.
- **With no translations** each choice is the bare English. The output is then task 27's body plus the one
  `$l` line.
- **The order** is `LOCALES` minus `en`, with `sr-Latn` included.
- **The subject** is
  `subject = '{{ $l := or .Data.locale "en" }}{{ if eq $l "de" }}…{{ else }}Your ShoppingLoop sign-in code{{ end }}'`.
  It is a TOML literal string, not HTML-escaped, and the generator refuses `'` or a newline in it.

## Measurements (local stack: GoTrue v2.196.0, Mailpit v1.30.2)

- **Concurrent metadata writes lose one.**
  - Test: 20 pairs of concurrent `PUT /auth/v1/user`, `{full_name}` and `{locale}`, for one user.
  - Result: **20 of 20 lost a key** (10 `full_name`, 10 `locale`). 5 sequential pairs lost none.
  - Cause: GoTrue merges `data` read-modify-write with no lock, and auth-js 2.112.4 is lockless by default
    (`updateUser` → `_updateUser` directly; `_acquireLock` only with a custom `lock`).
  - Why it matters: Apple's first sign-in saves the only copy of the name Apple sends (`saveSuggestedName`) at
    the moment the session start saves the language. Hence `saveUserMetadata`'s queue.
- **`/otp`'s `data`** becomes a **new** account's `raw_user_meta_data` before the first email renders. It is
  **ignored for an existing account**: the race user's `locale: "s4"` and `full_name` were unchanged after an
  `/otp` with `{locale: "xx", full_name: …}`. A returning user's email therefore follows the language saved at
  their last session (the accepted limit). Seen on web: maya3's first Polish-UI request got English, because
  the saved value was still `en`.
- **GoTrue renders subjects as templates.** The German subject arrived as "Dein Anmeldecode für ShoppingLoop",
  not as template source.
- **`.Data` is the user's metadata in both slots:**
  - `magic_link`, which a new address gets under autoconfirm;
  - `confirmation`, reached by an admin-created unconfirmed user with `user_metadata {locale: 'de'}` then
    `POST /auth/v1/resend {type: 'signup'}`. It sent German.
- **`or .Data.locale "en"` and the `else` branch** give the English email, **byte for byte equal to the
  pre-change baseline**, for each of:
  - metadata without `locale`;
  - `'{}'`;
  - `null`;
  - `{"locale":"xx"}`;
  - `{"locale":"pseudo"}`.

  The baseline was task 27's email, captured from Mailpit before any change. The comparison was of `HTML`,
  `Text` and `Subject`, with the address and code normalised. No 500s.
- **The English-only build** (before translation) also matched the baseline byte for byte, for a no-locale user
  and for a new `de` address.

## Runs and costs

The user ran `.playwright-mcp/step6/translate-email.sh` in their terminal: the dry run, a `y` prompt, the
translation, then the review. Outputs: `/tmp/translate-s6-{1-dry-run,2-translate,3-review}.txt`.

| run | estimate | spent |
|---|---|---|
| translation, 19 requests (6 messages each) | $0.78 | $0.36 |
| review: back-translation and comparison, 38 requests | $1.50 | $0.25 |
| **total** | $2.28 | **$0.61** |

- **Results:** 114 translations written, 0 rejected, 0 flagged. The review flagged 0 of 114.
- **Prompt cache:** `de` wrote the cache; the other 18 each read 6,055 cached tokens. Review requests read no
  cache, because each system text is below the minimum.
- **Before the paid run,** the whole email path was exercised offline: dry run, translate, sr-Latn, compile,
  review. It ran through a stand-in SDK, `node --import` with a resolve hook mapping `@anthropic-ai/sdk` to a
  fake. It cost nothing, and the fake's catalogs and review files were then removed.

**The subjects as written** (the heading is the same text in every language):

| locale | subject |
|---|---|
| de | Dein Anmeldecode für ShoppingLoop |
| fr | Votre code de connexion ShoppingLoop |
| es | Tu código para iniciar sesión en ShoppingLoop |
| it | Il tuo codice di accesso a ShoppingLoop |
| pt-PT | O seu código para iniciar sessão na ShoppingLoop |
| sv | Din inloggningskod för ShoppingLoop |
| nb | Påloggingskoden din for ShoppingLoop |
| fi | ShoppingLoop-kirjautumiskoodisi |
| pl | Twój kod logowania do ShoppingLoop |
| cs | Váš přihlašovací kód pro ShoppingLoop |
| sk | Váš prihlasovací kód pre ShoppingLoop |
| sl | Vaša koda za prijavo v ShoppingLoop |
| hr | Vaš kôd za prijavu u ShoppingLoop |
| hu | A ShoppingLoop bejelentkezési kódod |
| sr-Cyrl | Ваш код за пријаву на ShoppingLoop |
| sr-Latn | Vaš kod za prijavu na ShoppingLoop (transliterated) |
| be | Ваш код для ўваходу ў ShoppingLoop |
| ru | Ваш код для входа в ShoppingLoop |
| uk | Ваш код для входу в ShoppingLoop |
| bg | Вашият код за вход в ShoppingLoop |

The tone matches the step-4 glossary: de "du", cs formal, hu informal, ru capitalised "Вы". fr and it use ’.

## Decisions

- **`context` as the block key.** Subject and heading share their English, so they need distinct contexts
  anyway. Naming every message's block lets the generator find it without restating the English anywhere.
- **The generator reads `.po` files, not compiled catalogs.** A `.mjs` script cannot import the compiled
  TypeScript, and the `.po` gives source and translation directly. So the compiled email `messages.ts` are
  gitignored, not committed.
- **A partly translated locale is left out whole.** Mixing languages within one email would be worse than
  English throughout.
- **The hook lives in `App.tsx`, not in `SessionProvider`.** Seven suites (SessionContext, Sharing,
  Notifications, SetName, SignIn, Account, `catalogs`/`pseudo`) render `SessionProvider` with a session and an
  `auth` mock without `updateUser`. A write inside the provider would have broken them, or would have needed a
  swallow-everything `catch`.
- **Pseudo is never saved or sent.** Its email would be English anyway, and a dev tester's account would keep
  `pseudo`.
- **Escaping:** only `& < >`. Escaping `'` would change task 27's `didn't` bytes, while the rendered text stays
  the same.

## Problems hit

- **A fake app-catalog review** (`--review --message LtI9AS`, to test that the email catalog is skipped)
  appended a round to `translation-review.{json,md}`. Both were restored with `git checkout`.
- **The email review report named `translation-review.json`.** It now names its own catalog's JSON.
- **`tsc`:** `replaceSubjects` imported from `.mjs` is `any`, so `.split` callbacks were implicit `any`. Typed
  the result in the test.
- **`max_frequency = "1s"`** answered 429 to an `/otp` sent within a second of the previous one for the same
  address. Scripts now pause between requests.
- **KB check now failing:** `shoppingloop-is-the-visible-name-only`'s `verify:` greps
  `<h2[^>]*>Your ShoppingLoop sign-in code</h2>` and exactly two `subject = "Your ShoppingLoop sign-in code"`.
  The generated choices and literal strings break that form. The fact holds (the brand is unchanged in every
  language's text), but the check must change. Left for the librarian (step 7).

## Verification

- **Mailpit, all 21 catalogs.** A new address `i18n-s6-a-<locale>@example.com` per locale, through `/otp` with
  `data.locale` (none for `en`). Each passed:
  - the subject is the catalog's;
  - `<html lang="<locale>">`;
  - h2 and all four paragraphs match the escaped catalog text, with `{email}` filled;
  - the support link is present;
  - no `{{`, `<no value>` or `$l` in HTML, Text or Subject;
  - the first `\b\d{6}\b` in Text verified with `/verify` and signed in.

  sr-Latn came in Latin script and be in Cyrillic.
- **Web (Playwright, 390×844, local):**
  - **New address in German:** after `__setDevLocale('de')`, `i18n-s6-web-de@example.com` got the German email,
    so its metadata already held `de` when it rendered. The code signed in, to Set name in German.
  - **maya3:**
    - The restored English session saved `en` (she had no `locale`).
    - Signed out, switched to `pl`, signed in. The email was English (saved `en`), and the sign-in saved `pl`.
    - Signed out, switched to `device` (English), asked for a code: **the Polish email**. Its code signed in, and
      the session saved `en`.
  - **The merge:** `i18n-s6-race@example.com` (metadata `full_name: "seq 4"`, `locale: "s4"`) signed in from the
    English UI. psql showed `locale: en` and `full_name: seq 4` kept, and Set name prefilled "seq 4".
- **Shots, signed off by the user:**
  [mailpit-de.png](screenshots/step-6/mailpit-de.png) and [mailpit-pl.png](screenshots/step-6/mailpit-pl.png).
- **Checks:**
  - `npx jest`: 52 suites, 1,190 tests pass;
  - `npm run typecheck` is clean;
  - `npm run i18n:check` passes: sync, compiled, and email with 20 languages besides English;
  - `npm run kb:audit`: `otp-email-templates-carry-the-code` passes. The same six entries fail as at step 5,
    plus `shoppingloop-is-the-visible-name-only` (above);
  - the browser console showed only the pre-existing warnings (Google sign-in on web, `pointerEvents`).
- **Production (the user):**
  - The user ran `npx supabase config push` at their terminal and pasted the printed diff afterwards.
  - It changed exactly what was expected: the `subject` and `content` of `[email.template.confirmation]` and
    `[email.template.magic_link]`, and nothing else. API and DB config were unchanged.
  - The diff, verbatim apart from the four `content` values (each a whole template on one escaped line):

    ```
    Loading config override: [remotes.production]
    Pushing config to project: gvosanjceygakbubjfkv
    Remote API config is up to date.
    Remote DB config is up to date.
    Updating Auth service with config: diff remote[auth] local[auth]
    --- remote[auth]
    +++ local[auth]
    @@ -58,12 +58,12 @@
     otp_expiry = 3600
     [email.template]
     [email.template.confirmation]
    -subject = "Your ShoppingLoop sign-in code"
    -content = "<task 27's otp-code.html, as committed at d7d66a4>"
    +subject = "{{ $l := or .Data.locale \"en\" }}{{ if eq $l \"de\" }}Dein Anmeldecode für ShoppingLoop{{ else if eq $l \"fr\" }}Votre code de connexion ShoppingLoop{{ else if eq $l \"es\" }}Tu código para iniciar sesión en ShoppingLoop{{ else if eq $l \"it\" }}Il tuo codice di accesso a ShoppingLoop{{ else if eq $l \"pt-PT\" }}O seu código para iniciar sessão na ShoppingLoop{{ else if eq $l \"sv\" }}Din inloggningskod för ShoppingLoop{{ else if eq $l \"nb\" }}Påloggingskoden din for ShoppingLoop{{ else if eq $l \"fi\" }}ShoppingLoop-kirjautumiskoodisi{{ else if eq $l \"pl\" }}Twój kod logowania do ShoppingLoop{{ else if eq $l \"cs\" }}Váš přihlašovací kód pro ShoppingLoop{{ else if eq $l \"sk\" }}Váš prihlasovací kód pre ShoppingLoop{{ else if eq $l \"sl\" }}Vaša koda za prijavo v ShoppingLoop{{ else if eq $l \"hr\" }}Vaš kôd za prijavu u ShoppingLoop{{ else if eq $l \"hu\" }}A ShoppingLoop bejelentkezési kódod{{ else if eq $l \"sr-Cyrl\" }}Ваш код за пријаву на ShoppingLoop{{ else if eq $l \"sr-Latn\" }}Vaš kod za prijavu na ShoppingLoop{{ else if eq $l \"be\" }}Ваш код для ўваходу ў ShoppingLoop{{ else if eq $l \"ru\" }}Ваш код для входа в ShoppingLoop{{ else if eq $l \"uk\" }}Ваш код для входу в ShoppingLoop{{ else if eq $l \"bg\" }}Вашият код за вход в ShoppingLoop{{ else }}Your ShoppingLoop sign-in code{{ end }}"
    +content = "<this step's generated otp-code.html>"
     content_path = "./supabase/templates/otp-code.html"
     [email.template.magic_link]
    -subject = "Your ShoppingLoop sign-in code"
    -content = "<task 27's otp-code.html, as committed at d7d66a4>"
    +subject = "<the same as confirmation's>"
    +content = "<this step's generated otp-code.html>"
     content_path = "./supabase/templates/otp-code.html"
     [email.smtp]
     enabled = true
    ```

  - **How production stores it.** The CLI's diff shows the subject as a TOML *basic* string with the template's
    quotes escaped. The literal-string form is only how `config.toml` writes it.
  - **Before this push,** production's `content` began with task 27's rationale ("…since a brand-new user gets
    the latter"). That confirms production had task 27's template, pushed 2026-10-07.
  - **The phone check:** the user asked for a code on their phone (cloud) with the app in **Polish**. Reported:
    "The email arrived in the correct language, the body was correct, to the inbox." So the cloud path (Resend)
    delivers the generated template, and the locale the app saved on the cloud account reached `.Data`.

## State left

- **Local database:**
  - new accounts `i18n-s6-baseline`, `-race`, `-a-<locale>` (21), `-web-de`, `-en-only-de`, `-confirm-de`,
    `-de-/sr-latn-/be-/xx-<stamp>`, `-new-<ms>` and `-confirm-<stamp>@example.com`;
  - `i18n-s6-baseline`'s metadata is `{}`;
  - maya3's `user_metadata.locale` is `en`.
- **Mailpit** holds all the step's emails.
- **Services:** web server, Supabase (data kept, never `db reset`) and Docker were stopped, and the browser
  closed, after this log.
- **Scratch files:**
  - `.playwright-mcp/step6/translate-email.sh` (gitignored);
  - the session scratchpad's `s6/` (lib, baseline, race, mechanics, every-language and fake-SDK scripts);
  - `/tmp/translate-s6-*.txt` will not survive a reboot; its numbers are above.

## KB candidates

| entry | change |
|---|---|
| otp-email-templates-carry-the-code | `otp-code.html` and both `subject` lines are **generated** by `scripts/build-email.mjs` from the email catalog (`supabase/templates/locales`, declared in `supabase/templates/otp-code.messages.ts`, `context` = block). Never edit them by hand; `npm run i18n:check` runs `build-email.mjs --check`. Every text is a choice by `.Data.locale` (`{{ $l := or .Data.locale "en" -}}`, trimmed `{{- if eq $l "de" -}}` lines, English as `else`). A locale with any untranslated message is left out whole. **Confirmed on GoTrue v2.196.0:** subjects are rendered as templates; `.Data` is the user's metadata in both `magic_link` and `confirmation`; a missing, empty, null, unknown or `pseudo` locale gives English byte for byte. The code is still the first six-digit run in all 21 catalogs. Subjects are TOML literal strings (`'…'`, so no `'`). The stale "brand-new user gets confirmation" comments in `config.toml` and the template are corrected. Pushed to production by the owner on 2026-10-14. The diff showed only the two templates' `subject` and `content` (recorded in this log), and production stores the subject as a basic string. A code requested from the phone in Polish arrived in Polish, subject and body, to the inbox (Resend). |
| support-address-and-mail-domains | The email footer's address is the `{address}` placeholder inside `<0>…</0>` in every language, filled by the generator: never translated. |
| new: the app saves `user_metadata.locale` | New address: `signInWithOtp({ options: { data: { locale } } })` from `i18n.locale`, which GoTrue applies only when it creates the user. Signed in: `useAccountLocale` (mounted in `App.tsx`) writes it when it differs, at session start and on a language change, with no in-session retry. Pseudo is never saved. **Accepted limit:** `/otp`'s `data` is ignored for existing accounts, so a signed-out user's email is in their last session's language, and the first after a device-language change arrives in the old one. Apple and Google sign-ins never send this email. |
| new: metadata writes are serialized | GoTrue's `PUT /user` merges `data` read-modify-write with no lock; 20/20 concurrent pairs lost a key (local, 2026-10-14). auth-js 2.112.4 is lockless by default, so it does not queue `updateUser`. Every metadata write goes through `src/lib/userMetadata.ts` `saveUserMetadata`, used by Apple's `full_name` save and the locale write. A new writer must use it too. |
| new: the translate script has two catalogs | `node scripts/translate.mjs --catalog app|email` (default both). The email catalog has its own rules (`EMAIL_TRANSLATION_RULES`), rejections (`{{`, six digits, `'` in the subject) and review report (`translation-review-email.{json,md}`). The glossary stays the app's. A full email run cost $0.61 (19 × 6 messages plus review, 2026-10-14). The compiled email catalogs are gitignored, because the generator reads `.po`. |
| shoppingloop-is-the-visible-name-only | Its `verify:` now fails, but the fact is unchanged. It greps the inline English `<h2>` and two `subject = "Your ShoppingLoop sign-in code"` lines; the generated choices and literal strings changed that form. The check needs rewriting, e.g. against the English `msgid`s in `supabase/templates/locales/en/messages.po`, or the `else` branches. |
| environment | Offline rehearsal of a paid script: `node --import <register.mjs>` with a `resolve` hook mapping `@anthropic-ai/sdk` to a stand-in exercises a whole run for free. Local `/otp` answers 429 within `max_frequency = "1s"` of the previous email to the same address. |
