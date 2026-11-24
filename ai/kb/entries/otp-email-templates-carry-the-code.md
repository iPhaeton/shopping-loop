---
id: otp-email-templates-carry-the-code
title: OTP's code email is one generated template, in the account's saved locale, wired to both the confirmation and magic_link slots — under autoconfirm a new address gets magic_link too; never hand-edit it, its subjects or the invitation's generated module, a language is complete per email, and the code must stay the first six-digit run
type: gotcha
status: current
tags: [supabase, auth, email, otp, maestro, i18n]
sources: [ai/tasks/2/implementation-log-step-2.md, ai/tasks/5-supabase-cloud/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-2.md, ai/tasks/27-sign-in-email/implementation-log-step-1.md, supabase/config.toml, ai/tasks/29-languages/implementation-log-step-6.md, 1b1ded3, scripts/build-email.mjs, ai/tasks/47-invite-by-email/implementation-log-step-3.md, ai/tasks/47-invite-by-email/implementation-log-step-5.md]
last_verified: 2026-11-23
verify: test "$(grep -c '^content_path = "./supabase/templates/otp-code.html"' supabase/config.toml)" = 2 && awk '/\*\/ -}}/{f=1;next} f' supabase/templates/otp-code.html | grep -q '{{ .Token }}' && ! grep -q '<!--' supabase/templates/otp-code.html && grep -qx '{{ $l := or .Data.locale "en" -}}' supabase/templates/otp-code.html && test "$(grep -c "^subject = '{{ \$l := or .Data.locale \"en\" }}.*{{ else }}Your ShoppingLoop sign-in code{{ end }}'$" supabase/config.toml)" = 2 && node scripts/build-email.mjs --check >/dev/null
related: [cloud-auth-mail-goes-through-resend, supabase-local-stack, supabase-config-push-sends-the-whole-root, scope-boundaries, maestro-drives-the-native-ui, shoppingloop-is-the-visible-name-only, email-language-is-the-saved-account-locale]
indexed: false
---

Supabase's stock auth emails send `{{ .ConfirmationURL }}` — a magic link. `verifyOtp` has nothing
to do with a link; it needs the six-digit `{{ .Token }}`. So
[supabase/templates/otp-code.html](../../../supabase/templates/otp-code.html) renders the token, and
`supabase/config.toml` points **two** template slots at it, each with its own `subject`:

```toml
[auth.email.template.confirmation]
[auth.email.template.magic_link]
```

