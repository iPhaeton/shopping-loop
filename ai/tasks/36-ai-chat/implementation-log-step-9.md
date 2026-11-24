# Step 9 — implementation log: the chat's strings translated

Spec: [description-step-9.md](description-step-9.md). Written 2026-11-24. Procedure:
[translation-workflow](../../kb/entries/translation-workflow.md). Paid run by the owner, in their terminal (the agent shell
has no Anthropic credentials). **Against the spec, on the owner's say: one layout change**, the confirmation card's
buttons shrink a label that does not fit (last sections). Nothing committed.

User requests and answers, verbatim, in order:

1. "Implement ai/tasks/36-ai-chat/description-step-9.md"
2. Planning questions: glossary "Add both (Recommended)"; role words "Keep them shared"; local stack "Restart it on fake
   (Recommended)"; task 46's iOS permission prompts "Leave them to task 46 (Recommended)". Plan approved as written.
3. The proposed glossary words: "Approve as proposed".
4. "Translation is done" (the paid run; no dry-run figure was passed on).
5. After the checks: clipped card labels "Maybe a smaller font size?"; label mismatches "Hand edit (Recommended)";
   review "No review".
6. The fix for the clipped labels: "Shrink only what overflows, but show me the worst cases on the mocks first."
7. After the mockups: "1. Yes 2. 1,57$" (build it; the paid run cost $1.57).

## Glossary: two new fixed terms (owner, 2026-11-24)

`TERMS` in [scripts/translate/prompts.mjs](../../../scripts/translate/prompts.mjs) gains `assistant` (the in-app chat;
on screen "AI assistant", noun) and `AI`, after `code`. [glossary.json](../../../src/locales/glossary.json) gets each
locale's two words by hand (`fillGlossary` fills only a wholly missing locale), the owner's approved set:

| de | fr | es | it | pt-PT | sv | nb | fi | pl | cs |
|---|---|---|---|---|---|---|---|---|---|
| Assistent / KI | assistant / IA | asistente / IA | assistente / IA | assistente / IA | assistent / AI | assistent / KI | avustaja / tekoäly | asystent / AI | asistent / AI |

| sk | sl | hr | hu | sr-Cyrl | be | ru | uk | bg |
|---|---|---|---|---|---|---|---|---|
| asistent / AI | pomočnik / UI | asistent / UI | asszisztens / MI | асистент / ВИ | памочнік / ШІ | ассистент / ИИ | асистент / ШІ | асистент / ИИ |

[prompts.test.ts](../../../scripts/translate/prompts.test.ts)'s TERMS list gains the two (the owner's decision, not a
loosened check). Each locale now has 16 terms; the translation-workflow entry's `verify:` still asserts 14 (hand-off).

## The run

- `lingui check sync --clean` passed before the run: `i18n:extract` had nothing to add. **131 messages** were empty in
  each of the 19 translated catalogs, ~18 of them task 46's voice strings (`Composer`, `ChatScreen/utils.ts`):
  `translate.mjs` has no per-message filter, so this run translated them too, as task 46 step 3 expected. Its iOS
  permission prompts (`app.json`, not the catalog) stay task 46's.
- **Cost: $1.57**, as the owner reported it. The dry-run figure was not passed on.
- Result against `HEAD`: 2,620 messages filled (131 × 20 catalogs, sr-Latn regenerated), **0 empty**, **0 existing
  translations changed** (so every kept-on-purpose translation, ru `NMVMEI`, be `LtI9AS`, the pl hand edits, `PSGjEt`,
  `XYLcNv`, is untouched).
- **No `--force` run. No review** (owner). `--note` never used.

## Checks of the result (scratch scripts, free)

- **Names** (pl, ru, cs, be; every message with `{person}`, `{list}`, `{name}`): no placeholder needing a case ending,
  no gendered past tense. All right.
- **Polish imię/nazwa:** consent sheet line 2 ("imiona osób", "nazwy list"), the Account card note, `Name` (context
  `list`) "Nazwa", `New name`, `Person`. All right.
