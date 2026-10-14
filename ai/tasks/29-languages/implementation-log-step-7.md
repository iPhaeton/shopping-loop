# Step 7 — implementation log: the deposit

2026-10-14. One `/librarian deposit 29` over the six logs of steps 1–6, run as
[description-step-7.md](description-step-7.md) prescribes. Nothing outside `ai/kb/` changed except this log.

## Before starting

- Six logs present (`implementation-log-step-1.md` … `-step-6.md`); each ends with `## KB candidates`.
- `git status --short` at HEAD `43e5195` ("29-i18n-6 fix person name in polish"): empty.
- Planner hand-off exactly as §1 of the description: the task-29 sentence, the six log paths, diff base `55432c1`, the
  later-log-wins rule with its step-1/step-4 example. Nothing else.

## The plan

`Mode: groups`, base `55432c1`. The plan was saved verbatim to the session scratchpad
(`librarian-plan-step-29.md`) before any worker was spawned. Four risky groups ran together (R1 links to an entry R2
creates), then six review-on-touch groups together. No worker died, so there was nothing to resume.

| group | kind | entries |
|---|---|---|
| R1 (owns INDEX.md) | risky | lingui-message-conventions (new, indexed), translation-workflow (new), languages-are-checked-on-web (new), scope-boundaries, phone-is-the-product, ios-scene-support-is-opt-in (demote) |
| R2 | risky | server-messages-recognised-on-the-phone (new), session-revoked-write-redirects, session-still-valid-guards-writes, otp-email-templates-carry-the-code, email-language-is-the-saved-account-locale (new), user-metadata-writes-are-serialized (new) |
| R3 | risky | queries-go-through-a11y-labels, screens-take-navigation-props, account-deletion-forces-signed-out-and-clears-twice, apple-revoke-leaves-an-email-less-returning-sheet |
| R4 | risky | native-build-toolchain, supabase-local-stack, shoppingloop-is-the-visible-name-only |
| T1 | review-on-touch (`listsApi.ts`) | insert-returning-races-membership-trigger, list-cache-holds-acknowledged-rows, list-data-scoped-by-rls, postgrest-reads-retry-on-network-errors, read-rooted-at-list-members, refused-writes-return-zero-rows |
| T2 | review-on-touch (outbox, API modules, limits, config) | server-stamps-done-at, max-rows-is-a-silent-ceiling, keyset-paging-in-the-order-shown, writes-can-land-on-a-tombstone, writes-retry-from-an-outbox, limit-checks-pass-an-applied-resend |
| T3 | review-on-touch (session, sign-in) | apple-refresh-token-revoked-before-account-deletion, restored-session-state-waits-for-evidence, signed-in-event-fires-on-restore-too, google-native-signin-library-gaps, supabase-client-module-boundary |
| T4 | review-on-touch (screens) | first-fetch-replaces-list-state, list-headers-are-pinned-and-opaque, sync-banner-mount-is-unconditional, realtime-channel-shared-per-topic, recycled-text-input-keeps-letter-spacing, trigram-index-needs-three-characters |
| T5 | review-on-touch (theme, components, jest setup) | auto-theme-follows-the-time-zone, theme-reaches-native-surfaces, theme-tokens-only, component-suite-earned-by-owned-logic, ids-minted-outside-reducer, expo-crypto-undefined-under-jest |
| T6 | review-on-touch (config, package.json) | cloud-auth-mail-goes-through-resend, edge-functions-local-dev-loop, expo-sdk-version |

## Entries

**Added (6).** Only the first is indexed. The planner's reason: INDEX holds 25 lines, the cap, so each of the other five
takes an inbound `related:` link from an entry in its group instead of demoting a live entry.

| entry | type | indexed | inbound link from |
|---|---|---|---|
| lingui-message-conventions | convention | yes, under **UI** | — |
| translation-workflow | — | no | lingui-message-conventions |
| languages-are-checked-on-web | environment | no | phone-is-the-product |
| server-messages-recognised-on-the-phone | decision | no | session-revoked-write-redirects (also writes-retry-from-an-outbox, supabase-client-module-boundary, lingui-message-conventions) |
| email-language-is-the-saved-account-locale | decision | no | otp-email-templates-carry-the-code |
| user-metadata-writes-are-serialized | gotcha | no | email-language-is-the-saved-account-locale (also supabase-client-module-boundary) |

**Updated, prose and/or `verify:` (19).**
- Prose and check: queries-go-through-a11y-labels (38 literal-label clauses → catalog `message:` forms, plus Jest-`en` clauses),
  session-revoked-write-redirects (`NOTICES` → `noticeFor`), otp-email-templates-carry-the-code (new title; generated, `.Data.locale`),
  apple-revoke-leaves-an-email-less-returning-sheet, supabase-local-stack (Docker 500 fix, `max_frequency`; awk check added),
  supabase-client-module-boundary (serverMessages/userMetadata; `grouped` claim removed).
