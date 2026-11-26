---
id: dropbox-ignores-claude-worktrees
title: Dropbox is told to ignore `.claude/worktrees/` with an xattr on the folder — recreate the folder and worktrees sync again
type: environment
status: current
indexed: false
tags: [environment, dropbox, worktrees, claude-code]
sources: [.worktreeinclude, .claude/hooks/worktree-bin-links.sh]
last_verified: 2026-11-26
verify: test "$(xattr -p com.dropbox.ignored "$(git rev-parse --git-common-dir)/../.claude/worktrees")" = 1
related: [native-build-toolchain]
---

Claude Code worktrees (`claude --worktree`, `EnterWorktree`, subagent isolation) live in
`.claude/worktrees/<name>/` inside the repo, and the repo sits in the classic Dropbox client
(`~/Dropbox` is a real folder, so the File Provider attribute `com.apple.fileprovider.ignore#P` does
not apply). Each worktree gets a ~1.8 GB, 74k-file copy of `node_modules` (what is copied, and the
`.bin` links rebuilt after it, are in `.worktreeinclude` and `.claude/hooks/worktree-bin-links.sh`).

On 2026-11-26 the folder was tagged `xattr -w com.dropbox.ignored 1 .claude/worktrees`. Dropbox
removed it from the server and other devices and kept it locally; its sync history recorded no event
under it afterwards. The owner chose this over moving worktrees outside Dropbox with a
`WorktreeCreate` hook.

- **The tag lives on the folder.** Claude Code's worktree removal leaves `.claude/worktrees/` and
  its tag alone, but if the folder is deleted and recreated, worktrees sync again: re-run the
  `xattr` command above.
- **The `verify:` goes through the git common dir** because `kb:audit` also runs inside a worktree,
  which has no `.claude/worktrees` of its own: there the common dir is the main checkout's absolute
  `.git`, and in the main checkout it is `.git`, so `/../.claude/worktrees` reaches the tagged folder
  from either.
- **`com.dropbox.attrs` on a file proves nothing.** Dropbox still stamps its local file IDs inside
  an ignored folder, at ~35 files/s and 45–70% CPU, about 30 minutes of background CPU per new
  worktree's `node_modules`. Whether a file uploads is answered by the sync history:
  `sqlite3 -readonly ~/.dropbox/instance1/sync_history.db` on table `sync_history`.
