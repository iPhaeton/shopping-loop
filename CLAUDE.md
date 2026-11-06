# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@.claude/chat-writing-rule.md
@AGENTS.md
@ai/kb/INDEX.md

## Commands

```bash
npm run web                       # Expo dev server in a browser at http://localhost:8081
npm start                         # dev server + QR code for Expo Go on a physical device
npm test                          # jest (jest-expo preset)
npm run typecheck                 # tsc --noEmit
npm run kb:audit                  # check every ai/kb entry still holds
npm run rules:check               # check the coding rules
npx jest src/state/listsReducer/index.test.ts        # one suite
npx jest -t 'trims the name'                   # one test by name
```

## Working rules

- **`ai/kb/` holds what reading the code carefully would *not* tell you** — rationale, environment
  constraints, scope boundaries, gotchas that already cost a debugging cycle. It's a small set of
  exceptions, not a description of the system: most questions have no entry, and the code is the
  answer. The index above is loaded every session — open the two or three entries bearing on your
  task; if none cover it, run `/librarian ask <topic>`, which searches every entry rather than the
  shortlist. A miss there means nothing in the KB constrains you — read the code and proceed.
  To look something up, use `ask` rather than grepping the KB yourself, and don't restate its
  facts here: a fact in two places is a fact that will drift.
- **`ai/tasks/*/implementation-log-step-*.md` are historical records, not current truth.** Each is
  accurate as of the day it was written and is never edited. Read them for provenance — *why* was
  this done — never to learn the current stack or conventions. The step-1 log's version table is
  already four versions out of date, which is exactly why this rule exists.
- **After finishing a task step:** write `ai/tasks/<n>/implementation-log-step-<n>.md` beside the
  description, covering decisions, problems hit, how the result was verified, and the KB entries
  the step wrote or changed. `/librarian deposit <task>` is a sweep the user asks for, typically
  once a task is done — don't run it unasked.
- **Write what you learn into the KB when you learn it** — any agent, at any time — when a careful
  reader of the code would still get it wrong. Hand the facts and their evidence to the `kb-writer`
  agent: it checks for duplicates and writes the entries in its own context, so the KB's rules stay
  out of yours. Batch what you have into one hand-off, and run one writer at a time. A subagent,
  which cannot spawn one, writes directly by [ai/kb/WRITING.md](ai/kb/WRITING.md) — as may anyone
  for a small fix. A hook checks each write's form as it is made.
- **Files under `ai/tasks/` are written for other agents,** so write them for precision and density,
  not for a human's comfort. Chat has a different reader: the rule at the top of this file, which a
  `UserPromptSubmit` hook also repeats on every message.
- **Code follows [the coding rules](ai/kb/entries/coding-rules.md),** which `npm run rules:check`
  enforces.