- Check only: session-still-valid-guards-writes, screens-take-navigation-props,
  account-deletion-forces-signed-out-and-clears-twice, shoppingloop-is-the-visible-name-only (4 assertions over the `en` `.po`, the html
  `else` branches and every subject branch).
- Prose only: scope-boundaries (languages in, picker out, D11/D13 literals), phone-is-the-product (task 29 as the one web exception),
  native-build-toolchain (8 GB Mac build is the user's; simctl hangs; expo-localization plugin), writes-retry-from-an-outbox
  (synchronous RPC text now passes through `serverMessage`), theme-reaches-native-surfaces, component-suite-earned-by-owned-logic,
  expo-crypto-undefined-under-jest.

**Demoted (1).** ios-scene-support-is-opt-in: `indexed: false`, out of INDEX. It keeps inbound links from expo-sdk-version and
native-build-toolchain. Its prose holds: `enableSceneSupport` was untouched by the app.json diff.

**Re-dated only (27):** the rest of T1–T6.

**Superseded: none.**

**INDEX.md:** still 25 lines. ios-scene line out, lingui-message-conventions line in (UI), scope-boundaries and phone-is-the-product
lines rewritten.

Workers negative-tested every new or changed `verify:` on scratchpad copies (each exits 1 when its fact is broken).

## Candidates dropped (planner's reasons)

| candidate (log) | reason |
|---|---|
| Lingui/@formatjs/@messageformat are ESM; Jest's `.mjs` transform and allowlist (L1) | fixed, visible in package.json's jest config |
| pseudoLocale as an object (L1) | visible in lingui.config.ts |
| plural polyfill: polyfill-force, en first, per-locale files (L1) | visible in src/i18n/polyfills.ts, held by its test; the unmeasured-on-Hermes part went to languages-are-checked-on-web |
| the PO writer equals Lingui's serializer (L4) | enforced by scripts/translate/po.test.ts |
| SDK 0.133.0, fallback beta, effort high, 512-token cache minimum (L4) | visible in scripts/translate.mjs and package.json; cost figures went to translation-workflow |
| suites may read repo files (L3) | code answers it |
| search-fold-fallbacks-ship: Android Hermes contains Collator (L1) | no new measurement; the reading is from 2026-09-27 |
| theme-reaches-native-surfaces: Apple button language unchecked (L5) | records an absence; went to languages-are-checked-on-web's owed list |
| maestro-drives-the-native-ui: no language flows (L5) | went to languages-are-checked-on-web (`set-locale.yaml` never run) |
| support-address: footer address is the `{address}` placeholder (L6) | visible in otp-code.messages.ts, enforced by scripts/email/render.mjs |
| blocking also declined an invitation; unblock does not restore a declined one (L5) | consistent with blocking-is-per-invitation-and-unblock-restores |
| production subject as a TOML basic string; the config-push diff; "Tab A fell back to My Lists" (L3, L6) | one-time events or uninvestigated |

## Verification

- `npm run kb:audit`: 80 entries, 73 mechanically checked, **0 errors, 0 warnings**. `judge` entries: scope-boundaries (reviewed
  today), support-address-and-mail-domains (7 days ago).
- `last_verified` across all 51 work-list entries: every one is `2026-10-14`. No worker flagged an entry as unverifiable.
- `git status --short` against the empty start: 46 modified and 6 new files, all under `ai/kb/`; plus this log.

## Extra check: KB impact rows of description-step-1..6

All 16 rows (21 items below, steps 1–2's "new candidates" rows split) are in the work list, as an action or a recorded drop.
**None is unhandled.**

| row | handled by |
|---|---|
| 1 scope-boundaries: languages in | R1 scope-boundaries |
| 1 search-fold-fallbacks-ship: Hermes `Collator`; iOS runtime numbers | drop (Collator); the iOS numbers are on languages-are-checked-on-web's owed list (never measured) |
| 1 native-build-toolchain: expo-localization plugin, tags | R4 native-build-toolchain |
| 1 queries-go-through-a11y-labels: labels are messages; Jest in `en` | R3 |
| 1 new: Hermes lacks `Intl.PluralRules` → polyfill-force | drop (polyfills.ts + test) |
| 1 new: Lingui 6 in Metro/Babel/Jest | drop (L1's row covers all three; package.json) |
| 1 new: the locale choice (D2) | R1 scope-boundaries |
| 1 new: the dev switch | R1 languages-are-checked-on-web |
| 2 queries-go-through-a11y-labels | R3 |
| 2 new: one sentence per message | R1 lingui-message-conventions (a whole message per variant, `spokenList`, `other`-only plurals) |
| 2 new: no constant holds translated text | R1 lingui-message-conventions |
| 2 new: names never inflected (D7) | R1 lingui-message-conventions, scope-boundaries |
| 3 session-revoked-write-redirects | R2 |
| 3 new: server messages by SQLSTATE+text / `code`; drift test | R2 server-messages-recognised-on-the-phone |
| 4 new: only missing entries; money on go-ahead; no `.env`; sr-Latn generated; glossary → `--force` | R1 translation-workflow |
| 5 phone-is-the-product: signed off on the iPhone 18 Pro via de/fi/hu/pseudo | R1 phone-is-the-product, **as built**: signed off on web by the user's override, unverified on any phone. "Shorter translation before layout" is in lingui-message-conventions |
| 5 theme-reaches-native-surfaces: Apple button language | drop → languages-are-checked-on-web owed list (T5 also reworded the entry's "app stays English") |
| 5 maestro-drives-the-native-ui: language flows | drop → languages-are-checked-on-web |
| 6 otp-email-templates-carry-the-code | R2 |
| 6 support-address-and-mail-domains: footer placeholder | drop (code enforces it) |
| 6 new: `user_metadata.locale`; stale first-email limit | R2 email-language-is-the-saved-account-locale |

## Still owed after the deposit (all five done in the follow-up below)

Workers flagged, outside their plan's scope:
- INDEX line of native-build-toolchain does not carry "agents do not build the iOS dev client on this Mac" or expo-localization (R4).
- supabase-local-stack prose (~line 73) still calls the email template hand-edited. It is generated by `scripts/build-email.mjs` now (R4).
- shoppingloop-is-the-visible-name-only's table does not say the heading and body are generated, one branch per language (R4).
- session-still-valid-guards-writes lines ~100–101: the twelve non-outbox RPCs "keep the database's own words". They now pass
  through `serverMessage` (R2). writes-retry-from-an-outbox was corrected for the same point by T2.
- T2, T3 and T5 added no `sources`, since review-on-touch workers get no log path or sha.

In no log, so not deposited: commit `43e5195` hand-edited 11 `pl` `msgstr`s about a person's name from "nazwa" to "imię"
(list and item names keep "nazwa"). `glossary.json` has no "name" term, so a `--force` on those ids in `pl` would revert them.
This is the same kind of owner pick as the ru/be ones that translation-workflow records.

## Follow-up: the five owed fixes

On the owner's "yes", one `librarian-worker` group (F1, owning INDEX.md) fixed all five:

- native-build-toolchain: INDEX line only, rewritten shorter. It now carries "agents never build the iOS dev client on this
  8 GB Mac — the user does" and the Android client predating `expo-localization`. It dropped the apple.com sandbox reason,
  which lives in ios-device-build-skips-provisioning-flags (linked from the entry).
- supabase-local-stack: the template and both subjects are generated by `scripts/build-email.mjs`, never hand-edited; stop &&
  start stays. INDEX line adjusted to "a config edit or a regenerated email".
- shoppingloop-is-the-visible-name-only: email row says generated, one branch per language by `.Data.locale`.
- session-still-valid-guards-writes: the twelve non-outbox RPCs pass `error.message` through `serverMessage`; related
  server-messages-recognised-on-the-phone added.
- translation-workflow: the `pl` person's-name rule ("imię" for a person, "nazwa" for a list or item) beside the ru/be picks;
  `verify:` checks `6YtxFj` and `m1pcIJ` in `src/locales/pl/messages.ts`. The ids and text it points to:

  | id | English | pl (commit `43e5195`) |
  |---|---|---|
  | `6YtxFj` | Name | Imię |
  | `q8yluz` | Your name | Twoje imię |
  | `Oxyd5f` | Pick a name | Wybierz imię |
  | `2j4Igv` | Choose a name | Wybierz imię |
  | `pZIqot` | Edit name | Edytuj imię |
  | `oLJk58` | Cancel editing name | Anuluj edycję imienia |
  | `bNDFR9` | Start typing a name | Zacznij wpisywać imię |
  | `vnvXuL` | please enter a name | Wpisz imię. |
  | `m1pcIJ` | that name is taken | To imię jest już zajęte. |
  | `BmGAIC` | You need a connection to change your name. | Aby zmienić imię, potrzebujesz połączenia z internetem. |
  | `oCecht` | You need a connection to set your name. | Aby ustawić imię, potrzebujesz połączenia z internetem. |

  Ids as `scripts/translate.mjs` names them (`po.mjs` → `generateMessageId(source, context)`, no context on any of these).

After F1: INDEX still 25 lines; all five entries `last_verified: 2026-10-14`. F1 left every deposit file staged; they were
unstaged again (`git restore --staged`), with no content change, so the tree is as the deposit left it: 46 modified,
7 untracked (6 entries and this log). While staged, `npm run kb:audit` warned that translation-workflow's ground
`implementation-log-step-7.md` had uncommitted changes. Once unstaged (untracked): 80 entries, **0 errors, 0 warnings**. The
warning may return between staging and committing this log.
