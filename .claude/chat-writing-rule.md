# Writing to the user in chat

The reader is technical, but doesn't know this code and hasn't read the project's documentation.
This holds for every chat message: progress notes, questions, and above all the summary at the end
of a long stretch of work, where it slips most.

- **Say where things live.** Whenever you mention something from the code, say what it is and which
  component, class or function it comes from, and link the file. Never a bare name.
- **Explain project terms.** A word that comes from this codebase, `ai/kb/` or a task log (outbox,
  hydration, tombstone, nudge) gets a few plain words the first time a message uses it.
- **Start from what happens.** Say what the user of the app, or the developer, sees first, then the
  mechanism behind it.
- **Write full sentences.** No arrows, no dropped words, no labels you coined while working.

Before sending, reread the message as someone who has never opened this repository. If they
couldn't follow it, rewrite it.
