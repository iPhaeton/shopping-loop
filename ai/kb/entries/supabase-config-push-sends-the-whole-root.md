---
id: supabase-config-push-sends-the-whole-root
title: config push sends the whole root config — two identical remote blocks (production, staging) hold only what differs, a push names its --project-ref, and there is no dry run
type: gotcha
status: current
tags: [supabase, config, auth, deployment, cloud]
sources: [ai/tasks/5-supabase-cloud/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-1.md, ai/tasks/6-custom-smtp/implementation-log-step-2.md, ai/tasks/12-rename-shoppingloop/implementation-log-step-1.md, supabase/config.toml, ai/tasks/35-testflight-staging/implementation-log-step-1.md]
last_verified: 2026-10-23
verify: test "$(awk '/^\[/{f=($0=="[remotes.production]")} f&&/^project_id = /' supabase/config.toml)" = 'project_id = "squnmieznquwjqchhxrc"' && test "$(awk '/^\[/{f=($0=="[remotes.staging]")} f&&/^project_id = /' supabase/config.toml)" = 'project_id = "gvosanjceygakbubjfkv"' && test "$(awk '/^\[/{f=($0=="[remotes.production.storage.vector]"||$0=="[remotes.staging.storage.vector]")} f&&/^enabled = /' supabase/config.toml | grep -c '^enabled = false$')" = 2 && test "$(grep -c '^site_url = "shopping-list://"$' supabase/config.toml)" = 2 && test "$(grep -c '^max_frequency = "60s"$' supabase/config.toml)" = 2 && test "$(grep -c '^email_sent = 30$' supabase/config.toml)" = 2 && grep -q '^site_url = "http://127.0.0.1:3000"$' supabase/config.toml
related: [cloud-auth-mail-goes-through-resend, otp-email-templates-carry-the-code, supabase-local-stack, supabase-target-picked-at-runtime, scope-boundaries, shoppingloop-is-the-visible-name-only]
indexed: false
---

`supabase/config.toml` holds the **local** stack at its root. `npx supabase config push` sends that
whole root config to the project it targets, so every key that is only true on this machine reaches
the cloud unless that project's remote block restates it. Left alone, a push would set `site_url` to
`http://127.0.0.1:3000` and let anyone request a fresh sign-in code every second (`max_frequency =
"1s"`, which exists so a Playwright run never waits).

There are **two cloud projects and two remote blocks, kept identical on purpose** so a TestFlight
build behaves like the store build: `[remotes.production]` (`squnmieznquwjqchhxrc`, store builds)
and `[remotes.staging]` (`gvosanjceygakbubjfkv`, the old single project — dev phone and TestFlight).
A change to one block is made to the other in the same edit.

**The link stays on staging; a push names its target.** Production is always `npx supabase config
push --project-ref squnmieznquwjqchhxrc`, never `supabase link`. The CLI prints `Loading config
override: [remotes.production]` when the ref matched a block — no such line means the push is
about to send the bare root.

What makes the block work, and what a push will not tell you:

