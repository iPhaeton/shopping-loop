---
id: translation-workflow
title: Translations — extract, translate only the empty `msgstr`s and only on the owner's go-ahead (paid, `--dry-run` first), compile and commit; `sr-Latn` is generated, the glossary is the owner's, and some odd-looking translations are kept on purpose
type: convention
status: current
tags: [i18n, lingui, translation, tooling, cost]
sources: [ai/tasks/29-languages/implementation-log-step-1.md, ai/tasks/29-languages/implementation-log-step-4.md, ai/tasks/29-languages/implementation-log-step-5.md, ai/tasks/29-languages/implementation-log-step-6.md, 3a8145b, 1564530, 14bb94b, 7a05a9d, 42ed80b, d151e7f, 1b1ded3, ai/tasks/29-languages/implementation-log-step-7.md, 43e5195, ai/tasks/32-in-app-links/implementation-log-step-1.md, ai/tasks/47-invite-by-email/implementation-log-step-3.md, ai/tasks/47-invite-by-email/implementation-log-step-4.md, ai/tasks/47-invite-by-email/implementation-log-step-5.md, ai/tasks/36-ai-chat/implementation-log-step-9.md, ai/tasks/46-chat-voice-input/implementation-log-step-3.md, ai/tasks/49-item-notes/implementation-log-step-3.md, 9d6adb2]
last_verified: 2026-11-29
indexed: false
verify: grep -q '"i18n:check": "node scripts/i18n-check.mjs && node scripts/build-email.mjs --check && node scripts/build-native-locales.mjs --check"' package.json && grep -q "fail('sr-Latn is generated from sr-Cyrl" scripts/translate.mjs && grep -q "'dry-run': { type: 'boolean'" scripts/translate.mjs && grep -q "phase('review: back-translation')" scripts/translate.mjs && grep -q 'with --review: review only these messages' scripts/translate.mjs && awk '/^if \(args\[.dry-run.\]\)/{d=NR} /^} else if \(args.review\)/{r=NR} END{exit !(d && r==d+2)}' scripts/translate.mjs && grep -q 'You translate the two emails ShoppingLoop sends' scripts/translate/prompts.mjs && grep -q '{name} is the inviter.s name as they typed it, inserted in the nominative' scripts/translate/prompts.mjs && grep -q 'supabase/templates/locales/\*/messages.ts' .gitignore && node -e "const g=require('./src/locales/glossary.json'); process.exit(g.cs.address.startsWith('formal') && g.hu.address.startsWith('informal') && g.ru.address.includes('Вы') && g.de.terms.writer==='Autor' && Object.keys(g.de.terms).length===16 ? 0 : 1)" && grep -q 'NMVMEI\\":\[\\"Активные\\"\]' src/locales/ru/messages.ts && grep -q 'LtI9AS\\":\[\\"Уладальнік\\"\]' src/locales/be/messages.ts && grep -q '6YtxFj\\":\[\\"Imię\\"\]' src/locales/pl/messages.ts && grep -q 'm1pcIJ\\":\[\\"To imię jest już zajęte.\\"\]' src/locales/pl/messages.ts && grep -q 'PSGjEt\\":\[\\"Regulamin\\"\]' src/locales/pl/messages.ts && grep -q 'XYLcNv\\":\[\\"Pomoc\\"\]' src/locales/pl/messages.ts && grep -q 'bbgp4U\\":\[\\"Imię lub e-mail\\"\]' src/locales/pl/messages.ts && grep -q '5pr7J4\\":\[\\"[^"]*wyszukaj ją po imieniu.\\"\]' src/locales/pl/messages.ts && ! grep -q strict scripts/i18n-check.mjs
related: [lingui-message-conventions, ios-permission-alerts-are-translated-by-a-generator, otp-email-templates-carry-the-code]
---

How a message gets from source code into 20 languages. How to *write* a message so that it
translates well: [lingui-message-conventions](lingui-message-conventions.md).

## The loop

1. `npm run i18n:extract`. An edited English sentence is a **new** message, because the English
   is the id, so its `msgstr` is empty in every catalog. A comment-only edit keeps the id and
   keeps the translations. The `#:` lines in each `.po` name a message's source file (no line numbers), so
   moving messages between files fails `i18n:check` until `i18n:extract` (free) rewrites them; msgids and
   the compiled `messages.ts` stay identical.
