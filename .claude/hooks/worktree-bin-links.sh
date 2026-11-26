#!/bin/bash
# PostToolUse hook for EnterWorktree (.claude/settings.json).
#
# Claude Code copies the files .worktreeinclude lists into a new worktree but skips symlinks, so
# node_modules arrives without its .bin command links (jest, tsc, expo, ...). npm would then quietly
# run the main checkout's copies, which it finds by walking up to <repo>/node_modules/.bin.
# `npm rebuild --ignore-scripts` recreates the links in about a second and runs no install scripts.
#
# Reads the hook's JSON on stdin; does nothing unless the session is now in a worktree whose
# node_modules has no .bin folder.
set -u

input=$(cat)

# EnterWorktree's result carries the path; the hook's cwd is already the worktree as a fallback.
dir=$(printf '%s' "$input" | jq -r '.tool_response.worktreePath? // .cwd // empty')
case "$dir" in
  */.claude/worktrees/*) ;;
  *) exit 0 ;;
esac

root=$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null) || exit 0
[ -d "$root/node_modules" ] && [ ! -d "$root/node_modules/.bin" ] || exit 0

# A hook's shell may have a bare PATH; nvm's default alias then supplies node and npm.
command -v npm >/dev/null 2>&1 || . "$HOME/.nvm/nvm.sh" >/dev/null
cd "$root" && npm rebuild --ignore-scripts >&2