- **A remote is matched to a project by `project_id`**, not by its name — `production` and
  `staging` are labels. The value under each is that project's cloud ref, not the root's
  `project_id` (which is the local stack's `shopping-list`).
- **Any key left unset inherits from the root.** So the block is a diff, not a copy.
- **There is no `--dry-run`, and the confirmation prompt defaults to Y.** The CLI prints the diff,
  then asks `[Y/n]`; under any automation — piped stdin, a pty, `expect` — that prompt is swallowed
  and the default fires. A push run "just to see the diff" put a throwaway template on production
  once (2026-09-16, reverted within a minute), so **never run it to look**. A human reviews by running
  it *without* `--yes` at a real terminal, where the prompt is the whole review. An agent runs it
  only when the intent is to apply, with **`--yes` explicit** so the outcome is never ambiguous; the
  diff still prints, and that printout goes in the step's log as the record. Before either, source
  `.env` and confirm `RESEND_API_KEY` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` are non-empty —
  both resolve at push time, and an empty one pushes a blank secret over a working one
  ([cloud-auth-mail-goes-through-resend](cloud-auth-mail-goes-through-resend.md)).
- **An agent's push to production is denied by the auto-mode classifier**, even after the owner's
  "Go" (task 35 step 1: `set -a; . ./.env; set +a; … config push --project-ref squnmieznquwjqchhxrc
  --yes`). It was not worked around — hand the command to the owner.
- **The push goes section by section — API, DB, Auth, Storage — and an error stops it there.** The
  root's `[storage.vector] enabled = true` is `supabase init`'s default; a free project answers it
  with 402 at the Storage step. Both remote blocks override it to `false` (the app stores no files
  or vectors).
- **There is no read-back either.** `--debug` logs request URLs, not bodies, and the access token
  `npx supabase login` stores in the macOS keychain is not scoped for the Management API —
  `GET /v1/projects/{ref}/config/auth` and even a plain project list answer `403`. Cloud auth config
  is read only from the dashboard, by eye or driven with Playwright after a human signs in (schema is
  different: [supabase-local-stack](supabase-local-stack.md)).
- **`npx supabase status` is not a schema check on the block, whatever it looks like.** It only errors
  on genuinely malformed TOML (`CliConfigParseError`); an unrecognized key — a typo like `emailz_sent`
  for `email_sent` — is silently dropped and parses clean. That typo would then push as "no change,"
  with no warning from the CLI, `status`, or the push diff, because the key was never recognized in
  the first place. There is also no CLI command that reads a schema back for comparison; the one place
  that answered "is this field name even legal here" during step 6 was `strings -a` on the compiled CLI
  binary (`node_modules/@supabase/cli-darwin-arm64/bin/supabase` ships its schema as inline
  `effect-schema` definitions). That is schema-level confidence only — the push diff and a dashboard
  read-back are still what prove the values themselves are right.

**The inheritance is load-bearing, not laziness.** It is what carries the two `otp-code.html`
template overrides to real inboxes. Restating their `content_path` under either remote block would
duplicate a value that is already correct *and* break
[otp-email-templates-carry-the-code](otp-email-templates-carry-the-code.md), whose check counts
exactly two occurrences of that line in the file. When something must be true in both places, leave
it at the root and let it inherit.

**What is overridden in each block, and why:** `site_url` / `additional_redirect_urls` become `shopping-list://`
(the app's own scheme from `app.json` — there is no web deployment, and the code-based OTP flow
renders neither into an email; they are overridden so a push cannot leak a loopback address. The
scheme stayed `shopping-list` through the ShoppingLoop rename precisely because these keys and
this entry's `verify:` move with it —
[shoppingloop-is-the-visible-name-only](shoppingloop-is-the-visible-name-only.md)),
`[remotes.*.auth.email] max_frequency` becomes `"60s"`, which is what makes
`SignInScreen`'s 60-second resend cooldown a true statement about the server rather than a
client-side hope, `[auth.rate_limit] email_sent` becomes `30`, and `[storage.vector] enabled`
becomes `false`.

**That third override used to be left inheriting, and this entry used to say so.**
`[auth.rate_limit] email_sent` stayed at the root's 2/hour — exactly what the built-in hosted mailer
allows — until [ai/tasks/6-custom-smtp/implementation-log-step-1.md](../../tasks/6-custom-smtp/implementation-log-step-1.md)
enabled the remote `auth.email.smtp` block (Resend) and raised it to 30 in the same push, per
[ai/suggestions/production-supabase.md](../../suggestions/production-supabase.md) §4 — no longer a
proposal, and neither is its phase 2: the verified sending domain landed on 2026-09-17
([cloud-auth-mail-goes-through-resend](cloud-auth-mail-goes-through-resend.md)). 30 is Supabase's
own floor for custom SMTP, not Resend's ceiling (its free plan allows 100/day); treat it as a burst
cap, not an allowance.

**What to do:** adding a key to the root means asking whether it is a *local* truth. If it is,
override it in both blocks in the same edit; a push is the moment the omission becomes the cloud's
problem. The `verify:` command pins each block's ref, asserts both blocks still shadow the
local-only values (`site_url`, `max_frequency`, `email_sent`, vector storage) — and that the root
really does still carry the loopback `site_url` the override exists to hide.

**Demoted out of `INDEX.md` at step 15** (`indexed: false`), not retired: still true, still checked
every audit, still found by `/librarian ask`, and linked from
[cloud-auth-mail-goes-through-resend](cloud-auth-mail-goes-through-resend.md) and
[supabase-local-stack](supabase-local-stack.md), where anyone touching cloud auth config starts.
`config push` is rare enough that passive discovery matters less than for the state and auth facts
every write path touches.