- **Glossary words** used throughout.
- **Labels a note names** (the request carries only the English catalog, never a locale's existing translations, so a
  note naming another screen's label is translated blind). Mismatches found in three notes and **fixed by 18 hand
  edits** (owner's pick; free), each checked to match exactly once, then `node scripts/translate.mjs --catalog app`
  (nothing missing: no API call, sr-Latn regenerated, compiled):

  | id | note | locale: was → now (the screen's own label) |
  |---|---|---|
  | `auHq4Q` | block card: "…Unblock them any time under Blocked people." | de „Blockiert“ → „Blockierliste“; fr "dans Personnes bloquées" → "dans Comptes bloqués"; es "en Personas bloqueadas" → "en Bloqueados"; pt-PT "em Pessoas bloqueadas" → "em Bloqueados"; pl "w sekcji Zablokowane osoby" → "w sekcji Zablokowani"; cs "v části Blokovaní lidé" → "v části Blokované osoby"; hu "a Letiltottak képernyőn" → "a Tiltólista képernyőn"; sr-Cyrl "у одељку Блокиране особе" → "у одељку Блокирани"; be "у раздзеле «Заблакіраваныя»" → "у раздзеле «Блакіроўкі»"; ru "в разделе «Заблокированные»" → "в разделе «Чёрный список»" |
  | `IQyL0_`, `B01YnT` | delete notes: "…turn on Show deleted…" | fr "« Afficher supprimés »" → "« Voir la corbeille »"; hu "a Töröltek mutatása kapcsolót" → "a Törölt elemek kapcsolót"; sl "Pokaži izbrisane" → "Prikaži izbrisane"; hr "Prikaži obrisano" → "Prikaži izbrisano" |

  Accepted as they are: `B01YnT` says "Lists" where the screen's title is "My Lists" (the English does too); "New chat"
  inflected inside a sentence.
- **Role values kept shared** (owner): the card's `Owner`/`Writer`/`Reader` (`LtI9AS`, `eZjYb8`, `zmA6sS`, from
  `roleName` in [ConfirmCard/utils.ts](../../../src/components/ConfirmCard/utils.ts)) are the Sharing screen's narrow
  role picker's messages, so the card shows its short forms: bg `Собств.`, fr/pt-PT `Propr.`, hu `Tulajd.`/`Szerk.`,
  pl `Właśc.`/`Czytel.`. No code change.
- **"Fits about N characters"** by character count: 103 translations over N across the 20 catalogs, most of them older
  labels. Counting overstates it; the web measure below is what decided.

## The catalog suite

[src/i18n/catalogs.test.tsx](../../../src/i18n/catalogs.test.tsx) gains two cases per catalog: **renders Chat, with
every kind of card and note** (`useChat` mocked: all 15 card kinds, plurals at 1 and 3, a confirm mid-decision, a
partly applied outcome, a choose card, the theme/sort/opened/unsaved notes, the over-quota, conversation-full and
microphone-refused notices) and **renders a new Chat under its consent sheet**. Both assert no raw `{`/`plural,` reaches
the screen. 84 tests in the suite.

## Fit check on web, 390×844

- Local stack restarted on the fake model (`sh scripts/run-db/run_db.sh fake`; rows kept, Mailpit emptied). **It stays
  on fake;** `sh scripts/run-db/run_db.sh claude-haiku-5-5` restores the real model.
- A scratch Playwright script (not kept) seeded with [scripts/chat-eval/fixture.mjs](../../../scripts/chat-eval/fixture.mjs)
  plus a list "Cabin" whose owner C invited A and A blocked C (for an unblock card), signed in as
  `chat-eval-a@example.com` through the app, put each state on screen with fake directives, and shot it in de, fi, ru,
  pl, hu via `__setDevLocale`.
- **States (11):** `chat-intro`, `chat-consent`, `chat-confirm-add-items`, `chat-confirm-remove-member` (the danger
  card), `chat-confirm-doing` (its "Removing…" state, the decisions POST held), `chat-confirm-delete-items`,
  `chat-confirm-rename-item`, `chat-confirm-unblock`, `chat-choose`, `chat-over-quota`, `account-assistant`.
- **Everything fits but the card's button labels.** Measured in the browser against the half-row button's room (107 px
  of 16 px text: `clientWidth` less padding), for 26 labels in all 20 catalogs: **27 labels in 15 catalogs too wide** by
  1–23 px, 8 new (`Renaming…`, `Changing…`) and 19 older ones the card shares with Blocked people, Notifications and
  Sharing (`Unblock`, `Unblocking…`, `Accepting…`, `Removing…`, `Withdrawing…`). Worst: sr-Cyrl `Преименовање…` +23,
  ru `Разблокировка…` +22, uk `Розблокування…` +22, es `Desbloqueando…` +19, ru `Разблокировать` +18.
- Shots: [screenshots/step-9/](screenshots/step-9/), `<state>-<locale>.png`, 55 files, taken **before** the fix below;
  web draws them unchanged after it (it keeps the `…`).

## The fix: a label too wide for its half shrinks (owner's override)

The spec says a clipped label is fixed by the translation, never by the layout. Offered a `--force` re-translation of
the 27 (prepared, never run), the owner asked for a smaller font, then "Shrink only what overflows, but show me the
worst cases on the mocks first."

- **Mockups first.** [ai/ux/source/mock.js](../../ux/source/mock.js): `PillButton` takes `fit` (shrinks the label only
  if it overflows, down to `FIT_MIN = 0.8`, then cuts it); `ConfirmCard` takes `words` (another language's text on a
  card); the boot step reports what it shrank as `shrunk`, which [render.sh](../../ux/source/render.sh) prints; two
  check scenes, never copied to `ai/ux/primary/`: `check-chat-confirm-fit-ru` (ru unblock at rest and working, beside a
  remove card that fits) and `check-chat-confirm-fit-worst` (sr-Cyrl `Преименовање…`, es `Desbloqueando…`, nb
  `Trekker tilbake …`). Result: nothing clipped; shrunk 82–87%; labels that fit keep 16 px. All 15 signed-off
  `chat-screen-confirm*` mockups re-render byte-identical, day and night. Images:
  `screenshots/step-9/mock-check-chat-confirm-fit-*.png`. [README](../../ux/source/README.md) updated.
- **The app.** [PillButton](../../../src/components/PillButton/index.tsx) takes an opt-in `fit`: `adjustsFontSizeToFit`
  with `minimumFontScale` `FIT_MIN_SCALE` 0.8 ([constants.ts](../../../src/components/PillButton/constants.ts), new),
  on its one-line label. [ConfirmCard](../../../src/components/ConfirmCard/index.tsx) passes it to both buttons; no
  other button changes. Fabric honours both props on iOS and Android (`ParagraphAttributes`). Every measured label
  fits by 82% at worst, so none is cut on the phone.
- **Web cannot shrink:** react-native-web forwards only a fixed list of `Text` props and drops these two silently (no
  warning), so the browser keeps the `…`. Web only has to work ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)).
