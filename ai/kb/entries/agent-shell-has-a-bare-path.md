---
id: agent-shell-has-a-bare-path
title: An agent's shell has a bare PATH — no npm, npx, node, pod or psql until nvm is sourced or `/opt/homebrew/bin` is spelled out; psql is installed, only off PATH
type: environment
status: current
indexed: false
tags: [environment, shell, node, nvm, psql, cocoapods, homebrew]
sources: [ai/tasks/47-invite-by-email/implementation-log-step-1.md]
last_verified: 2026-11-23
verify: test -s ~/.nvm/nvm.sh && test -x ~/.nvm/versions/node/v24.11.0/bin/node && test -x ~/.nvm/versions/node/v24.11.0/bin/npm && test -x /opt/homebrew/bin/psql && /opt/homebrew/bin/psql --version | grep -q ' 14\.' && test -x /opt/homebrew/bin/pod && test -x /usr/local/bin/docker
related: [native-build-toolchain, supabase-local-stack]
---

**An agent's Bash shell starts with `PATH=/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin`** — it does
not read `~/.zshrc`. So `npm`, `npx`, `node`, `pod` and `psql` all answer `command not found`;
`docker` (`/usr/local/bin`) and `git` are there. It has cost a call more than once (`npm run kb:audit`
→ `command not found: npm`).

| tool | how to reach it |
|---|---|
| `npm`, `npx`, `node` | `source ~/.nvm/nvm.sh && nvm use 24` first, in the same command (shell state does not carry between calls) |
| `psql` | `/opt/homebrew/bin/psql` (postgresql@14 client, 14.13), or `docker exec -i supabase_db_shopping-list psql -U postgres` |
| `pod` | `/opt/homebrew/bin/pod` (CocoaPods 1.17.0, with a UTF-8 locale — [native-build-toolchain](native-build-toolchain.md)) |

**`psql` is installed — do not conclude otherwise from `command not found`.** A task log once
recorded it as missing; it is only off PATH.

Never fix this by editing `~/.zshrc` or the audit's PATH: the user's terminal already has these
tools, and the audit's `/bin/sh` gets its PATH from `npm run`. `verify:` asserts the tool paths
exist, not anything about PATH, which differs between those shells.
