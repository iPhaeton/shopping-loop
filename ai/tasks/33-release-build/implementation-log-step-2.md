# Step 2 — implementation log: `.easignore`

Date: 2026-10-21. Spec: [description-step-2.md](description-step-2.md). With the user's own
`eas init`, `eas.json` and `eas env:set` (below), this closes 4.2 of
`ai/suggestions/app-store-release-free.md` § Phase 3.

User requests after the spec, verbatim, in order:

1. "I didn't add `ios.infoPlist.CFBundleLocalizations`. Find out where it came from."
2. "Yes" — to deleting that block from `app.json` and having the librarian correct
   `native-build-toolchain`.

## What was built

| file | change |
|---|---|
| `.easignore` | New. Header saying it replaces every git ignore source; root `.gitignore` verbatim; `supabase/.gitignore`'s 5 rules rooted at `/supabase/`; then `/.claude`, `/ai`, `/.git`. |
| `ai/suggestions/app-store-release-free.md` | "Already done" bullet for EAS; 4.2 struck through as done; "How this fits the repo's workflow" says Phase 3 has no repo work left. |

No source, tests, translations, mockups or site pages changed.

## eas-cli 25.1.1 upload mechanics (read from `~/.nvm/versions/node/v24.11.0/lib/node_modules/eas-cli/build/`)

- `build/utils/repository.js` `makeProjectTarballAsync`: `vcsClient.makeShallowCopyAsync(tmp)`,
  then `tar.create` of the **whole** copy, `.git` included.
- `vcs/clients/git.js` `makeShallowCopyAsync` (`requireCommit` false, the default): `git clone
  --no-checkout --depth 1 file://<repo>`; if `.easignore` exists, `git ls-files --exclude-from
  .easignore --ignored --cached` → delete those from the clone, and delete `.git` only if
  `.easignore` matches `.git`; then `vcs/local.js` `makeShallowCopyAsync` copies the working tree
  over it with `fs.cp`, filtered by `Ignore`. It flips `core.ignorecase` to true around the clone and
  restores it (it stayed `true`, its prior value).
- `vcs/local.js` `Ignore`: defaults `.git`, `node_modules`; with `.easignore`, that file only;
  without it, every `**/.gitignore`. **Never** `core.excludesFile` (here `~/.config/git/ignore`,
  holding `**/.claude/settings.local.json`) or `.git/info/exclude` (here, 10 `.claude` entries) —
  so even before this step, `.claude/settings.local.json` would have been uploaded.
- `vcs/clients/noVcs.js` (`EAS_NO_VCS=1`): `local.js` copy only, whose default ignore drops `.git`.
- `build/metadata.js`: `gitCommitHash` comes from `vcsClient.getCommitHashAsync()` on the local
  repo, not from the uploaded `.git`.

## Decisions taken in the doing