- **Unverified on a phone.** The simulator was not booted (web checks only, the owner's standing rule). The owner's step
  10 TestFlight build is the first device check: ru Unblock card, sr-Cyrl rename card while it runs.
- Test: [ChatScreen's suite](../../../src/screens/ChatScreen/index.test.tsx) "lets both labels shrink, as far as 80%,
  rather than be cut, where a translation outgrows its half" (props on both labels).

## Problems hit

- `node: not found`: the agent shell's bare `PATH`; `source ~/.nvm/nvm.sh && nvm use 24`.
- The fixture's `localTarget` refuses `.env`'s LAN address (it is for the phone); the script built a `127.0.0.1` target
  with `.env`'s anon key. `.env` untouched.
- The fake model charges $0.01 a call against the $0.25 daily allowance, so the test account ran out partway through
  (an over-quota notice on a rename). The script deletes A's `ai_usage` row before each new chat, and inserts the
  over-quota row after it.
- Web sign-in sometimes picked the fixture's earlier code from Mailpit: the script records Mailpit's message ids before
  "Send code" and accepts only a new one.
- First measurement used the label's own shrink-wrapped width (always "fits"); redone against the button's room and
  checked against the ru screenshot.
- The first mockup `fit` set `overflow: hidden` on every fitted label, which trimmed glyph tops in the English unblock
  mockup; it now applies only to a label still too wide at the floor.

## Verification

- `npm run i18n:check`: PASS (sync, compiled, email).
- `npm test`: 92 suites, 2,492 tests pass (Jest reports a worker that did not exit gracefully; not investigated).
- `npm run typecheck`: clean. `npm run rules:check`: 0 to fix.
- `npm run kb:audit`: 1 error, the expected one: translation-workflow's `verify:` counts 14 de terms (now 16). Handed off.

## KB

One hand-off to `kb-writer`: the two glossary terms (owner, 2026-11-24; `verify:` 14 → 16); the card's role values
sharing the picker's short forms on purpose; the 18 hand edits in `auHq4Q`, `IQyL0_`, `B01YnT` (a `--force` of those
ids in those locales undoes them); a translate request carries no existing translations, so a note naming a label
drifts; the card's buttons shrink to fit, the owner's exception to "fixed by the translation, never by the layout".
Entries changed, none created:

- [translation-workflow](../../kb/entries/translation-workflow.md): 16 glossary terms, the two added by hand (`verify:`
  14 → 16); the request carries only the English catalog, so a note naming a label drifts; kept on purpose: the card's
  shared role values and the 18 hand edits.
- [lingui-message-conventions](../../kb/entries/lingui-message-conventions.md): the card buttons' `fit`, the owner's
  exception, so no `--force` for a card label that only overflows.
- [languages-are-checked-on-web](../../kb/entries/languages-are-checked-on-web.md): web still shows the card label's
  `…` (react-native-web drops the props); the shrink is unverified on a phone.

Dropped by the writer as the code already says them: the fake model's $0.01 a call against $0.25; `localTarget`
refusing a LAN address. A notice keeping its language was dropped for want of evidence.

After the hand-off: `npm run kb:audit` and `npm run kb:check`, 0 errors.
