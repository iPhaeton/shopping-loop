# Step 9 — Translate the chat's strings

The requests and decisions D1–D11 are in [description-step-1.md](description-step-1.md). Read that
first. **This step needs step 7c**: the English messages of steps 5, 6 and 7c, extracted. It may run
before or after step 8.

Only the app's fixed strings are translated. **The assistant's replies are not catalog messages**
(D11): the model writes them in the user's language.

## The loop

[translation-workflow](../../kb/entries/translation-workflow.md) is the procedure. In short:

1. `npm run i18n:extract`. The messages of steps 5, 6 and 7c have empty `msgstr` in the 19 other
   catalogs. Strings step 7c replaced are gone, so nothing is paid for twice.
2. **Before any paid run, ask the owner about the glossary.** Should "assistant" (and "AI", if the
   messages use it) become a fixed term in `src/locales/glossary.json`? The glossary holds the
   owner's decisions; never add a term on your own. If the owner adds one, it goes in before the
   run.
3. `node scripts/translate.mjs --catalog app --dry-run`. Free. Note its `translation` rows' total;
   the two `review:` rows price the whole catalog, and a plain run never spends them.
4. **Ask the owner for a go-ahead with that figure.** The owner runs the paid command in their own
   terminal: `node scripts/translate.mjs --catalog app`.
5. A review of just the new messages, **only if the owner wants one**:
   `--review --message <id>` per message, priced first the same way.
6. `npm run i18n:compile`, then `npm run i18n:check`. Commit the compiled catalogs.

## What to watch

- **Kept on purpose:** the owner's picks and hand edits listed in the KB entry. Never `--force` those
  ids in those locales. This step should force nothing at all unless a translation is wrong.
- **Names:** every card and note that holds `{name}` carries the comment rules from the logs of
  steps 2, 6 and 7c
  ("never inflect it"; gender unknown). Check a few Polish, Russian, Czech and Belarusian results for
  an inflected name or a gendered past tense.
- **Polish:** a person's name is "imię", a thing's is "nazwa". The consent sheet mentions both. The
  glossary has no "name" term, so check by hand.
- **Fit:** look at the buttons and cards with a "Fits about N characters" note.
  - Languages: German, Finnish, Russian, Polish, Hungarian.
  - Where: on web at 390×844, on the Chat screen (a new chat, a confirm card, the danger card, a
    card that lists items or titles, a choose card, the over-quota state), the consent sheet and the
    Account card. Languages are checked on web
    ([languages-are-checked-on-web](../../kb/entries/languages-are-checked-on-web.md)).
  - **A clipped label is fixed by the translation** (`--force <id> --locale <tag> --note "<reason>"`,
    on the owner's go-ahead), **never by bending the layout.**
- `sr-Latn` is generated from `sr-Cyrl`; never edit it.

## Verification

- `npm run i18n:check` passes.
- `npm test` passes; the catalog suites cover the new messages.
- The fit check's screenshots are in `ai/tasks/36-ai-chat/screenshots/step-9/`, one per language and
  state checked, with any fix named in the log.

## After this step

- Write `implementation-log-step-9.md`: the run's cost, every `--force` and its note, and the review's
  flags kept.
- **Hand to `kb-writer`:** any translation kept on purpose that a later review must not "fix", and any
  owner decision on the glossary.
