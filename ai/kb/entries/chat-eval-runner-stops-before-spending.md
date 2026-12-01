---
id: chat-eval-runner-stops-before-spending
title: The chat eval runner refuses to start on a LAN address in .env or on a stale-looking edge runtime, both before spending anything
type: gotcha
status: current
tags: [chat, eval, environment, supabase]
sources: [scripts/chat-eval/fixture.mjs, scripts/chat-eval.mjs, ai/tasks/52-chat-note-handles-immutable/description-step-1.md]
last_verified: 2026-12-01
verify: grep -q 'is not this machine' scripts/chat-eval/fixture.mjs && grep -q 'changed after the stack started' scripts/chat-eval.mjs
related: [chat-eval-is-the-owners-paid-run, supabase-target-picked-at-runtime]
indexed: false
---

Seen on 2026-12-01 (task 52); each stop costs nothing, but costs a round trip with the owner.

- **`.env` holds a LAN address.** `localTarget` in `scripts/chat-eval/fixture.mjs` reads the local
  Supabase URL from `.env` alone (no shell override) and accepts only `127.0.0.1` or `localhost`. The
  owner's `EXPO_PUBLIC_SUPABASE_URL_LOCAL` was the Mac's LAN address (for phone testing), so the run
  stopped with "the local URL in .env is not this machine". The owner switches the line; agents never edit
  `.env`.
- **A file's mtime is newer than the edge runtime's start.** The runner stopped with
  "`supabase/functions/_shared/apple/constants.ts` changed after the stack started" although git showed the
  content unchanged since 2026-11-06: only the mtime (a checkout touch) was later. `docker restart
  supabase_edge_runtime_shopping-list` clears it and keeps the Anthropic key.
- **A first launch answered every request 503 `BOOT_ERROR`** (20 runs graded error, $0); the relaunch minutes
  later ran clean. Cause not investigated; see [the dev loop](edge-functions-local-dev-loop.md) for what
  `BOOT_ERROR` usually is.
