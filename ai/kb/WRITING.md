# Writing a KB entry

Everything an agent needs to add or change an entry in `ai/kb/`. Any agent may, at any time — the
moment it learns the fact, not at the end of the step. The reasons behind these rules, and how the
librarian's sweep works, are in [CHARTER.md](CHARTER.md); you do not need it to write.

In a long session, hand the fact to the `kb-writer` agent instead. It follows this page in its own
context, so none of it stays in yours.

## 1. Does it belong?

> **Would a competent agent, reading this code carefully, get this wrong without being told?**

If the code answers it, write nothing. What earns an entry: the rationale behind a non-obvious
choice, an environment constraint, a scope boundary an agent would "helpfully" cross, a gotcha that
already cost a debugging cycle. What does not: anything restating structure, and anything true only
of one conversation. Writing nothing is a correct and common outcome.

## 2. Look before writing

`grep -H '^title:' ai/kb/entries/*.md` lists every entry, demoted ones included. Read the whole list
— a duplicate rarely shares your words — then grep the bodies for the terms that matter and open the
two or three closest. If an entry covers the fact, update it rather than adding a second one.

## 3. The format

```markdown
---
id: rntl-14-api-changes
title: RNTL 14 broke render/fireEvent and removed toHaveAccessibilityState
type: gotcha
status: current
tags: [testing, rntl]
sources: [ai/tasks/1/implementation-log-step-1.md, 6ef87a2]
last_verified: 2026-08-26
verify: grep -q '"@testing-library/react-native": "\^14' package.json
related: [queries-go-through-a11y-labels]
---

<the fact, then why it matters, then what to do about it>
```

- Required: `id` (the filename without `.md`), `title`, `type`, `status`, `last_verified` — plus
  `superseded_by` whenever `status: superseded`, so a dead entry names its replacement. Optional:
  `tags`, `sources`, `verify`, `related`, `indexed`.
- `type` is one of `convention`, `constraint`, `gotcha`, `decision`, `environment`, `reference`.
  `status` is one of `current`, `superseded`, `retired`.
- The `title` says what the entry holds: duplicates are found by title alone.
- `sources:` names the log or commit the fact rests on. `last_verified:` is today.
- Every slug in `related:` and `superseded_by:` names a real entry.
- Values are read as the raw rest of the line, so never put a `#` comment after one. A `verify:`
  containing `#`, `|`, or quotes is fine exactly as you would type it into a shell.
- At most **120 lines**, frontmatter included. Over that, move step-by-step narrative to the log it
  came from, or split the entry in two and link them.

## 4. Revising an existing entry

| type | revised how |
|---|---|
| `decision` | the **decision itself** is never edited — a new entry supersedes it; the old one becomes `status: superseded` with `superseded_by`. Sharpening its `verify:`, `sources`, or wording is a normal in-place edit, since none of that changes what was decided |
| `environment` | overwritten in place when the machine changes |
| `gotcha` | `status: retired` once the dependency that caused it is gone |
| `convention` / `constraint` | edited in place; `verify:` asserts the invariant still holds |
| `reference` | overwritten; `verify:` pins the version it refers to |

Superseded and retired entries stay on disk and leave `INDEX.md`. Bump `last_verified` on any entry
you revise.

## 5. `verify:`

A shell command run from the repo root; **exit 0 means the fact still holds**. Give one to every fact
that can be checked mechanically, and make it assert the invariant rather than find a file:
`! grep -rq 'useNavigation(' src/screens` is a real check; `test -f src/screens/ListsScreen/index.tsx`
is not. Run it and confirm it exits 0 now, then negative-test it on copies in your scratchpad
directory — never the repo — to confirm it fails when the fact is violated. Rationale and scope
carry no `verify:`.

## 6. The index

A new entry gets one line in [INDEX.md](INDEX.md), under the heading it fits —
`- [Short claim](ai/kb/entries/<slug>.md) — the hook (type)` — if the index stays within **25 lines
and 1,800 words**. A line is a hook, enough for an agent to know the entry bears on its task; the
entry holds the detail. If there is no room, give the entry `indexed: false` and a `related:` link
from its nearest neighbour instead. Never demote or promote other entries: that is the librarian's
call.

## 7. While you work

- **Review-on-touch is yours.** When your task changes a file an entry links to, re-read the entry
  and correct it or bump `last_verified`.
- **Never edit `ai/tasks/**`, and never edit code to make a check pass.** A failing check means the
  fact changed — fix the entry.

## 8. Before you finish

In Claude Code, a hook checks each write's form as you make it and tells you what it broke; anywhere
else, run `npm run kb:check`. Neither runs `verify:` commands, so run the `verify:` of every entry
you wrote or changed.