**The template and both subjects are generated — never edit them by hand.**
`scripts/build-email.mjs` writes them from the email catalog (`supabase/templates/locales`, declared
in `supabase/templates/otp-code.messages.ts`, with each message's `context` naming its block).
Change a message or the generator, then run `node scripts/build-email.mjs`; `npm run i18n:check`
runs it with `--check` and fails while any output is stale. Every text is a choice on `.Data.locale`
(`{{ $l := or .Data.locale "en" -}}`, then one `if eq $l "…"` per language, English as the `else`).
Subjects are TOML literal strings (`'…'`), so no translation may contain `'`. Which
locale an account has saved is [email-language-is-the-saved-account-locale](email-language-is-the-saved-account-locale.md).

**The catalog carries two emails, and completeness is judged per email.** The invitation's
`invite-*` messages (`supabase/templates/invite-email.messages.ts`) share it, and the generator
writes a third output, `supabase/functions/_shared/inviteEmail/` — `index.ts`, `constants.ts` and
`types.ts`, split as the coding rules split any module — also never edited by hand, also covered by
`--check`. A language with any of the sign-in email's own messages
untranslated gets that email in English throughout; it joins `INVITE_LOCALES` only when its eleven
`invite-*` messages and the shared `footer` are all translated. (The eleventh, `invite-privacy`, is
small print between the opt-out and the footer linking the Privacy Policy — the email informs a
non-user, GDPR Art. 14 — through `privacyUrl`, which must match the app's `siteUrl`;
[site-pages-markdown-conventions](site-pages-markdown-conventions.md).) So an untranslated invitation never
sends a sign-in email back to English. The invitation is rendered by the `invite-by-email` function,
not GoTrue: no Go template, multipart HTML and text, `{name}`/`{email}`/`{optOutUrl}` filled in one
pass, in the inviter's saved locale when `isInviteLocale` accepts it and English otherwise. Both
emails share `scripts/email/render.mjs`'s `frame`; the six-digit, Go-comment and TOML-apostrophe
rules below are the sign-in email's alone.

**Confirmed on GoTrue v2.196.0:** subjects are rendered as templates; `.Data` is the user's metadata
in both `magic_link` and `confirmation`; a missing, empty, null, unknown or `pseudo` locale gives
the English email byte for byte.

**Which slot GoTrue picks — measured, and it has flipped.** The root config has had
`enable_confirmations = false` since `e2623c2`, so GoTrue runs with `GOTRUE_MAILER_AUTOCONFIRM=true`.
Under that, GoTrue v2.196.0 (task 27, 2026-10-07) sends **`magic_link` to a brand-new address
too**: `/otp` signs the user up already confirmed, logs them in, then sends a recovery-type token
through `magic_link`. `confirmation` is reached only by a user who exists *unconfirmed* — an admin
create with `email_confirm: false`, then `POST /auth/v1/resend {"type":"signup"}`; an unconfirmed
user who calls `/otp` is confirmed on the spot instead. Task 2's log recorded the opposite under an
older GoTrue. Production inherits `enable_confirmations = false` (no override in
`[remotes.production]`), so it very likely behaves the same; **not observed on cloud.**

**Both slots stay wired anyway.** It costs nothing, and a config change (turning confirmations on)
or a GoTrue change would route new users back through `confirmation` — where a stock template would
ship an unusable link while every returning-user test passes. To exercise `confirmation` locally,
use the `/resend type=signup` route above. `verifyOtp({ type: 'email' })` accepts the code from
either slot, so the client needs no new-user branch. GoTrue fills `{{ .Email }}` in both.

**The template's rationale is a Go template comment, `{{/* … */ -}}`, never `<!-- -->`.** An HTML
comment went out in every email; the Go comment renders to nothing, and `-}}` trims the newline.
The comment names fields **without braces** (`.ConfirmationURL`, `.Token`): a braced copy inside it
would let a grep for `{{ .Token }}` pass with the code gone from the body — which is why `verify:`
looks for the token only after the comment closes, and fails on any `<!--`.

**The code must stay the first standalone six-digit run in the email's text** — and it is, in all
21 catalogs. `.maestro/scripts/mailpit-code.js` and `.maestro/seed.mjs` take the first
`\b(\d{6})\b` in Mailpit's `Text` field, which Mailpit derives from the HTML
([maestro-drives-the-native-ui](maestro-drives-the-native-ui.md)). The recipient's address sits
*above* the code, so a test address with a bounded six-digit run (`a.123456@…`, `x+123456@…`) would
yield the wrong code — no current address does. For the same reason the template uses no all-digit
hex colours (`#1c1c1e`, not `#111111`), and a translation must not put a six-digit number before it.

**The sign-in email is HTML only** — one `text/html` quoted-printable part, no `text/plain`, no
multipart. That is what GoTrue sends for a single template; it was not worked around.

**Both slots stay at the root of `config.toml`, and that is how they reach production.** Unset keys
under `[remotes.production]` inherit from the root, so a `config push` carries both overrides and
both subjects to the cloud project; a restated copy would be a second thing to keep in sync, and a
third `content_path` line fails this entry's check (it counts exactly two). See
[supabase-config-push-sends-the-whole-root](supabase-config-push-sends-the-whole-root.md). The
current, multilingual template and subjects were pushed by the owner on 2026-10-14. Auth → Emails
in the dashboard labels the slots "Confirm sign up" and "Magic link or OTP".

**What is proven on cloud:** sends to existing addresses through Resend
([cloud-auth-mail-goes-through-resend](cloud-auth-mail-goes-through-resend.md)), which exercise
`magic_link` only. Whether a fresh cloud address also gets `magic_link` is inferred from the config,
not observed. Treat "the templates are correctly wired" and "device sign-in works end to end" as
separate claims.

**What to do:** any further auth email (email change, recovery) needs the same treatment before it
is used with `verifyOtp`. After regenerating the template or subjects, `stop && start` the local
stack and check what kong actually serves — [supabase-local-stack](supabase-local-stack.md). Retire
this entry if the app ever stops using email OTP.

**Demoted out of `INDEX.md` at step 11** (`indexed: false`), not retired: still checked every audit,
found by `/librarian ask`, and linked from [supabase-local-stack](supabase-local-stack.md), where
anyone touching sign-in mail starts.
