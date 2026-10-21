# Step 2 — `.easignore`

User requests (2026-10-21), verbatim, in order:

1. "Implement 4. add .easignore" — item 4 of the chat plan for 4.2 (EAS) of
   `ai/suggestions/app-store-release-free.md` § Phase 3: "add `.easignore` to keep `ai/` out of every
   upload. `ai/` is 117 of the 123 MB EAS would upload, and nothing in the build reads it. Trap:
   `.easignore` *replaces* `.gitignore` for EAS, it doesn't add to it. Start by copying `.gitignore`,
   then add `/ai/`."

Scope: `.easignore` only. The rest of 4.2 (`eas init`, `eas.json`, `eas env:set` of the three
`EXPO_PUBLIC_SUPABASE_*` values) is not requested yet and is a later step.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **What `.easignore` replaces, read from eas-cli 25.1.1** (`~/.nvm/versions/node/v24.11.0/lib/node_modules/eas-cli/build/vcs/`). `local.js` `Ignore.initIgnoreAsync`: if `<root>/.easignore` exists, the rules are the defaults (`.git`, `node_modules`) plus that file alone; otherwise the defaults plus every `**/.gitignore`. Neither branch reads `core.excludesFile` (`~/.config/git/ignore`) or `.git/info/exclude`. `clients/git.js` `makeShallowCopyAsync`, with `requireCommit` false (the default): `git clone --no-checkout --depth 1`, delete tracked files matching `.easignore`, then copy the working tree through `Ignore` — so untracked files (`.env`, `/ios`, `/android`) are uploaded unless `.easignore` names them. |
| D2 | **Contents:** the root `.gitignore` verbatim; `supabase/.gitignore`'s rules rooted at `/supabase/`; `/.claude/` (covers the global ignore's `**/.claude/settings.local.json` and `.git/info/exclude`'s `.claude` entries, and the build never reads agent config); `/ai/`. |
| D3 | **Nothing else excluded.** `site/`, `scripts/`, `supabase/`, `.maestro/`, `backlog/` total under 1 MB, and `lingui.config.ts` names `supabase/templates` paths that the Lingui macro may load at build time. Saving <1 MB isn't worth a broken build. |

## Files

- `.easignore` — new.
- `ai/suggestions/app-store-release-free.md` — 4.2 notes `.easignore` as done.

## Verification

1. Run eas-cli's own `local.js` `makeShallowCopyAsync(<repo>, <scratchpad dir>)`, the working-tree
   half of the upload copy. List the result.
2. Compare with `git ls-files --cached --others --exclude-standard` (every git ignore source)
   minus `ai/` and `.claude/`. Expect equal sets.
3. Assert absent: `.env`, `ios/`, `android/`, `node_modules/`, `.expo/`, `supabase/.temp/`,
   `.claude/settings.local.json`, `ai/`.
4. `npm run kb:audit`, `npm run typecheck`. The real check, `eas build:inspect -p ios -s archive`,
   needs `eas.json` and a `projectId`, so it belongs to the later step.