2. `node scripts/translate.mjs` sends only entries whose `msgstr` is empty, plus any
   `--force <id>`. `--catalog app|email` picks a catalog (the default is both).
3. `npm run i18n:compile` (`--typescript`), then **commit the compiled catalogs**. `npm run i18n:check`
   (`scripts/i18n-check.mjs && scripts/build-email.mjs --check && scripts/build-native-locales.mjs --check`) checks all three halves. The third is the iOS permission-alert texts, which are two app-catalog messages the translate run does not carry onward: [ios-permission-alerts-are-translated-by-a-generator](ios-permission-alerts-are-translated-by-a-generator.md).

**`i18n:check` is the only guard against raw ICU on screen**, together with the smoke test. Lingui's
runtime `compileMessage` **swallows** parse errors and shows the message's raw source. **It does not
check that anything is translated**: it passed with 5 empty `msgstr`s (task 49 step 3), since it
checks only that the catalogs are extracted and compiled. Only `i18n:extract`'s `Missing` column shows that.

## Money and credentials

- **Spend money only on the owner's go-ahead.** Run `--dry-run` first: it calls `countTokens` only,
  which costs nothing **but still needs credentials** (`ANTHROPIC_API_KEY` or an `ant` profile). An
  agent's shell has neither, so the owner runs the dry run too. For scale, a full 285-message × 19-locale run cost $9.21, and a full review $7.96.
- **The dry run's table always adds two `review:` rows, priced over the whole catalog** ($10.79 at
  291 messages), but a plain run never reviews: only the `translation` rows are what it spends. A
  review of just the new messages is `--review --message <id>` (repeatable).
- **The owner runs paid commands in their own terminal.**
- **Credentials:** the SDK finds an `ant auth login` profile or `ANTHROPIC_API_KEY` itself.
  **Never put the key in `.env`.**
- **A free dry run of the whole pipeline:** use `node --import <register.mjs>` with a `resolve` hook
  that maps `@anthropic-ai/sdk` to a stand-in.

## Fixing a translation

`--locale <tag>` (repeatable) `--force <id> --note "<reason>"`. **`--note` applies to every ID
forced in that run**, so group the commands by note.

- **`sr-Latn` is generated.** Every run rewrites all of it from `sr-Cyrl`
  (`scripts/translate/serbian.mjs`), and the script refuses `--locale sr-Latn`. Never edit it by
  hand: fix `sr-Cyrl`, then run the script.
- **`src/locales/glossary.json` holds the owner's decisions.** Per locale it has a form of address
  with an example, and 16 fixed terms. The owner decided on 2026-10-13: cs is formal (the model had
  chosen informal), hu is informal, ru uses a capitalised `Вы`, and de's writer is `Autor`. Changing
  a term or the tone means a `--force` on every message the term or tone touches. On 2026-11-24
  (task 36 step 9) the owner added `assistant` and `AI` (de `Assistent`/`KI`, fr `assistant`/`IA`,
  sl `pomočnik`/`UI`, hu `asszisztens`/`MI`, ru `ассистент`/`ИИ`…) after `code` in `TERMS`
  (`scripts/translate/prompts.mjs`). They went into `glossary.json` by hand: `fillGlossary` fills
  only a locale that has no entry at all.
- **A translate request carries only the English catalog, never a locale's existing translations.**
  A new message whose text names another screen's label ("under Blocked people", "turn on Show
  deleted") is translated blind and drifts: in step 9, 10 of 19 locales named the Blocked people
  screen by a title it does not have, and 4 the Show deleted switch. After a run, compare such notes
  with the label's translation; hand-edit (free), or `--force` with a `--note` quoting it.

## Kept on purpose — a later review must not "fix" these

- **The owner's own picks:** ru `NMVMEI` "Активные" and be `LtI9AS` "Уладальнік". The Belarusian one
  is knowingly cut to "Уладаль…" on Sharing member rows (91 px in 84). **Any `--force` of those IDs
  in those locales undoes the owner's choice.**
