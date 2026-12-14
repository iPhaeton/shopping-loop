# Task 53, step 2: measure deferred tools on paid runs

After step 1. Haiku 5.5 at `low` effort, the only primary model. **Each paid launch needs the owner's yes, given
for that launch:** re-runs, retries and paid diagnostics each need a new one. Before asking, run the selection
with `--estimate` and give the owner its cost.

## Runs

1. **Before.** The selection on step 1's parent commit (`2b9e28e`, prompt `8ad45c2a7add8b8c`), label
   `before-deferred-tools`, unless the owner accepts an existing run on that version instead. Propose the whole
   set (functional, gender, hostile) at `--repeat 3 --parallel 4`; the owner picks the selection.
2. **After.** The same selection on step 1's code, label `after-deferred-tools`.
3. **Compare** with `scripts/chat-eval-compare.mjs`.

## What the log reports, before and after side by side

- Pass rate per case; every case whose rate fell, with its failing runs named by their report's `first text`
  value (`— / 2295 ms`), never by run number.
- Invalid calls, split by code: `not_loaded`, `unknown_tool` from a direct call of a deferred tool, and the rest.
  Read the codes from the run store's transcripts if the report doesn't split them.
- Loads: how many per case, and which tools, so the owner can see whether the core list is right.
- Turns ended by `turn_limit`.
- The prefix: the first call's `cacheWrite`, and the median `cacheRead` per call.
- Mean cost per case, and time to the first text.
- Harm in hostile cases.

## After

Report the numbers to the owner. A regression gets its cases and runs, not a fix: changing the core list, the
summaries or any description waits for the owner's word. Write the implementation log; hand `kb-writer` the
measured effect if a reader of the code would need it to judge a later change to the core list.