- **`/.git` added (not in the spec's D2).** The first `eas build:inspect` archive was 110 MB, of it
  104 MB `.git`: the depth-1 clone still packs every blob of the HEAD commit, `ai/` included. So
  `/ai` alone moved `ai/`'s bytes from the working tree into `.git`. The build doesn't need `.git`:
  `EAS_NO_VCS` uploads never carry one, eas-cli special-cases ignoring it ("We want to know what does
  the user want to ignore"), and the commit hash is metadata. docs.expo.dev's `.easignore` page says
  nothing about `.git`. An older eas-cli GitHub issue reported `.git` in `.easignore` as ineffective.
  In 25.1.1 it works, measured below.
- **No trailing slash on the added rules.** `fs.cp`'s filter passes a folder's path without one,
  and `ignore` matches `x/` only against a path ending in `/`. `/ai/` still walked all of `ai/` and
  produced an empty `ai/` folder in the copy. `/ai`, `/.claude` and `/.git` prune. The verbatim
  `.gitignore` lines keep theirs, so `.expo/` and `site/dist/` arrive as **empty** folders. That's
  harmless and left as is, so the copy stays a literal one.
- **Nothing else excluded** (spec D3).

## State found, not made by this step (the user's, 2026-10-21)

- `eas init` ran: `app.json` gained `expo.extra.eas.projectId` `05e0f82d-6f00-4175-96bd-fd5991c7a0e4`
  and `expo.owner` `ilya_bohaslauchyk`.
- `eas.json` at the repo root, exactly the chat plan's: `cli.version ">= 25.1.1"`,
  `cli.appVersionSource "remote"`, `build.production { environment: "production", autoIncrement:
  true }`, `submit.production {}`. Uncommitted.
- `eas env:list production`: `EXPO_PUBLIC_SUPABASE_URL_CLOUD` (the cloud URL),
  `EXPO_PUBLIC_SUPABASE_ANON_KEY_CLOUD` (`sb_publishable_…`), `EXPO_PUBLIC_SUPABASE_TARGET=cloud`.
- `app.json` also gained `expo.ios.infoPlist.CFBundleLocalizations`, the same 21 tags as the
  `expo-localization` plugin's `supportedLocales.ios`. That isn't `eas init` output. Its origin and
  reason are unknown to this step, and it was not touched. (Wrong on both counts. It is `eas init`
  output, and it was then deleted. See "After the deposit".)

## Verification

1. eas-cli's `vcs/local.js` `makeShallowCopyAsync(<repo>, <scratchpad>)`: 324 files, 7.2 MB,
   identical (`diff`) to `git ls-files --cached --others --exclude-standard` minus `ai/` and
   `.claude/` (existing paths only).
2. `eas build:inspect -p ios -s archive -e production -o <scratchpad>` (packs the upload only, no
   prebuild):
   - with `/ai` and `/.claude` but not `/.git`: 110 MB, 104 MB of it `.git`;
   - final: **5.9 MB, 2.0 MB gzipped**, the same 324 files, identical to git's list. Absent:
     `.git`, `.env`, `ios`, `android`, `node_modules`, `supabase/.temp`, `supabase/.branches`,
     `.claude`, `ai`, `.playwright-mcp`.
   - Without `.easignore`, the upload is about 227 MB: 123 MB of tracked files plus the 104 MB
     `.git`. That figure is computed, not measured.
3. `npm run typecheck`: clean. `npm run kb:audit`: 84 entries, **1 error**:
   `native-build-toolchain`'s `verify:` asserts `! test -f eas.json && ! grep -q '"projectId"'
   app.json`, which the user's `eas init` and `eas.json` made false. 4 warnings: "ground moved —
   app.json (uncommitted changes)" on `app-icon-pngs-are-rendered-by-hand`,
   `ios-scene-support-is-opt-in`, `native-build-toolchain`, `shoppingloop-is-the-visible-name-only`.
4. No EAS build was run. The first one is the user's (Apple login, two-factor), at Phase 4.

## Follow-ups

- **`.easignore` must track `.gitignore` by hand.** A new `.gitignore` rule that isn't copied
  means that path gets uploaded.
- **Node on the EAS image is unchecked.** `babel.config.js`: Lingui 6 is ESM-only and loads only
  because Node ≥ 22.12 lets `require()` load ESM. If the first build fails in Babel with
  `ERR_REQUIRE_ESM`, pin `"node"` in `build.production`. Local is 24.11.0.
- `eas-cli` 25.3.0 is out (installed: 25.1.1).

## After the deposit: where `CFBundleLocalizations` came from (requests 1–2)

- **Source: `eas init`.** It saves `extra.eas.projectId` through eas-cli's bundled `@expo/config`
  55.0.10 `modifyConfigAsync(projectDir, modifications)`, with no `readOptions`. That calls
  `getConfig()` **with plugins**, and `mergeConfigModifications` deep-merges `config.rootConfig.expo`
  (the raw `app.json` object) with the modifications and writes the result back. The
  `expo-localization` plugin (`plugin/build/withExpoLocalization.js:47`) mutates
  `config.ios.infoPlist.CFBundleLocalizations` in place, outside any mod, and that change reaches
  the raw object that gets written. `owner` is a second write from the same command.
- **Reproduced.** `git show HEAD:app.json` in a scratch folder (with `node_modules` and `assets`
  symlinked), then that `modifyConfigAsync` with `{ extra: { eas: { projectId } } }` alone,
  produced the same `ios.infoPlist.CFBundleLocalizations` block. The only difference from the real
  diff was the missing `owner`.
- **It was dead config.** The plugin assigns the key unconditionally whenever `supportedLocales`
  is set. With `app.json`'s list changed to `["xx"]`, `getConfig().exp.ios.infoPlist
  .CFBundleLocalizations` was still the plugin's 21 tags.
- **Deleted.** `expo.ios.infoPlist` was removed from `app.json` with Node `JSON.stringify(…, null,
  2)` plus the trailing newline. A guard checked that this reproduces the file byte for byte
  before the edit. `git diff app.json` against HEAD is now only `extra.eas.projectId` and `owner`.
  `npx expo config --type introspect --json` → `ios.infoPlist.CFBundleLocalizations` is the 21
  tags, equal to the plugin's `supportedLocales.ios`.
- **Gotcha:** any eas-cli command that writes `app.json` through `modifyConfigAsync` (`eas init`,
  its owner/slug sync, `eas update:configure`, …) can bake plugin output into it. Review its
  `app.json` diff.
- The deposit's `native-build-toolchain` update claimed "a new language goes in all three" lists,
  with a `verify:` asserting three equal lists. Both rested on the dead copy and go back to the
  librarian.