- **The chat card's role values share the role picker's messages** (`roleName` in
  `ConfirmCard/utils.ts`: `LtI9AS`, `eZjYb8`, `zmA6sS`), so the card shows the picker's short forms
  (bg `Собств.`, fr/pt-PT `Propr.`, hu `Tulajd.`/`Szerk.`, pl `Właśc.`/`Czytel.`). The owner chose that over a
  message of its own, 2026-11-24. **A `--force` to lengthen the card's words lengthens the picker's.**
- **Notes that name another screen's label use its real translation (owner, 2026-11-24).**
  `auHq4Q` (Blocked people) in de, fr, es, pt-PT, pl, cs, hu, sr-Cyrl (sr-Latn follows), be and ru,
  and `IQyL0_`/`B01YnT` (Show deleted) in fr, hu, sl and hr, were hand-edited to the label's own
  words (`B01YnT` says "Lists", as English does). **A `--force` of these there undoes it.**
- **Polish: a person's name is "imię", a thing's is "nazwa".** The owner hand-edited the 11 `pl`
  messages about a person's name (`43e5195`) — `6YtxFj`, `q8yluz`, `Oxyd5f`, `2j4Igv`, `pZIqot`,
  `oLJk58`, `bNDFR9`, `vnvXuL`, `m1pcIJ`, `BmGAIC`, `oCecht` ("Name", "Your name", "that name is
  taken"…; text in [step 7's log](../../../ai/tasks/29-languages/implementation-log-step-7.md)
  § Still owed). "nazwa" stays for lists and items ("Nazwa listy", "Sortuj według nazwy"). The
  glossary has no "name" term, so nothing steers the model. Task 47 hand-edited two more: `bbgp4U`
  "Name or email" → "Imię lub e-mail" (was "Nazwa lub e-mail") and `5pr7J4`, the *Invited* hint,
  "…wyszukaj ją po imieniu." (was "po nazwie"). **A `--force` of any of these IDs in `pl` undoes the edit.**
- **Polish site links match the site's own footer.** The owner hand-set `pl` `PSGjEt` "Terms of
  Use" → "Regulamin" (the model gave "Warunki korzystania") and `XYLcNv` "Support" → "Pomoc" (it gave
  "Wsparcie"), task 32. **A `--force` of either in `pl` undoes the edit.**
- **Review flags left standing:** 22 in step 5 and 9 in step 4, each listed with its reason in
  [step 5's log](../../../ai/tasks/29-languages/implementation-log-step-5.md) (§ The review's flags)
  and [step 4's](../../../ai/tasks/29-languages/implementation-log-step-4.md) (§ Kept), e.g. the
  "Yes, …" confirm buttons drop "everywhere", "Yes" or "my account"; the To Do sort labels name the
  group shown first; it/sk "You joined" are `Accettato`/`Prijatá`, the literal forms being gendered.

## The email catalog

Both emails — the sign-in code email and the invitation (`invite-*` contexts) — share one catalog
under `supabase/templates/locales/` (`--catalog email`), with its own rules
(`EMAIL_TRANSLATION_RULES`), rejections, and review report (`translation-review-email.{json,md}`).
The glossary is still the app's. Its compiled `messages.ts` are gitignored, because
`scripts/build-email.mjs` reads the `.po` files directly; a language reaches each email only once
that email's messages are all translated
([otp-email-templates-carry-the-code](otp-email-templates-carry-the-code.md)).

The rules tell the model who each email goes to (the invitation: usually someone with no account),
that the two `invite-opt-out-*` answers are plain text in a browser, and that `{name}` — the
inviter's name, as typed — is never inflected and its gender is unknown. The prompt words the
six-digit and apostrophe rules as the sign-in email's (its code is read as the first six-digit run,
its subject sits in TOML); the checker (`scripts/translate/icu.mjs`) still rejects `{{` and a
six-digit run in any email message, and an ASCII apostrophe only in the sign-in `subject`.

**A new message whose English an existing one already has can take its translations by copy, at no
cost and with no go-ahead.** The invitation's `invite-privacy` ("Privacy Policy") took each
locale's `msgstr` from the app catalog's `Privacy Policy` (Account's link), by a script that
refused anything but exactly one empty entry; `pseudo` stays empty.
