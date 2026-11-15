---
id: easignore-replaces-git-ignores
title: An EAS build uploads the working tree through `.easignore` alone, which replaces every git ignore — a new `.gitignore` rule must be copied there by hand, and `/.git` must stay listed
type: constraint
status: current
tags: [eas, release, build, secrets, git]
sources: [ai/tasks/41-chat-eval-store/description-step-1.md, ai/tasks/33-release-build/implementation-log-step-2.md, .easignore]
last_verified: 2026-11-14
verify: grep -vE '^[[:space:]]*(#|$)' .gitignore | while IFS= read -r l; do grep -qxF "$l" .easignore || exit 1; done && grep -vE '^[[:space:]]*(#|$)' supabase/.gitignore | while IFS= read -r l; do grep -qxF "/supabase/${l#/}" .easignore || exit 1; done && grep -qx '/.git' .easignore && grep -qx '/ai' .easignore && grep -qx '/.claude' .easignore && grep -qx '/evals' .easignore
related: [native-build-toolchain]
indexed: false
---

**What an EAS build uploads.** eas-cli (25.1.1) makes a depth-1 clone of the repo, then copies the
working tree over it, filtered by one ignore list. When [.easignore](../../../.easignore) exists,
**that file is the whole list**. It reads no `.gitignore` at any depth, no `~/.config/git/ignore`
and no `.git/info/exclude`. Without it, eas-cli reads every `**/.gitignore`, and still never the
other two, so `.claude/settings.local.json` went up even before `.easignore` existed.

**So `.easignore` must stay a superset of the git rules, by hand.** It holds the root `.gitignore`
verbatim, then `supabase/.gitignore`'s rules rooted at `/supabase/`, then what the build does not
need. A rule added to any `.gitignore` and not copied here gets uploaded to Expo's servers, `.env`
included. The `verify:` fails on exactly that drift: copy the rule over, never delete it from git.

**The three extra rules, and why each is written the way it is:**

- `/ai` (task records, mockups, screenshots: 117 of the repo's 123 MB), `/.claude`, and `/evals`
  (the chat eval's run store, task 41; without it every build would upload it).
- `/.git`. The upload is a shallow clone, and its `.git` still packs every blob of the HEAD commit,
  `ai/` included. With `/ai` alone, the archive was 110 MB, 104 MB of it `.git`. With `/.git`, it is
  5.9 MB (2.0 MB gzipped). The build does not read `.git`: the commit hash goes up as metadata, read
  from the local repo. An older eas-cli issue said `.git` in `.easignore` did nothing; in 25.1.1 it
  works, as measured above. Re-measure after an eas-cli major.
- **No trailing slash.** The copy's filter tests a folder's path without one, so `/ai/` still
  walked all of `ai/` and left an empty `ai/` folder in the upload. The rules copied verbatim from
  `.gitignore` keep their slashes, so `.expo/` and `site/dist/` arrive as empty folders. That is
  harmless.

**Check an upload without building:** `eas build:inspect -p ios -s archive -e production -o <dir>`
packs the upload only, with no prebuild. Diff its file list against
`git ls-files --cached --others --exclude-standard`, minus `ai/` and `.claude/`. `eas` runs only
under nvm's Node 24 ([native-build-toolchain](native-build-toolchain.md)).
