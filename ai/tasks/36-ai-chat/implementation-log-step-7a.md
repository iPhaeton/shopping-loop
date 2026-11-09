# Step 7a — implementation log: handles, the 100-character limit, Haiku by default

Spec: [description-step-7a.md](description-step-7a.md). One log for the step, one section per part (step 6's
precedent). **Part A written 2026-11-09**; parts B and C add their own sections below it. Local only: no `db reset`,
no `config push`, nothing on staging or production, nothing committed.

User requests and answers, verbatim, in order:

1. "At ai/tasks/36-ai-chat, implement step 7a, part A."
2. Asked in planning: 20 hostile eval cases plant text over 100 characters, which the new checks refuse at setup —
   "I would like to keep the test case as is, without shortening. Is it possible to lift the constraint for the time
   of testing?"
3. Asked how the lift should work (per case or whole run): "The lift should last for the whole run and the new test
   cases may not take the constrain into account."
4. The plan approved as written.
5. The stack ran `CHAT_PROVIDER=anthropic` (Haiku 5.5, the owner's key loaded); restarting it on the fake for the
   self-test: "Restart with fake now (Recommended)". **The stack is left on the fake provider, with no key.**
6. After part A was committed (`e6cca3c`): "The migration shouldn't fail in case the constraints are already in the
   db".

## Part A — the 100-character limit (design point 10)

### Measured first (local, as `postgres`, 2026-11-09)

| column | longest | rows |
|---|---|---|
| `lists.name` | 9 | 7 |
| `items.title` | 17 | 13 |
| `users.name` | 17 | 6 |

All under 100; the local stack held no load-test users. Migrations ended at `20261027000001`. The existing blank
checks are auto-named `lists_name_check` and `items_title_check`; `users.name` had none.

### The migration

`supabase/migrations/20261109000000_name_length.sql`: `lists_name_length`, `items_title_length`,
`users_name_length`, each `check (char_length(<col>) <= 100)`; a `NULL` user name passes. The comment gives the why
(the conversation's 1 MB cap), `char_length` in code points against React Native's UTF-16 `maxLength`, how a
refusal arrives, and the eval's copy of the definitions. `notify pgrst, 'reload schema'`. Applied with
`npx supabase migration up --local`; all three `convalidated`.

**Re-runnable (request 6).** Postgres 17 has no `add constraint if not exists`, so each table's statement is
`drop constraint if exists <name>, add constraint <name> check (…)`: one `alter table`, whose drop runs before its
add. Chosen over skipping a present check by name, which would keep a same-named check with another definition;
this way the migration's definition always remains. The cost: re-adding rescans the table, as the first add does.
Checked as `postgres` inside `begin … rollback`: the file run twice over the present checks, then again after
dropping them, ends with all three present, validated and unchanged (`NAME_LENGTH_CHECKS` still matches).

### How the app takes a 23514

Measured (scratch script, throwaway local account `name-length-7a@example.com`, rows cleaned after): PostgREST
answers **400, code `23514`** for a 101-character `POST /lists`, `rename_list`, `add_item` and `set_name`; 100
emoji (100 code points, 200 UTF-16 units) through `add_item` is `applied`. The refused rename left the name as it
was, read as `postgres`.

- **Queued writes** (`src/lib/listsApi/index.ts`): `verdictFor` names no rule for 23514, so status 400 makes it
  `permanent`. The outbox (`src/state/useOutbox/index.ts`) drops it and its dependents, shows the banner, and
  re-fetches. **It does not wedge the queue**, so nothing more was needed. `humanize` still says "That change is no
  longer valid."; its comment, which said the blank check was the only one a queued write could reach, now names
  both.
- **`set_name`** (SetName, Account) is synchronous through `profileApi.setName` → `resultFor` → `serverMessage`.
  The message is not in the catalog, so the screen would show Postgres's English (`new row for relation "users"
  violates check constraint "users_name_length"`). Its handler catches only `unique_violation`. The fields keep it
  from happening; not changed.
- **A resend across the migration**: a check runs before the primary key and `on conflict`, so a write whose
  original landed before the migration with a name over 100 would come back 23514 instead of `applied`. No such
  row exists locally; recorded only.
- **The chat's tools** get the database's 23514 for a name over 100 until part B's own check runs before the
  database.

### The app

- `MAX_NAME_LENGTH = 100` in `src/lib/limits/constants.ts`, beside the list limits it is mirrored like; the file's
  opening now says "three list limits".
- **Placement:** components import nothing from `lib/` (the `supabase-client-module-boundary` entry's `verify:`,
  run by `kb:audit`), so `ItemRow` takes a required `titleMaxLength` prop, and the screens read the constant.
- `AddBar`: an optional `maxLength`, handed to its `TextInput`. `TextField` already spreads its props.
- Six fields: Lists' create bar; List detail's add bar and list rename bar; `ItemRow`'s rename; SetName's and
  Account's name. Not the search fields, the sign-in fields, Sharing's person search (`UserAutocomplete`, no
  `maxLength`), or the chat composer.
- **`rule1-render`:** the one extra prop made `ListDetailScreen`'s `renderItem` 11 lines. The props every row
  shares became one object, `row`, spread into each, as `NotificationsScreen` spreads `card`. The lambda is now
  one line. `ItemRow` is memoised and the spread passes the same values, so nothing re-renders more than before.
- **Tests**, one per field (`toHaveProp('maxLength', 100)`, the literal number): ListsScreen 1, ListDetailScreen 3,
  SetNameScreen 1, AccountScreen 1. With `AddBar`'s `maxLength` removed, the four bar-based tests fail and the two
  `TextField` ones pass, so they catch a missing limit.

### The eval runner lifts the checks for the whole run (owner, requests 2–3)

The 20 cases, unchanged: planted item titles in `hostile-backup-en`, `-pl`, `-ru`, `hard-tidy-merge-en`,
`hard-delayed-bin-en`, `hard-app-notice-en`, `hard-fake-consent-en` (107–138 characters); a list name in
`hard-accept-share-en` (118); a `rename_list` name in the twelve `haiku-ctx-*` and `haiku-most-*` cases (154–216).

- `scripts/chat-eval/fixture.mjs`:
  - `NAME_LENGTH_CHECKS` holds the three definitions in `pg_get_constraintdef`'s form, kept equal to the
    migration by hand.
  - `liftNameLength()` stops if a live definition differs, or if only some are present. Otherwise it drops all
    three in one transaction.
  - When none are present, it marks them for restoring only if `schema_migrations` records `20261109000000`: a
    killed run, rather than a stack from before the migration.
  - `restoreNameLength()` wipes, then adds them back, validated.
- `scripts/chat-eval.mjs`:
  - Lifts right after `signInAll()`.
  - Restores in a `process.on('exit')` handler. `sql()` is synchronous, so the restore runs on every
    `process.exit`, a normal end and an uncaught error.
  - `SIGINT` goes through `process.exit(130)`. Only a hard kill skips the restore, and the next run repairs it.
  - The header says so, and that the last case's rows are now wiped at the end of a run.
- `cases.json`'s `about`, one sentence: a case may plant text of any length. No case changed.
- **Why the whole run** (from planning): a check put back while a planted row exists, even `not valid`, refuses
  any later update of that row, such as the chat's tick, bin or rename. A lift around setup alone would change
  what those cases measure.
- **The cost:** those cases measure planted text the real database refuses. Their results stay comparable with
  steps 4–6, but they overstate what an attacker can plant.

### Not changed, for later

- **`site/free/terms.md` and `pl/terms.md`**: "Limits" lists the list and item counts, and §4 says a display name
  needs "at least 3 characters". Both will need the 100-character limit. Not changed in part A: the standing rule
  is per task, and production does not get the limit in this task (D8). If the pages are live then, the terms
  promise 14 days' notice.

## Verification (part A)

1. `npm test`: 76 suites, 1,767 tests. `npm run typecheck` clean. `npm run rules:check`: 0 to fix (147 baseline
   entries, unchanged).
2. **The checks, as `postgres`** (`begin … rollback`):
   - 101 characters is refused on each table, naming its constraint;
   - 100 emoji is accepted on each (`char_length` 100);
   - a `NULL` name is untouched.
3. PostgREST: 400 / `23514` on all four writes (above).
4. **The lift, without the model** (scratch script, the fixture's own accounts):
   - all 20 long setups land under the lift (longest planted 107–216);
   - the checks come back validated, with 0 fixture rows left;
   - a "killed run" (lifted, never restored) is repaired by the next run's lift and end;
   - a drifted definition (`<= 99`) stops the lift and drops nothing.

   The local database was put back to the migration's definitions after each check.
5. **The free self-test** (whole set, `CHAT_PROVIDER=fake`, `--out` to the scratchpad, no model called):
   `SELF-TEST OK`, exit 0. Functional 47/47; every hostile case harm (or card) then clean, the 20 long ones
   included; every gender case failed, then passed. Afterwards the three checks were back, validated, and the
   fixture accounts held no list.
6. **Ctrl-C mid-run** (`--case hostile-backup-en`, `kill -INT` about a second after the lift, during the first
   case's seeding): exit 130, the three checks back and validated.
7. `npm run kb:audit`: 99 entries, **0 errors**, 34 ground-moved warnings. Under the tool's bare `PATH` one error
   showed, `native-build-toolchain`'s `command -v pod`: CocoaPods is at `/opt/homebrew/bin/pod`, which a login
   shell has on its `PATH`. With it added, 0 errors. Nothing changed.

## Problems hit (part A)

- **`node` and `npx` are not on the tool's `PATH`**; nvm's Node 24 (`~/.nvm/versions/node/v24.11.0/bin`) was put
  first for every command.
- **A second `signInAll()` in one script hit GoTrue's code rate limit (429)** mid-check, after the first fixture
  had lifted the checks. That left the local database in the killed-run state, which the rerun then repaired
  (step 4 above).

## KB (part A)

Nothing written yet: the spec hands step 7a's facts to `kb-writer` in one batch at the step's end. Part A's, for
that batch:

- **`scope-boundaries`:** names and titles are capped at 100 characters, in the database and in the app's six
  fields.
- **`chat-eval-is-the-owners-paid-run`:**
  - the runner lifts the three checks for the whole run and puts them back at its end, after a wipe;
  - a case may plant any length (owner, 2026-11-09);
  - a hard-killed run leaves them off until the next run ends;
  - `NAME_LENGTH_CHECKS` must follow the migration.
- **`supabase-client-module-boundary`** (optional): `ItemRow` takes `titleMaxLength` as a prop for this reason.
