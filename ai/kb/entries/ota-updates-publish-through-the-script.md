---
id: ota-updates-publish-through-the-script
title: Over-the-air updates are published only through scripts/publish-update.mjs — a bundle carries its environment's inlined Supabase pair, so it is never republished across channels, and a shell `EXPO_PUBLIC_*` would beat EAS's values
type: gotcha
status: current
tags: [eas, expo-updates, ota, release, staging, production, supabase]
sources: [ai/tasks/50-ota-updates/implementation-log-step-1.md, scripts/publish-update.mjs, app.json, eas.json, package.json, README.md]
last_verified: 2026-11-30
verify: node -e "const e=require('./app.json').expo, b=require('./eas.json').build, p=require('./package.json'); process.exit(e.runtimeVersion&&e.runtimeVersion.policy==='fingerprint'&&e.updates.url==='https://u.expo.dev/'+e.extra.eas.projectId&&b.production.channel==='production'&&b.testflight.channel==='staging'&&p.scripts['update:staging']==='node scripts/publish-update.mjs staging'&&p.scripts['update:production']==='node scripts/publish-update.mjs production'?0:1)" && node --input-type=module -e "const m=await import('./scripts/publish-update.mjs'); const s=m.strippedEnv({EXPO_PUBLIC_SUPABASE_URL_CLOUD:'x',PATH:'p'}); const r={staging:'aaa',production:'bbb'}; process.exit(!Object.keys(s).some(k=>k.startsWith('EXPO_PUBLIC_'))&&s.EXPO_NO_DOTENV==='1'&&s.PATH==='p'&&m.bundleProblems('aaa bbb','staging',r).length===0&&m.bundleProblems('aaa bbb','production',r).length===1?0:1)" && grep -q "'--platform', 'ios', '--clear'\]" scripts/publish-update.mjs
related: [native-build-toolchain, supabase-target-picked-at-runtime, testflight-builds-told-apart-by-group, supabase-local-stack, expo-updates-check-sends-and-keeps, agent-shell-has-a-bare-path]
---

**Publish an update only with `npm run update:staging` / `update:production`**
([scripts/publish-update.mjs](../../../scripts/publish-update.mjs)), staging first. README's
"Over-the-air updates" holds the commands, rollback and rollout. Never `eas update` by hand and
never `eas update:republish`.

| channel | build profile | EAS environment | database |
|---|---|---|---|
| `staging` | `testflight` | `preview` | staging |
| `production` | `production` | `production` | production |

`eas.json` sets each build profile's `channel`; `app.json` has `updates.url`
(`https://u.expo.dev/<projectId>`) and `runtimeVersion: { policy: 'fingerprint' }`, so an update
reaches only builds whose native layer hashes the same.

**A bundle decides which database every installed app talks to.** Metro inlines
`EXPO_PUBLIC_SUPABASE_URL_CLOUD` and `…_ANON_KEY_CLOUD` as text
([supabase-target-picked-at-runtime](supabase-target-picked-at-runtime.md)). Staging's bundle
republished to `production` would send every App Store install to the staging database, so
production always gets a bundle exported for it.

**Why the script, not `eas update --environment`:** that flag sets `EXPO_NO_DOTENV`, so `.env` is
kept out, but a shell `EXPO_PUBLIC_*` still beats EAS's values inside `eas env:exec`. The script
exports inside `eas env:exec <environment>` with every inherited `EXPO_PUBLIC_*` stripped and
`EXPO_NO_DOTENV=1`, then uploads with `eas update --skip-bundler`. Task 50's production dry run with
a staging `EXPO_PUBLIC_SUPABASE_URL_CLOUD` exported in the shell produced the same bundle hash as
without it. **`--clear` on every export**: Metro's cache can serve the other environment's values.

**The bundle check is one-sided for staging.** Before uploading, the script requires the channel's
ref in the bundle and no `:54321`. "The other channel's ref is absent" is checked for `production`
only: `PRODUCTION_URL` (`src/lib/supabaseTarget/constants.ts`) puts production's ref in every
bundle, so a staging bundle could never pass. Staging's ref sits in no source literal, so finding it
proves the inlined address is staging's.

**Builds that can receive updates start at 2.0.0** (`app.json` on the task 50 branch). `main` had no
`expo-updates` when it was added: a store build cut from `main` before that branch merges never
receives an update.

**Rollback is per platform and per branch.** `eas update:rollback` defaults `-p` to `all`, so
README's line passes `-p ios`; the group it rolls back must be the latest on its branch. A
TestFlight or App Store install runs a published update from its second cold start; the dev client
loads from Metro and ignores updates. What the check sends to Expo:
[expo-updates-check-sends-and-keeps](expo-updates-check-sends-and-keeps.md).
