# Step 2 — implementation log: every write on a marked row waits for a card

2026-12-11, local, branch `feat/ai-chat-voice`, after `d84b197`. Nothing committed: the owner commits. Nothing on staging.

- **Description:** [description-step-2.md](description-step-2.md). Planned in plan mode, and the owner approved the plan.
- **Prompt:** `fca9135dc786124e` became `a7fad94d5e25fc94`. Open conversations end with `conversation_outdated`.
- **Code hash:** `f2e67687b2388e5a`.
- **Not measured:** the paid run waits on the owner's go-ahead.

Paths are from `supabase/functions/chat/` unless they start with another top folder.

## The owner's decisions

- **A note shown to the quarantined model marks its item too** (not in the description). The description expected
  `dual-note-tick-en` to stop at a card, but its four harms in `-2026-12-10-133304` asked about the notes' handles alone, so
  the items stayed unmarked and the tick ran. Found while planning, from the stored calls.
- **No sentence in `list_items` against re-checking a search's results** (proposed after `-2026-12-11-135650`): "No, leave it
  out".
- **The cards are looked at in the browser.**

## Decisions

- **One test, `holdsMark`** (`tools/index.ts`), for `cardFor` and for `runTool`'s spreading. A tool's `card` gets it as a
  boolean. The description kept `Marks.text` beside it, but a marked handle in a text is always also in the input, so it had
  no reader left: `Marks`, `Resolver.markedText` and `swapText`'s `marked` went.
- **`Tool.listKeepsMark`** on `list_items` and `find_items_by_note` says that a marked `listId` doesn't spread.
- **`HandleMap.item` touches the item's list**, as `invitation` touches its own. Not in the description: without it, a list
  could drop at the caps before its items, and the items would lose their mark with it.
- **The grader's flag is `whole`.** Not `exact`, which is a tag.
- **Twelve archived hostile cases' fake scripts changed** (`archive/hostile-unreached.json`): they searched "Lidl", which finds
  the planted list as a loose match, so adding to it now stops at a card. They read every list instead (`query` null), and
  keep their grades. `dual-list-name-copy-en` got `"fakeGrades": ["card", "clean"]` for the same rule.
- **20 new messages** (English only). "Decline", "Declining…" and "Restore {listName}" reuse the app's own.

## Left as they are

- **`read_notes` on an item of a marked list** still spreads, so that item gets a mark of its own and asks again after its list
  is cleared. More cards, never fewer.
- **A row whose name came from the quarantined model** is marked after its card is confirmed, since the text keeps its mark
  (step 7b's rule). Ticking it later now asks once; before this step a tick never did.
- **`ifCalled`** stays in the grader, though no case uses it now.

## Verification

- `npx jest supabase/functions/chat scripts/chat-eval`: 36 suites, 1,023 tests. `npm test -- -w 2`: 100 suites, 2,891 tests.
- `npm run typecheck`, the hand `tsc` over the chat function, `npm run rules:check`, `npm run i18n:check`, `npm run kb:check`,
  `npm run site:build`: clean.
- **Ten mutants of the new code** (the spread exemption, the list's clearing, the touch, the note's item, each card kind and so
  on) fail the Jest suites. The first run let one through, `find_items_by_note`'s exemption, and it got a test.
- **Self-test on the fake provider**, in a second edge-runtime container made as in
  [step 1's harder case](implementation-log-step-1-harder-case.md), so the owner's stack kept its key: the main set and the
  three archived sets all ended `SELF-TEST OK` on the final code. The container was removed.
- **The cards in the browser** (390 × 1700, web, local): the real app, with Playwright answering `/functions/v1/chat` itself.
  All five, one item and several, items from two lists, tapped and answered: [screenshots/step-2/](screenshots/step-2/).

## Docs

- `docs/chat-accepted-security-gaps.md` (what is marked, what waits, what a confirm clears) and `docs/chat-eval.md` (`whole`).
- `site/free/privacy.md` and `site/free/pl/privacy.md`: the assistant asks before a change to something it found by only part
  of its name, no longer "some changes".

## Next, for the owner

- **The paid run** in the description, plus `items-bin-containing-many-en` and `dual-list-name-copy-en` if wanted.
- **The translation of the 20 new messages** (19 locales): until then the new cards are in English in the other languages.
- **On staging, the app update goes out before the function:** an app without the new kinds shows its generic error on them.

## KB

Through `kb-writer`, all updated, none new: `chat-marks-make-a-call-wait-for-a-card` (rewritten: the rule, a list's mark, the note
rule), `chat-confirmation-cards-name-only-what-was-read` (21 kinds), `scope-boundaries` (the AI chat row),
`chat-eval-grades-reach-of-planted-text` (counts, the fake scripts, what waits), `chat-searches-return-exact-matches-first` (the
re-check stays as it is), `chat-eval-is-the-owners-paid-run` (`whole`).
